import * as THREE from 'three';

/**
 * Named lighting moods for the 3D object previewer stage.
 * Pure data — zero randomness, zero wall-clock dependencies.
 */
export const MOOD_PRESETS = {
  HookPunch: {
    id: 'HookPunch',
    skyTop: '#C99C74',
    skyBottom: '#FCE2B6',
    bgColor: '#E6C69C',
    sunDir: [-0.62, 0.44, 0.65],
    keyColor: '#F6BE73',
    keyIntensity: 2.45,
    hemiSky: '#FFE8C8',
    hemiGround: '#6D5440',
    hemiIntensity: 1.05,
    rimColor: '#FFF1D2',
    rimIntensity: 0.65,
    fogColor: '#EBD3B4',
    fogDensity: 0.014,
    exposure: 1.06,
    practicalColor: '#FFE2A8',
    ambientColor: '#5B493C',
    ambientIntensity: 0.42,
    shadowBounds: 7,
  },
  GoldenHour: {
    id: 'GoldenHour',
    skyTop: '#9AA8C4',
    skyBottom: '#FCE2B6',
    bgColor: '#DFC7A8',
    sunDir: [-0.68, 0.38, 0.62],
    keyColor: '#F6BE73',
    keyIntensity: 2.55,
    hemiSky: '#8AA6C8',
    hemiGround: '#7B593F',
    hemiIntensity: 1.02,
    rimColor: '#FFF0CB',
    rimIntensity: 0.62,
    fogColor: '#E8D5BC',
    fogDensity: 0.013,
    exposure: 1.06,
    practicalColor: '#FFE4B0',
    ambientColor: '#5C4D40',
    ambientIntensity: 0.40,
    shadowBounds: 8,
  },
  WarmFlight: {
    id: 'WarmFlight',
    skyTop: '#6B88A8',
    skyBottom: '#D9E4EC',
    bgColor: '#B8A890',
    sunDir: [0.64, 0.46, 0.62],
    keyColor: '#E5B06C',
    keyIntensity: 2.35,
    hemiSky: '#D9E4EC',
    hemiGround: '#54463B',
    hemiIntensity: 0.96,
    rimColor: '#D9E4EC',
    rimIntensity: 0.58,
    fogColor: '#C5B69F',
    fogDensity: 0.014,
    exposure: 1.06,
    practicalColor: '#FFD699',
    ambientColor: '#4A4952',
    ambientIntensity: 0.42,
    shadowBounds: 7,
  },
  StudioDay: {
    id: 'StudioDay',
    skyTop: '#9BB8D4',
    skyBottom: '#EDF3FA',
    bgColor: '#D6DCE3',
    sunDir: [0.36, 0.88, 0.52],
    keyColor: '#EDF3FA',
    keyIntensity: 2.20,
    hemiSky: '#E6F0FA',
    hemiGround: '#6B7888',
    hemiIntensity: 1.12,
    rimColor: '#BCE3FA',
    rimIntensity: 0.46,
    fogColor: '#DCE4EC',
    fogDensity: 0.011,
    exposure: 1.03,
    practicalColor: '#FFFFFF',
    ambientColor: '#5D6A78',
    ambientIntensity: 0.46,
    shadowBounds: 9,
  },
  BrightPop: {
    id: 'BrightPop',
    skyTop: '#F7E0C4',
    skyBottom: '#FFF9F0',
    bgColor: '#FBF2E1',
    sunDir: [0.34, 0.78, 0.66],
    keyColor: '#FFF9F0',
    keyIntensity: 2.30,
    hemiSky: '#FFF6EA',
    hemiGround: '#D6A48E',
    hemiIntensity: 1.10,
    rimColor: '#FFE8B6',
    rimIntensity: 0.54,
    fogColor: '#F7EAD5',
    fogDensity: 0.008,
    exposure: 1.02,
    practicalColor: '#FFF3DC',
    ambientColor: '#7A6358',
    ambientIntensity: 0.44,
    shadowBounds: 8,
  },
  MacroArchive: {
    id: 'MacroArchive',
    skyTop: '#24302D',
    skyBottom: '#43544E',
    bgColor: '#2B3532',
    sunDir: [-0.42, 0.76, 0.56],
    keyColor: '#F7D18A',
    keyIntensity: 2.40,
    hemiSky: '#7C948A',
    hemiGround: '#3E2E22',
    hemiIntensity: 0.86,
    rimColor: '#E0F2FE',
    rimIntensity: 0.58,
    fogColor: '#313F3A',
    fogDensity: 0.016,
    exposure: 1.10,
    practicalColor: '#FFE099',
    ambientColor: '#2B3532',
    ambientIntensity: 0.42,
    shadowBounds: 7,
  },
  WarmInterior: {
    id: 'WarmInterior',
    skyTop: '#969AB8',
    skyBottom: '#FBE7C6',
    bgColor: '#E8D5BC',
    sunDir: [-0.66, 0.34, 0.68],
    keyColor: '#F9C992',
    keyIntensity: 2.48,
    hemiSky: '#98A8C8',
    hemiGround: '#6C4F38',
    hemiIntensity: 0.98,
    rimColor: '#FFE6A8',
    rimIntensity: 0.68,
    fogColor: '#EBD9C2',
    fogDensity: 0.014,
    exposure: 1.05,
    practicalColor: '#FFD692',
    ambientColor: '#564E52',
    ambientIntensity: 0.40,
    shadowBounds: 8,
  },
  Dawn: {
    id: 'Dawn',
    skyTop: '#566C9A',
    skyBottom: '#F5C496',
    bgColor: '#DFB694',
    sunDir: [-0.74, 0.28, 0.61],
    keyColor: '#FFBA7A',
    keyIntensity: 2.35,
    hemiSky: '#9BB2DC',
    hemiGround: '#594238',
    hemiIntensity: 0.96,
    rimColor: '#FFD9A8',
    rimIntensity: 0.68,
    fogColor: '#E5C4A6',
    fogDensity: 0.015,
    exposure: 1.05,
    practicalColor: '#FFCA78',
    ambientColor: '#4A4352',
    ambientIntensity: 0.42,
    shadowBounds: 9,
  },
  MoonlitNight: {
    id: 'MoonlitNight',
    skyTop: '#0F182E',
    skyBottom: '#213458',
    bgColor: '#16223A',
    sunDir: [0.45, 0.65, -0.60],
    keyColor: '#8FB4FF',
    keyIntensity: 1.45,
    hemiSky: '#36548A',
    hemiGround: '#181E2C',
    hemiIntensity: 0.72,
    rimColor: '#A9C8FF',
    rimIntensity: 0.55,
    fogColor: '#1A2742',
    fogDensity: 0.018,
    exposure: 1.08,
    practicalColor: '#FFB050',
    ambientColor: '#1E2840',
    ambientIntensity: 0.36,
    shadowBounds: 9,
  },
  OvercastStorm: {
    id: 'OvercastStorm',
    skyTop: '#2D3A4A',
    skyBottom: '#64768A',
    bgColor: '#4A596A',
    sunDir: [-0.35, 0.72, 0.58],
    keyColor: '#C6D4E4',
    keyIntensity: 1.55,
    hemiSky: '#7D90A6',
    hemiGround: '#323A44',
    hemiIntensity: 0.95,
    rimColor: '#B8CCE0',
    rimIntensity: 0.52,
    fogColor: '#566778',
    fogDensity: 0.02,
    exposure: 1.04,
    practicalColor: '#FFD692',
    ambientColor: '#3B4856',
    ambientIntensity: 0.44,
    shadowBounds: 9,
  },
  FoggyNight: {
    id: 'FoggyNight',
    skyTop: '#1B2434',
    skyBottom: '#344258',
    bgColor: '#263142',
    sunDir: [0.3, 0.72, 0.62],
    keyColor: '#B0C8E8',
    keyIntensity: 1.65,
    hemiSky: '#4C6282',
    hemiGround: '#202630',
    hemiIntensity: 0.84,
    rimColor: '#C8DCFF',
    rimIntensity: 0.5,
    fogColor: '#303D52',
    fogDensity: 0.022,
    exposure: 1.05,
    practicalColor: '#FFE099',
    ambientColor: '#242D3C',
    ambientIntensity: 0.4,
    shadowBounds: 8,
  },
  TorchNight: {
    id: 'TorchNight',
    skyTop: '#16121C',
    skyBottom: '#382522',
    bgColor: '#24181A',
    sunDir: [-0.5, 0.45, 0.72],
    keyColor: '#FF9E52',
    keyIntensity: 2.2,
    hemiSky: '#42324A',
    hemiGround: '#2C1B14',
    hemiIntensity: 0.78,
    rimColor: '#FFC68A',
    rimIntensity: 0.68,
    fogColor: '#2A1D1E',
    fogDensity: 0.018,
    exposure: 1.08,
    practicalColor: '#FFB050',
    ambientColor: '#2A1E22',
    ambientIntensity: 0.38,
    shadowBounds: 7,
  },
};

const MOOD_ALIASES = {
  Day: 'StudioDay',
  FilmDay: 'StudioDay',
  Golden: 'GoldenHour',
  Flight: 'WarmFlight',
  Archive: 'MacroArchive',
  Morning: 'WarmInterior',
};

export function resolveMood(name) {
  const key = MOOD_ALIASES[name] || name;
  return MOOD_PRESETS[key] || MOOD_PRESETS.GoldenHour;
}

/**
 * Deterministic vertical gradient sky dome shader (no external HDRI fetch required).
 */
function createSkyDome() {
  const geo = new THREE.SphereGeometry(48, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#9AA8C4') },
      uBottomColor: { value: new THREE.Color('#FCE2B6') },
      uExponent: { value: 0.72 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      uniform float uExponent;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottomColor, uTopColor, pow(h, uExponent));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'SkyDome';
  mesh.userData.isStudioHelper = true;
  mesh.renderOrder = -20;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Stage rig managing WebGLRenderer tone mapping, directional shadows, hemi fill,
 * subtle rim light, FogExp2, gradient sky dome, and local practical lights.
 */
export function createStage(scene, renderer, { shadowMapSize = 2048 } = {}) {
  if (renderer) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  const skyDome = createSkyDome();
  scene.add(skyDome);

  const fog = new THREE.FogExp2('#E8D5BC', 0.013);
  scene.fog = fog;
  scene.background = new THREE.Color('#DFC7A8');

  const keyLight = new THREE.DirectionalLight('#F6BE73', 2.55);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 36;
  const b = 8;
  keyLight.shadow.camera.left = -b;
  keyLight.shadow.camera.right = b;
  keyLight.shadow.camera.top = b;
  keyLight.shadow.camera.bottom = -b;
  keyLight.shadow.bias = -0.0015;
  keyLight.shadow.normalBias = 0.055;
  keyLight.position.set(-8, 10, 8);
  scene.add(keyLight);
  scene.add(keyLight.target);

  const hemiLight = new THREE.HemisphereLight('#8AA6C8', '#7B593F', 1.02);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight('#FFF0CB', 0.62);
  rimLight.position.set(6, 5.5, -7);
  rimLight.castShadow = false;
  scene.add(rimLight);

  const ambientLight = new THREE.AmbientLight('#5C4D40', 0.40);
  scene.add(ambientLight);

  const practicalPool = [];
  for (let i = 0; i < 4; i++) {
    const pt = new THREE.PointLight('#FFE2A8', 0, 10, 1.75);
    pt.castShadow = false;
    pt.visible = false;
    scene.add(pt);
    practicalPool.push(pt);
  }

  let activeMood = resolveMood('GoldenHour');
  const tmpColorA = new THREE.Color();
  const tmpColorB = new THREE.Color();

  function applyMood(moodName, { target = [0, 0.8, 0], exposureOffset = 0, fogScale = 1 } = {}) {
    const m = typeof moodName === 'string' ? resolveMood(moodName) : (moodName || activeMood);
    activeMood = m;

    const [tx, ty, tz] = target;
    keyLight.target.position.set(tx, ty, tz);
    keyLight.position.set(
      tx + m.sunDir[0] * 14,
      ty + m.sunDir[1] * 14,
      tz + m.sunDir[2] * 14
    );
    keyLight.color.set(m.keyColor);
    keyLight.intensity = m.keyIntensity;

    const sb = m.shadowBounds || 8;
    if (keyLight.shadow.camera.right !== sb) {
      keyLight.shadow.camera.left = -sb;
      keyLight.shadow.camera.right = sb;
      keyLight.shadow.camera.top = sb;
      keyLight.shadow.camera.bottom = -sb;
      keyLight.shadow.camera.updateProjectionMatrix();
    }

    hemiLight.color.set(m.hemiSky);
    hemiLight.groundColor.set(m.hemiGround);
    hemiLight.intensity = m.hemiIntensity;

    rimLight.color.set(m.rimColor);
    rimLight.intensity = m.rimIntensity;
    rimLight.position.set(
      tx - m.sunDir[0] * 9,
      ty + 5.5,
      tz - m.sunDir[2] * 9
    );

    ambientLight.color.set(m.ambientColor);
    ambientLight.intensity = m.ambientIntensity;

    fog.color.set(m.fogColor);
    fog.density = m.fogDensity * fogScale;
    scene.background.set(m.bgColor);

    skyDome.material.uniforms.uTopColor.value.set(m.skyTop);
    skyDome.material.uniforms.uBottomColor.value.set(m.skyBottom);

    if (renderer) {
      renderer.toneMappingExposure = Math.max(0.65, (m.exposure || 1.05) + exposureOffset);
    }
  }

  function setPracticals(specs = [], t = 0) {
    for (let i = 0; i < practicalPool.length; i++) {
      const pt = practicalPool[i];
      const spec = specs[i];
      if (!spec) {
        pt.visible = false;
        pt.intensity = 0;
        continue;
      }
      pt.visible = true;
      pt.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      pt.color.set(spec.color || activeMood.practicalColor || '#FFE2A8');
      pt.distance = spec.distance ?? 8.5;
      pt.decay = spec.decay ?? 1.75;
      const flick = spec.flicker
        ? 1 + spec.flicker * (
            0.55 * Math.sin(t * 7.3 + (spec.phase || i * 1.7)) +
            0.30 * Math.sin(t * 17.9 + (spec.phase || i * 2.3)) +
            0.15 * Math.sin(t * 29.1 + i)
          )
        : 1;
      pt.intensity = Math.max(0, (spec.intensity ?? 2.0) * flick);
    }
  }

  function setFogWipe(amount, tintColor = '#E8DCC9') {
    const a = THREE.MathUtils.clamp(amount, 0, 1);
    if (a <= 0.001) return;
    tmpColorA.set(activeMood.fogColor);
    tmpColorB.set(tintColor);
    fog.color.copy(tmpColorA).lerp(tmpColorB, a * 0.85);
    fog.density = THREE.MathUtils.lerp(activeMood.fogDensity, 0.50, a * a);
  }

  function setFlashBoost(amount = 0) {
    if (!renderer) return;
    const base = activeMood.exposure || 1.05;
    renderer.toneMappingExposure = base + THREE.MathUtils.clamp(amount, 0, 1) * 0.36;
  }

  function dispose() {
    skyDome.geometry.dispose();
    skyDome.material.dispose();
    scene.remove(skyDome, keyLight, keyLight.target, hemiLight, rimLight, ambientLight, ...practicalPool);
  }

  applyMood('GoldenHour');

  return {
    keyLight,
    hemiLight,
    rimLight,
    ambientLight,
    fog,
    skyDome,
    applyMood,
    setPracticals,
    setFogWipe,
    setFlashBoost,
    getActiveMood: () => activeMood,
    dispose,
  };
}
