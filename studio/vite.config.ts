import path from 'node:path';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const THREE_MODULE = path.resolve(__dirname, 'vendor/three/build/three.module.js');
const THREE_JSM = path.resolve(__dirname, 'vendor/three/jsm');
const REMOTION_SHIM = path.resolve(__dirname, 'src/remotion-shim.ts');
const STUDIO_SRC_DIR = path.resolve(__dirname, 'src');
const PROJECT_FILE = path.resolve(__dirname, 'project.json');
const PROJECT_TMP = path.resolve(__dirname, 'project.json.tmp');
const RENDERS_DIR = path.resolve(__dirname, 'public', 'renders');
const RENDER_TMP_ROOT = path.resolve(__dirname, '.render_tmp');

/**
 * Zero-drift copy-safe StyleProfile resolver:
 * 1) `../style/styleProfile.ts` when running inside the `the-director` skill repo
 * 2) `../src/style/styleProfile.ts` when copied into a project alongside Remotion `src/`
 * 3) local `./src/styleProfile.ts` standalone fallback
 */
function resolveCanonicalStyleProfile(): string | null {
  const candidates = [
    path.resolve(__dirname, '../style/styleProfile.ts'),
    path.resolve(__dirname, '../src/style/styleProfile.ts'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

const CANONICAL_STYLE_PROFILE = resolveCanonicalStyleProfile();

function serveStaticDir(server: { middlewares: { use: Function } }, route: string, rootDir: string) {
  const mimeTypes: Record<string, string> = {
    '.wav': 'audio/wav',
    '.mp3': 'audio/mpeg',
    '.ogg': 'audio/ogg',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.hdr': 'application/octet-stream',
    '.json': 'application/json',
  };
  const resolvedRoot = path.resolve(rootDir);
  const rootPrefix = resolvedRoot.endsWith(path.sep) ? resolvedRoot : `${resolvedRoot}${path.sep}`;

  server.middlewares.use(route, (req: any, res: any, next: any) => {
    const rawClean = (req.url || '').split('?')[0].replace(/^\/+/, '');
    let decoded = rawClean;
    try {
      decoded = decodeURIComponent(rawClean);
    } catch {
      res.statusCode = 400;
      res.end('Bad Request');
      return;
    }
    const filePath = path.resolve(resolvedRoot, decoded);
    if (!decoded || !filePath.startsWith(rootPrefix)) {
      next();
      return;
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      next();
      return;
    }

    const stat = fs.statSync(filePath);
    const total = stat.size;
    const ext = path.extname(filePath).toLowerCase();
    res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
    res.setHeader('Accept-Ranges', 'bytes');

    const range = req.headers?.range as string | undefined;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (!match) {
        res.statusCode = 416;
        res.setHeader('Content-Range', `bytes */${total}`);
        res.end();
        return;
      }
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(total - 1, Number.parseInt(match[2], 10)) : total - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
        res.statusCode = 416;
        res.setHeader('Content-Range', `bytes */${total}`);
        res.end();
        return;
      }
      res.statusCode = 206;
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', String(end - start + 1));
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.setHeader('Content-Length', String(total));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  });
}

function readRawBody(req: any, maxBytes = 64 * 1024 * 1024): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res: any, code: number, data: unknown) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function safeSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'video';
}

interface RenderJob {
  id: string;
  dir: string;
  fps: number;
  width: number;
  height: number;
  outputName: string;
  framesWritten: number;
}

const activeRenderJobs = new Map<string, RenderJob>();

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    proc.stderr.on('data', (d) => {
      stderr += String(d);
    });
    proc.on('error', (err) => reject(err));
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}: ${stderr.slice(-600)}`));
    });
  });
}

function attachStudioApiMiddleware(server: { middlewares: { use: Function } }) {
  // Static media directories
  serveStaticDir(server, '/sfx', path.resolve(__dirname, 'public', 'sfx'));
  serveStaticDir(server, '/renders', RENDERS_DIR);

  // Disk-backed project persistence (survives reloads, Vite restarts, and HMR without reload loops)
  server.middlewares.use('/api/project', async (req: any, res: any) => {
    try {
      if (req.method === 'GET') {
        if (!fs.existsSync(PROJECT_FILE)) {
          sendJson(res, 200, { exists: false, project: null });
          return;
        }
        const text = fs.readFileSync(PROJECT_FILE, 'utf8');
        sendJson(res, 200, { exists: true, project: JSON.parse(text) });
        return;
      }
      if (req.method === 'PUT' || req.method === 'POST') {
        const raw = (await readRawBody(req, 16 * 1024 * 1024)).toString('utf8');
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') {
          sendJson(res, 400, { ok: false, error: 'Invalid project payload' });
          return;
        }
        const pretty = JSON.stringify(parsed, null, 2);
        fs.writeFileSync(PROJECT_TMP, pretty, 'utf8');
        fs.renameSync(PROJECT_TMP, PROJECT_FILE);
        sendJson(res, 200, { ok: true, savedAt: new Date().toISOString() });
        return;
      }
      if (req.method === 'DELETE') {
        if (fs.existsSync(PROJECT_FILE)) fs.unlinkSync(PROJECT_FILE);
        sendJson(res, 200, { ok: true });
        return;
      }
      sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    } catch (e: any) {
      sendJson(res, 500, { ok: false, error: e?.message || String(e) });
    }
  });

  // List saved renders
  server.middlewares.use('/api/renders', (req: any, res: any) => {
    if (req.method !== 'GET') {
      sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      return;
    }
    try {
      if (!fs.existsSync(RENDERS_DIR)) {
        sendJson(res, 200, { renders: [] });
        return;
      }
      const files = fs
        .readdirSync(RENDERS_DIR)
        .filter((f) => f.toLowerCase().endsWith('.mp4'))
        .map((f) => {
          const st = fs.statSync(path.join(RENDERS_DIR, f));
          return {
            file: f,
            url: `/renders/${encodeURIComponent(f)}`,
            sizeBytes: st.size,
            createdAt: st.mtime.toISOString(),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      sendJson(res, 200, { renders: files });
    } catch (e: any) {
      sendJson(res, 500, { ok: false, error: e?.message || String(e) });
    }
  });

  // Server-side deterministic MP4 rendering via ffmpeg
  server.middlewares.use('/api/render/start', async (req: any, res: any) => {
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      return;
    }
    try {
      const body = JSON.parse((await readRawBody(req, 1024 * 1024)).toString('utf8') || '{}');
      const fps = Math.max(12, Math.min(60, Math.round(Number(body.fps) || 30)));
      const width = Math.max(256, Math.min(2160, Math.round((Number(body.width) || 540) / 2) * 2));
      const height = Math.max(256, Math.min(2160, Math.round((Number(body.height) || 960) / 2) * 2));
      const slug = safeSlug(String(body.name || 'cove-lantern'));
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const id = `${slug}-${Date.now().toString(36)}`;
      const dir = path.join(RENDER_TMP_ROOT, id);
      fs.mkdirSync(dir, { recursive: true });
      fs.mkdirSync(RENDERS_DIR, { recursive: true });
      const outputName = `${slug}-${stamp}.mp4`;
      activeRenderJobs.set(id, { id, dir, fps, width, height, outputName, framesWritten: 0 });
      sendJson(res, 200, { ok: true, jobId: id, outputName });
    } catch (e: any) {
      sendJson(res, 500, { ok: false, error: e?.message || String(e) });
    }
  });

  server.middlewares.use('/api/render/frame', async (req: any, res: any) => {
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      return;
    }
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      const jobId = url.searchParams.get('jobId') || '';
      const index = Number.parseInt(url.searchParams.get('index') || '-1', 10);
      const job = activeRenderJobs.get(jobId);
      if (!job || !Number.isInteger(index) || index < 0) {
        sendJson(res, 400, { ok: false, error: 'Invalid jobId or frame index' });
        return;
      }
      const buf = await readRawBody(req, 32 * 1024 * 1024);
      const fname = `frame_${String(index).padStart(6, '0')}.jpg`;
      fs.writeFileSync(path.join(job.dir, fname), buf);
      job.framesWritten = Math.max(job.framesWritten, index + 1);
      sendJson(res, 200, { ok: true, index });
    } catch (e: any) {
      sendJson(res, 500, { ok: false, error: e?.message || String(e) });
    }
  });

  server.middlewares.use('/api/render/finish', async (req: any, res: any) => {
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      return;
    }
    let job: RenderJob | undefined;
    try {
      const body = JSON.parse((await readRawBody(req, 1024 * 1024)).toString('utf8') || '{}');
      job = activeRenderJobs.get(String(body.jobId || ''));
      if (!job || job.framesWritten <= 0) {
        sendJson(res, 400, { ok: false, error: 'Unknown job or no frames written' });
        return;
      }
      const inputPattern = path.join(job.dir, 'frame_%06d.jpg');
      const outFile = path.join(RENDERS_DIR, job.outputName);
      await runFfmpeg([
        '-y',
        '-framerate',
        String(job.fps),
        '-start_number',
        '0',
        '-i',
        inputPattern,
        '-vf',
        `scale=${job.width}:${job.height}:flags=lanczos`,
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '20',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        outFile,
      ]);
      const st = fs.statSync(outFile);
      activeRenderJobs.delete(job.id);
      fs.rmSync(job.dir, { recursive: true, force: true });
      sendJson(res, 200, {
        ok: true,
        file: job.outputName,
        url: `/renders/${encodeURIComponent(job.outputName)}`,
        sizeBytes: st.size,
        frames: job.framesWritten,
        durationSec: Number((job.framesWritten / job.fps).toFixed(2)),
      });
    } catch (e: any) {
      if (job) {
        activeRenderJobs.delete(job.id);
        try { fs.rmSync(job.dir, { recursive: true, force: true }); } catch {}
      }
      sendJson(res, 500, { ok: false, error: e?.message || String(e) });
    }
  });

  server.middlewares.use('/api/render/cancel', async (req: any, res: any) => {
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      return;
    }
    try {
      const body = JSON.parse((await readRawBody(req, 1024 * 1024)).toString('utf8') || '{}');
      const jobId = String(body.jobId || '');
      const job = activeRenderJobs.get(jobId);
      if (job) {
        activeRenderJobs.delete(jobId);
        fs.rmSync(job.dir, { recursive: true, force: true });
      }
      sendJson(res, 200, { ok: true });
    } catch (e: any) {
      sendJson(res, 500, { ok: false, error: e?.message || String(e) });
    }
  });
}

function localAssetsPlugin() {
  return {
    name: 'studio-local-assets',
    enforce: 'pre' as const,
    resolveId(source: string, importer?: string) {
      if (source === 'three') return THREE_MODULE;
      if (source === 'remotion') return REMOTION_SHIM;
      if (source.startsWith('three/addons/')) {
        return path.resolve(THREE_JSM, source.slice('three/addons/'.length));
      }
      if (source.startsWith('three/examples/jsm/')) {
        return path.resolve(THREE_JSM, source.slice('three/examples/jsm/'.length));
      }
      if (
        CANONICAL_STYLE_PROFILE &&
        importer &&
        (source === './styleProfile' || source === './styleProfile.ts') &&
        path.resolve(path.dirname(importer)) === STUDIO_SRC_DIR
      ) {
        return CANONICAL_STYLE_PROFILE;
      }
      return null;
    },
    configureServer: attachStudioApiMiddleware,
    configurePreviewServer: attachStudioApiMiddleware,
  };
}

export default defineConfig({
  plugins: [localAssetsPlugin(), react(), tailwindcss()],
  resolve: {
    alias: [
      { find: '@', replacement: __dirname },
      { find: 'remotion', replacement: REMOTION_SHIM },
      { find: /^three$/, replacement: THREE_MODULE },
    ],
  },
  server: {
    host: '127.0.0.1',
    port: 5195,
    watch: {
      ignored: [
        '**/project.json',
        '**/project.json.tmp',
        '**/public/renders/**',
        '**/.render_tmp/**',
      ],
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 5195,
  },
  optimizeDeps: {
    exclude: ['three'],
  },
});
