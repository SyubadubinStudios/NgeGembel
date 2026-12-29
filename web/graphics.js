import * as T from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

export const QUALITY_ORDER = ["ringan", "sedang", "tinggi", "ultra", "sinematik"];
export const QUALITY_LABELS = {
  ringan: "Ringan",
  sedang: "Sedang",
  tinggi: "Tinggi",
  ultra: "Ultra",
  sinematik: "Sinematik",
};

export const PRESETS = {
  ringan: {
    composer: false,
    gtao: false,
    gtaoSamples: 0,
    bloom: 0,
    godRays: 0,
    lut: 0,
    sharpen: 0,
    fxaa: false,
    vignette: 0,
    chroma: 0,
    grain: 0,
    dof: 0,
    ssr: 0,
    planar: false,
    probe: false,
    shadowSize: 1024,
    dprCap: 0.93,
    defaultMotionBlur: false,
  },
  sedang: {
    composer: true,
    gtao: false,
    gtaoSamples: 0,
    bloom: 0.22,
    godRays: 0.14,
    lut: 0.55,
    sharpen: 0.24,
    fxaa: true,
    vignette: 0.16,
    chroma: 0.0,
    grain: 0.0,
    dof: 0.0,
    ssr: 0.0,
    planar: false,
    probe: true,
    shadowSize: 1024,
    dprCap: 1.25,
    defaultMotionBlur: false,
  },
  tinggi: {
    composer: true,
    gtao: true,
    gtaoSamples: 8,
    bloom: 0.30,
    godRays: 0.24,
    lut: 0.72,
    sharpen: 0.28,
    fxaa: true,
    vignette: 0.20,
    chroma: 0.0010,
    grain: 0.012,
    dof: 0.15,
    ssr: 0.18,
    planar: true,
    probe: true,
    shadowSize: 2048,
    dprCap: 1.5,
    defaultMotionBlur: true,
  },
  ultra: {
    composer: true,
    gtao: true,
    gtaoSamples: 12,
    bloom: 0.36,
    godRays: 0.30,
    lut: 0.84,
    sharpen: 0.34,
    fxaa: true,
    vignette: 0.24,
    chroma: 0.0014,
    grain: 0.015,
    dof: 0.35,
    ssr: 0.32,
    planar: true,
    probe: true,
    shadowSize: 2048,
    dprCap: 1.75,
    defaultMotionBlur: true,
  },
  sinematik: {
    composer: true,
    gtao: true,
    gtaoSamples: 12,
    bloom: 0.44,
    godRays: 0.40,
    lut: 1.0,
    sharpen: 0.32,
    fxaa: true,
    vignette: 0.32,
    chroma: 0.0019,
    grain: 0.020,
    dof: 0.55,
    ssr: 0.38,
    planar: true,
    probe: true,
    shadowSize: 2048,
    dprCap: 1.75,
    defaultMotionBlur: true,
  },
};

// Single-pass uber camera & post-processing shader:
// FXAA + FSR-style RCAS Sharpening + Volumetric Sun God Rays + Wet SSR Reflection +
// Toggleable Directional Motion Blur + Cinematic Depth of Field + Film LUT Color Grade +
// Subtle Chromatic Aberration + Optical Vignette + Film Grain
const CinematicFinalShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new T.Vector2(1280, 720) },
    uTime: { value: 0 },
    uDay: { value: 1 },
    uRain: { value: 0 },
    uMenu: { value: 0 },
    uSunScreen: { value: new T.Vector2(0.5, 0.8) },
    uSunVisible: { value: 0 },
    uMotionVec: { value: new T.Vector2(0, 0) },
    uFxaa: { value: 1 },
    uSharpen: { value: 0.25 },
    uGodRays: { value: 0.22 },
    uLut: { value: 0.72 },
    uVignette: { value: 0.2 },
    uChroma: { value: 0.001 },
    uGrain: { value: 0.012 },
    uDof: { value: 0.15 },
    uSsr: { value: 0.2 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uDay;
    uniform float uRain;
    uniform float uMenu;
    uniform vec2 uSunScreen;
    uniform float uSunVisible;
    uniform vec2 uMotionVec;
    uniform float uFxaa;
    uniform float uSharpen;
    uniform float uGodRays;
    uniform float uLut;
    uniform float uVignette;
    uniform float uChroma;
    uniform float uGrain;
    uniform float uDof;
    uniform float uSsr;
    varying vec2 vUv;

    float luma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    vec3 sampleFXAA(vec2 uv, vec2 px) {
      vec3 cM = texture2D(tDiffuse, uv).rgb;
      if (uFxaa < 0.5) return cM;
      vec3 cNW = texture2D(tDiffuse, uv + vec2(-1.0, -1.0) * px).rgb;
      vec3 cNE = texture2D(tDiffuse, uv + vec2( 1.0, -1.0) * px).rgb;
      vec3 cSW = texture2D(tDiffuse, uv + vec2(-1.0,  1.0) * px).rgb;
      vec3 cSE = texture2D(tDiffuse, uv + vec2( 1.0,  1.0) * px).rgb;
      float lM = luma(cM), lNW = luma(cNW), lNE = luma(cNE), lSW = luma(cSW), lSE = luma(cSE);
      float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
      float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
      vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
      float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
      float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
      dir = clamp(dir * rcpDirMin, vec2(-4.0), vec2(4.0)) * px;
      vec3 rgbA = 0.5 * (
        texture2D(tDiffuse, uv + dir * (1.0 / 3.0 - 0.5)).rgb +
        texture2D(tDiffuse, uv + dir * (2.0 / 3.0 - 0.5)).rgb
      );
      vec3 rgbB = rgbA * 0.5 + 0.25 * (
        texture2D(tDiffuse, uv + dir * -0.5).rgb +
        texture2D(tDiffuse, uv + dir *  0.5).rgb
      );
      float lB = luma(rgbB);
      return (lB < lMin || lB > lMax) ? rgbA : rgbB;
    }

    // Tropical Film Color Grading LUT curve (warm sunlit highlights, crisp shadow depth)
    vec3 applyFilmLUT(vec3 c, float day, float rain) {
      // S-curve filmic contrast
      vec3 s = c * c * (3.0 - 2.0 * c);
      c = mix(c, s, 0.22);
      // Warm tropical lift on highlights + cool emerald/indigo shadow tone
      float lum = luma(c);
      vec3 shadowTint = mix(vec3(0.90, 0.94, 1.08), vec3(0.95, 1.00, 1.02), day);
      vec3 highTint = mix(vec3(1.06, 0.96, 0.86), vec3(1.05, 1.01, 0.93), day);
      highTint = mix(highTint, vec3(0.94, 0.98, 1.04), rain * 0.65);
      c *= mix(shadowTint, highTint, smoothstep(0.15, 0.85, lum));
      // Tasteful vibrance boost without clipping reds/greens
      float avg = (c.r + c.g + c.b) / 3.0;
      float sat = mix(1.09, 0.94, rain * 0.6);
      c = mix(vec3(avg), c, sat);
      return clamp(c, 0.0, 1.0);
    }

    void main() {
      vec2 px = 1.0 / uResolution;
      vec2 center = vUv - 0.5;
      float r2 = dot(center, center);

      // 1. Base sample with FXAA
      vec3 col = sampleFXAA(vUv, px);

      // 2. Subtle Edge Chromatic Aberration (outer corners only so center & HUD stay sharp)
      if (uChroma > 0.0001) {
        vec2 shift = center * r2 * uChroma * 4.0;
        float rCh = texture2D(tDiffuse, clamp(vUv + shift, 0.001, 0.999)).r;
        float bCh = texture2D(tDiffuse, clamp(vUv - shift, 0.001, 0.999)).b;
        col.r = mix(col.r, rCh, 0.65);
        col.b = mix(col.b, bCh, 0.65);
      }

      // 3. Directional Camera Motion Blur (toggleable; zero overhead when still)
      float motionMag = length(uMotionVec);
      if (motionMag > 0.0004) {
        vec3 acc = col;
        vec2 mv = clamp(uMotionVec, vec2(-0.024), vec2(0.024));
        for (int i = 1; i <= 5; i++) {
          float fi = float(i) / 5.0 - 0.5;
          acc += texture2D(tDiffuse, clamp(vUv + mv * fi, 0.001, 0.999)).rgb;
        }
        col = acc / 6.0;
      }

      // 4. Cinematic Depth of Field (soft edge/horizon bokeh; keeps hero center razor crisp)
      if (uDof > 0.01) {
        float focusBand = uMenu > 0.5
          ? smoothstep(0.24, 0.68, length(center * vec2(0.85, 1.15)))
          : smoothstep(0.62, 0.96, vUv.y) * 0.75 + smoothstep(0.55, 0.92, abs(center.x) * 2.0) * 0.35;
        float blurR = focusBand * uDof * 3.4;
        if (blurR > 0.25) {
          vec3 b = col * 0.24;
          b += texture2D(tDiffuse, clamp(vUv + vec2( blurR,  blurR) * px, 0.001, 0.999)).rgb * 0.19;
          b += texture2D(tDiffuse, clamp(vUv + vec2(-blurR,  blurR) * px, 0.001, 0.999)).rgb * 0.19;
          b += texture2D(tDiffuse, clamp(vUv + vec2( blurR, -blurR) * px, 0.001, 0.999)).rgb * 0.19;
          b += texture2D(tDiffuse, clamp(vUv + vec2(-blurR, -blurR) * px, 0.001, 0.999)).rgb * 0.19;
          col = mix(col, b, clamp(focusBand * 0.78, 0.0, 0.78));
        }
      }

      // 5. FSR-Style RCAS (Robust Contrast-Adaptive Sharpening)
      if (uSharpen > 0.01) {
        vec3 n = texture2D(tDiffuse, vUv + vec2(0.0,  px.y)).rgb;
        vec3 s = texture2D(tDiffuse, vUv + vec2(0.0, -px.y)).rgb;
        vec3 e = texture2D(tDiffuse, vUv + vec2( px.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, vUv + vec2(-px.x, 0.0)).rgb;
        vec3 blur = (n + s + e + w) * 0.25;
        vec3 detail = col - blur;
        // Adaptive clamp prevents white ringing halos on high-contrast silhouettes
        float localContrast = clamp(length(detail) * 4.5, 0.0, 1.0);
        col = clamp(col + detail * uSharpen * (1.0 - 0.55 * localContrast), 0.0, 1.0);
      }

      // 6. Screen-Space Volumetric Sun Shafts (God Rays)
      if (uGodRays > 0.01 && uSunVisible > 0.01) {
        vec2 delta = (vUv - uSunScreen) * (1.0 / 12.0) * 0.65;
        vec2 sampleUv = vUv;
        float decay = 1.0;
        vec3 rays = vec3(0.0);
        for (int i = 0; i < 12; i++) {
          sampleUv -= delta;
          vec3 sc = texture2D(tDiffuse, clamp(sampleUv, 0.001, 0.999)).rgb;
          float bright = smoothstep(0.76, 1.0, luma(sc));
          rays += sc * bright * decay;
          decay *= 0.90;
        }
        float sunDist = exp(-length(vUv - uSunScreen) * 1.45);
        vec3 rayCol = mix(vec3(1.0, 0.74, 0.42), vec3(1.0, 0.94, 0.78), uDay);
        col += (rays / 12.0) * rayCol * uGodRays * uSunVisible * sunDist * (1.0 - uRain * 0.75);
      }

      // 7. Lightweight Wet-Road Screen-Space Reflection (SSR) during rain / dusk
      if (uSsr > 0.01 && uRain > 0.5 && vUv.y < 0.48) {
        vec2 reflUv = vec2(vUv.x, clamp(0.94 - vUv.y * 1.15, 0.05, 0.98));
        vec3 refl = texture2D(tDiffuse, reflUv).rgb;
        float roadMask = smoothstep(0.48, 0.14, vUv.y) * smoothstep(0.48, 0.12, abs(center.x));
        float wetGloss = smoothstep(0.28, 0.85, luma(refl));
        col = mix(col, mix(col, refl, 0.36), roadMask * wetGloss * uSsr);
      }

      // 8. Cinematic Film LUT Color Grading
      if (uLut > 0.01) {
        col = mix(col, applyFilmLUT(col, uDay, uRain), uLut);
      }

      // 9. Optical Vignette
      if (uVignette > 0.01) {
        float vig = 1.0 - smoothstep(0.22, 0.82, r2 * 1.55) * uVignette;
        col *= vig;
      }

      // 10. Subtle Organic Film Grain
      if (uGrain > 0.001) {
        float n = fract(sin(dot(vUv * uResolution + fract(uTime * 17.3) * 100.0, vec2(12.9898, 78.233))) * 43758.5453);
        col += (n - 0.5) * uGrain * (1.2 - luma(col) * 0.5);
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

export function createGraphicsPipeline({ renderer, scene, camera, sun, lite, onPlanarToggle }) {
  // Detect software renderer (SwiftShader) so default preset keeps smooth FPS in tests/headless
  const gl = renderer.getContext();
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const gpuName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
  const isSoftware = /swiftshader|llvmpipe|software/i.test(gpuName);

  let quality = localStorage.graphics;
  if (!PRESETS[quality]) {
    quality = lite ? "ringan" : isSoftware ? "sedang" : "tinggi";
  }
  let motionBlur =
    localStorage.motionBlur !== undefined
      ? localStorage.motionBlur === "on"
      : PRESETS[quality].defaultMotionBlur;

  let width = Math.max(1, innerWidth);
  let height = Math.max(1, innerHeight);
  let resolution = Math.min(devicePixelRatio, PRESETS[quality].dprCap);

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Ground-Truth Ambient Occlusion (GTAO)
  const gtaoPass = new GTAOPass(scene, camera, Math.max(256, Math.floor(width * 0.5)), Math.max(256, Math.floor(height * 0.5)));
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.updateGtaoMaterial({
    radius: 0.44,
    distanceExponent: 1.4,
    thickness: 1.0,
    scale: 1.05,
    samples: 8,
    distanceFallOff: 0.85,
  });
  gtaoPass.updatePdMaterial({ lumaPhi: 8, depthPhi: 2, normalPhi: 3, radius: 4, rings: 2, samples: 8 });
  gtaoPass.blendIntensity = 0.48;
  composer.addPass(gtaoPass);

  // Unreal Engine-style mipmap Bloom for glowing lamps, sun corona, campfire & headlights
  const bloomPass = new UnrealBloomPass(
    new T.Vector2(Math.floor(width * 0.5), Math.floor(height * 0.5)),
    0.30,
    0.55,
    0.84,
  );
  composer.addPass(bloomPass);

  // ACES Filmic Tone Mapping + Linear-to-sRGB OutputPass
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Uber Cinematic Post-Processing Pass (FXAA, RCAS Sharpen, God Rays, SSR, Motion Blur, DoF, LUT, Vignette, Chroma, Grain)
  const finalPass = new ShaderPass(CinematicFinalShader);
  composer.addPass(finalPass);

  // Local Kampung CubeCamera Reflection Probe (baked once after GLBs & textures settle!)
  let probeEnvTexture = null;
  let probeBaked = false;
  function bakeReflectionProbe(hiddenObjects = []) {
    if (probeBaked || !PRESETS[quality].probe) return;
    probeBaked = true;
    try {
      const prevVis = hiddenObjects.map((o) => [o, o.visible]);
      for (const [o] of prevVis) o.visible = false;
      const cubeRT = new T.WebGLCubeRenderTarget(128, {
        type: T.HalfFloatType,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
      });
      const cubeCam = new T.CubeCamera(0.25, 140, cubeRT);
      cubeCam.position.set(0, 2.4, 2);
      cubeCam.update(renderer, scene);
      const pmrem = new T.PMREMGenerator(renderer);
      const envRT = pmrem.fromCubemap(cubeRT.texture);
      probeEnvTexture = envRT.texture;
      scene.environment = probeEnvTexture;
      cubeRT.dispose();
      pmrem.dispose();
      for (const [o, v] of prevVis) o.visible = v;
    } catch {
      // Fallback safely to procedural tropical sky HDRI envMap
    }
  }

  function applySettings() {
    const p = PRESETS[quality];
    resolution = Math.min(devicePixelRatio, p.dprCap);
    // GTAO is disabled on software renderers automatically unless explicitly forced on Ultra/Sinematik
    gtaoPass.enabled = p.composer && p.gtao && (!isSoftware || quality === "ultra" || quality === "sinematik");
    if (gtaoPass.enabled) {
      gtaoPass.updateGtaoMaterial({ samples: p.gtaoSamples });
    }
    bloomPass.enabled = p.composer && p.bloom > 0;
    bloomPass.strength = p.bloom;
    finalPass.enabled = p.composer;
    const u = finalPass.uniforms;
    u.uFxaa.value = p.fxaa ? 1 : 0;
    u.uSharpen.value = p.sharpen;
    u.uGodRays.value = p.godRays;
    u.uLut.value = p.lut;
    u.uVignette.value = p.vignette;
    u.uChroma.value = p.chroma;
    u.uGrain.value = p.grain;
    u.uDof.value = p.dof;
    u.uSsr.value = p.ssr;

    if (sun && sun.shadow.mapSize.x !== p.shadowSize) {
      sun.shadow.mapSize.set(p.shadowSize, p.shadowSize);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
      renderer.shadowMap.needsUpdate = true;
    }
    if (onPlanarToggle) onPlanarToggle(p.planar && !isSoftware);
    resize();
  }

  function resize() {
    width = Math.max(1, innerWidth);
    height = Math.max(1, innerHeight);
    renderer.setPixelRatio(resolution);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    composer.setPixelRatio(resolution);
    composer.setSize(width, height);
    const rw = Math.max(1, Math.floor(width * resolution));
    const rh = Math.max(1, Math.floor(height * resolution));
    finalPass.uniforms.uResolution.value.set(rw, rh);
    bloomPass.resolution.set(Math.max(128, Math.floor(rw * 0.5)), Math.max(128, Math.floor(rh * 0.5)));
  }

  const sunWorld = new T.Vector3();
  const sunNdc = new T.Vector3();
  const camDir = new T.Vector3();
  let prevYaw = 0;
  let prevCamPos = new T.Vector3();

  function renderFrame({ t, day, rain, menu, sunDir, yaw }) {
    const p = PRESETS[quality];
    if (!p.composer) {
      renderer.render(scene, camera);
      return;
    }

    // Project sun direction to screen coordinates for Volumetric God Rays
    camera.getWorldDirection(camDir);
    const sunDot = camDir.dot(sunDir);
    const sunVis = Math.max(0, Math.min(1, (sunDot - 0.15) * 1.8)) * day;
    sunWorld.copy(camera.position).addScaledVector(sunDir, 90);
    sunNdc.copy(sunWorld).project(camera);

    // Compute camera motion vector for player-toggleable Motion Blur
    const u = finalPass.uniforms;
    u.uTime.value = t;
    u.uDay.value = day;
    u.uRain.value = rain ? 1 : 0;
    u.uMenu.value = menu ? 1 : 0;
    u.uSunScreen.value.set(sunNdc.x * 0.5 + 0.5, sunNdc.y * 0.5 + 0.5);
    u.uSunVisible.value = sunVis;

    if (motionBlur && !menu) {
      let dyaw = yaw - prevYaw;
      if (dyaw > Math.PI) dyaw -= Math.PI * 2;
      if (dyaw < -Math.PI) dyaw += Math.PI * 2;
      const speed = camera.position.distanceTo(prevCamPos);
      u.uMotionVec.value.set(
        dyaw * 0.18,
        Math.min(0.015, speed * 0.018),
      );
    } else {
      u.uMotionVec.value.set(0, 0);
    }
    prevYaw = yaw;
    prevCamPos.copy(camera.position);

    composer.render();
  }

  function adapt(fps) {
    const minRes = quality === "ringan" ? 0.68 : 0.78;
    if (fps < 22 && resolution > minRes) {
      resolution = Math.max(minRes, resolution * 0.86);
      resize();
    }
  }

  function setQuality(q) {
    if (!PRESETS[q]) return quality;
    quality = q;
    localStorage.graphics = q;
    applySettings();
    return quality;
  }

  function cycleQuality() {
    const idx = (QUALITY_ORDER.indexOf(quality) + 1) % QUALITY_ORDER.length;
    return setQuality(QUALITY_ORDER[idx]);
  }

  function setMotionBlur(on) {
    motionBlur = !!on;
    localStorage.motionBlur = motionBlur ? "on" : "off";
    return motionBlur;
  }

  applySettings();
  addEventListener("resize", resize);

  return {
    renderFrame,
    resize,
    adapt,
    bakeReflectionProbe,
    getQuality: () => quality,
    getQualityLabel: () => QUALITY_LABELS[quality],
    setQuality,
    cycleQuality,
    getMotionBlur: () => motionBlur,
    setMotionBlur,
    isPlanarEnabled: () => PRESETS[quality].planar && !isSoftware,
  };
}
