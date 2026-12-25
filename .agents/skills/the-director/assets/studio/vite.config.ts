import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const THREE_MODULE = path.resolve(__dirname, 'vendor/three/build/three.module.js');
const THREE_JSM = path.resolve(__dirname, 'vendor/three/jsm');
const REMOTION_SHIM = path.resolve(__dirname, 'src/remotion-shim.ts');
const STUDIO_SRC_DIR = path.resolve(__dirname, 'src');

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

function attachSfxMiddleware(server: { middlewares: { use: Function } }) {
  serveStaticDir(server, '/sfx', path.resolve(__dirname, 'public', 'sfx'));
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
    configureServer: attachSfxMiddleware,
    configurePreviewServer: attachSfxMiddleware,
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
  },
  preview: {
    host: '127.0.0.1',
    port: 5195,
  },
  optimizeDeps: {
    exclude: ['three'],
  },
});
