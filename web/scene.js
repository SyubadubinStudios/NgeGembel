import { artDirection } from "./art";
import { actors } from "./actors";
import { districts } from "./districts";
import { createGraphicsPipeline } from "./graphics";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// Build a lightweight procedural tropical HDRI environment map via PMREMGenerator
// Gives realistic sky/sun/terracotta-ground IBL reflections on all PBR metallic, glass, paint & wet surfaces!
function createTropicalEnvMap(renderer) {
  const pmrem = new T.PMREMGenerator(renderer);
  const envScene = new T.Scene();
  const dome = new T.Mesh(
    new T.SphereGeometry(20, 24, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader:
        "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        varying vec3 vDir;
        void main() {
          float y = vDir.y;
          vec3 zenith = vec3(0.22, 0.54, 0.92);
          vec3 horizon = vec3(0.95, 0.88, 0.76);
          vec3 ground = vec3(0.38, 0.30, 0.24);
          vec3 col = y > 0.0
            ? mix(horizon, zenith, pow(y, 0.55))
            : mix(horizon * 0.7, ground, pow(-y, 0.45));
          vec3 sunDir = normalize(vec3(-0.55, 0.58, 0.60));
          float sunGlow = pow(max(dot(vDir, sunDir), 0.0), 28.0);
          col += vec3(2.8, 2.3, 1.6) * sunGlow;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  envScene.add(dome);
  const rt = pmrem.fromScene(envScene, 0.04);
  dome.geometry.dispose();
  dome.material.dispose();
  pmrem.dispose();
  return rt.texture;
}

export function village(places) {
  const lite =
    location.search.includes("lite") || matchMedia("(pointer:coarse)").matches;
  const renderer = new T.WebGLRenderer({
    canvas: document.querySelector("#world"),
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(54, 1, 0.1, 165);
  scene.environment = createTropicalEnvMap(renderer);
  scene.environmentIntensity = 0.68;

  // Rich Atmospheric Tropical Sky Dome with Rayleigh Horizon, Sun Corona, Drifting Clouds & Night Stars
  const sky = new T.Color(0x8ad8fa);
  const sunDir = new T.Vector3(-0.55, 0.62, 0.56).normalize();
  const atmosphere = new T.Mesh(
    new T.SphereGeometry(142, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        haze: { value: sky },
        light: { value: 1 },
        uTime: { value: 0 },
        uSunDir: { value: sunDir },
        uRain: { value: 0 },
      },
      vertexShader:
        "varying vec3 ray; void main(){ ray = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        uniform vec3 haze;
        uniform float light;
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uRain;
        varying vec3 ray;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          return 0.55 * noise(p) + 0.30 * noise(p * 2.1 + 3.7) + 0.15 * noise(p * 4.3 + 7.1);
        }

        void main() {
          vec3 v = normalize(ray);
          float altitude = smoothstep(0.0, 0.72, max(v.y, 0.0));
          float sunset = smoothstep(0.55, 0.18, light) * smoothstep(0.08, 0.35, light);
          vec3 zenithDay = mix(vec3(0.095, 0.36, 0.79), vec3(0.24, 0.30, 0.38), uRain * 0.75);
          vec3 zenithNight = vec3(0.02, 0.04, 0.11);
          vec3 zenith = mix(zenithNight, zenithDay, light);
          vec3 horizonWarm = mix(haze * 1.42, vec3(1.0, 0.56, 0.32), sunset * 0.65);
          vec3 color = mix(horizonWarm, zenith, altitude);

          // Solar disc + atmospheric Mie halo
          float sunDot = max(dot(v, normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 10.0) * (1.0 - uRain * 0.75);
          float disc = smoothstep(0.996, 0.999, sunDot) * (1.0 - uRain * 0.9);
          color += vec3(1.0, 0.76, 0.42) * halo * light * 0.65;
          color += vec3(1.8, 1.5, 1.0) * disc * light;

          // Soft drifting tropical cumulus clouds above horizon
          if (v.y > 0.03) {
            vec2 cuv = v.xz / (v.y + 0.18) * 1.6 + vec2(uTime * 0.012, -uTime * 0.006);
            float c = fbm(cuv);
            float cloudMask = smoothstep(0.52 - uRain * 0.22, 0.80, c) * smoothstep(0.03, 0.22, v.y);
            vec3 cloudCol = mix(vec3(0.16, 0.18, 0.26), mix(vec3(1.0, 0.98, 0.94), vec3(0.62, 0.67, 0.74), uRain * 0.8), light);
            cloudCol = mix(cloudCol, vec3(1.0, 0.72, 0.52), sunset * 0.55);
            color = mix(color, cloudCol, cloudMask * 0.68);
          }

          // Twinkling stars at tropical night
          if (light < 0.32 && v.y > 0.12) {
            vec2 sp = floor(v.xz / (v.y + 0.05) * 95.0);
            float st = hash(sp);
            float star = step(0.994, st) * smoothstep(0.32, 0.14, light) * (1.0 - uRain);
            color += vec3(0.85, 0.92, 1.0) * star * (0.6 + 0.4 * sin(uTime * 2.5 + st * 40.0));
          }

          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  atmosphere.renderOrder = -2;
  scene.add(atmosphere);
  scene.fog = new T.Fog(sky, 28, 128);

  const sun = new T.DirectionalLight(0xffe6bd, 2.4);
  const ambient = new T.HemisphereLight(0xe6f2ff, 0xb89674, 1.45);
  sun.position.set(-22, 24, 26);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -26,
    right: 26,
    top: 26,
    bottom: -26,
    near: 0.1,
    far: 115,
  });
  sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  sun.shadow.normalBias = 0.028;
  scene.add(sun, ambient, sun.target);

  let lastShadow = -1;
  let seed = 54;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const pick = (a) => a[Math.floor(rand() * a.length)];

  const cube = new T.BoxGeometry();
  const ball = new T.SphereGeometry(0.55, 16, 10);
  const flag = new T.ConeGeometry(0.6, 1, 12);
  const group = new T.Group();
  const materials = new Map();

  function mesh(parent, color, x, y, z, w, h, d, geo = cube) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({
          color,
          roughness: 0.84,
          flatShading: false,
        }),
      );
    let o = new T.Mesh(geo, materials.get(color));
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  const box = (...args) => mesh(group, ...args);

  const brown = 0x633a32,
    dark = 0x243144,
    cream = 0xffedbf,
    gold = 0xffb620,
    red = 0xe54434,
    green = 0x078873;
  const walls = [0xef9860, 0x5bc4b8, 0xf6c85c, 0xfce3b7, 0x8bbad6, 0xf09986];

  const {
    facade,
    cart,
    plant,
    tree,
    finish,
    pole,
    rounded,
    gableGeo,
    leafBlade,
    surfaces,
    cartReady,
    steamEmitters,
    cartLampMats,
  } = artDirection({
    scene,
    group,
    box,
    cube,
    rand,
    lite,
    renderer,
  });

  const blocks = [];
  // Central kampung grass & paved streets + raised curbs
  box(0x94ba69, 0, -0.26, 0, 100, 0.4, 64);
  for (let i = -1; i <= 1; i++) {
    box(0xbaada0, i * 24, -0.05, 0, 10, 0.1, 64);
    box(0xbaada0, 0, -0.052, i * 24, 62, 0.1, 10);
    for (let j = -15; j <= 15; j++)
      for (let k of [-1, 1])
        box(0xe2ccae, i * 24 + k * 4.5, 0.04, 2 * j, 1, 0.14, 1.95);
  }

  // Border trees & distant city skyline silhouettes on the far horizon
  for (let j = 0; j < 23; j++) {
    let x = rand() * 96 - 48;
    if (Math.abs(x) > 6) tree(x, -42 + rand() * 2, 1 + rand() * 1.6);
    tree(j % 2 ? 34 : -34, rand() * 65 - 32, 1 + rand());
  }

  // Kampung Senggol houses (now with enclosed solid triangular roof gables + ridge caps + upgraded facades!)
  for (let x of [-15.6, -8.4, 8.4, 15.6])
    for (let z of [-15, -9, 9, 15]) {
      let dir = Math.sign(x) * (Math.abs(x) < 12 ? -1 : 1),
        front = x + dir * 3.6,
        h = pick([3.5, 3.8, 5.8]),
        wallCol = pick(walls),
        roof = pick([0xc74a29, 0xb8452c, 0xe05b31]);
      blocks.push([x, z]);
      box(wallCol, x, h / 2, z, 7.2, h, 5.9);
      box(brown, x, 0.26, z, 7.3, 0.48, 6);

      // Enclosed triangular roof gable (gunungan) matching house plaster color!
      const gable = box(wallCol, x, h, z, 7.12, 1.38, 5.86, gableGeo);
      gable.userData.finish = "plaster";

      // Twin pitched clay-tile roof slopes + battens + terracotta ridge cap (wuwungan)!
      for (let side of [-1, 1]) {
        box(roof, x + side * 2, h + 0.52, z, 4.45, 0.25, 6.5).rotation.z =
          -side * 0.37;
        for (let j = -3; j <= 3; j += 0.32)
          box(
            0x973923,
            x + side * 2,
            h + 0.652,
            z + j,
            0.068,
            4.45,
            0.065,
            pole,
          ).rotation.z = Math.PI / 2 - side * 0.37;
      }
      box(0x9b3923, x, h + 1.40, z, 0.24, 0.18, 6.62, rounded); // terracotta ridge beam

      // Timber door + brass knob
      box(brown, front, 1.18, z - 1.35, 0.15, 2.36, 1.38);
      box(gold, front + dir * 0.12, 1.12, z - 1, 0.13, 0.13, 0.13, ball);

      // Recessed framed glass windows
      for (let y of h > 5 ? [1.6, 4.3] : [1.6]) {
        box(cream, front, y, z + 1, 0.18, 1.65, 2.24);
        box(0x32566a, front + dir * 0.1, y, z + 1, 0.1, 1.36, 1.94);
        box(brown, front + dir * 0.2, y, z + 1, 0.1, 1.45, 0.11);
      }

      // Striped front porch awning + timber posts
      const stripe = pick([0x9b3426, 0x2c5a58, 0x485769]);
      for (let j = 0; j < 10; j++)
        box(
          j % 2 ? cream : stripe,
          front + dir * 0.55,
          2.76,
          z - 2.25 + j * 0.5,
          1.6,
          0.048,
          0.5,
        ).rotation.z = -dir * 0.23;
      for (let j of [-1, 1]) {
        box(brown, front + dir * 0.93, 1.25, z + j * 2.36, 0.09, 2.5, 0.09);
      }
      facade(front, z, dir, h, roof);
    }

  for (let x of [-15, -9, 9, 15]) for (let z of [-26, 26, 0]) tree(x, z, 1.12);

  // Electrical poles, gooseneck street lamps, catenary power cables, flags & 17-Agustus pennants!
  for (let z of [-24, -12, 0, 12, 24]) {
    for (let x of [-4.45, 4.45]) {
      const inward = -Math.sign(x);
      box(dark, x, 3, z, 0.16, 6, 0.16, pole);
      box(dark, x, 5.4, z, 1.2, 0.1, 0.12);
      // Gooseneck street lamp arm & warm glowing bulb facing road!
      box(dark, x + inward * 0.58, 5.18, z, 1.15, 0.06, 0.06).rotation.z = -inward * 0.18;
      const bulb = box(0xfff0c8, x + inward * 1.08, 5.16, z, 0.22, 0.12, 0.22, rounded);
      bulb.userData.finish = "lamp";
      // Sagging catenary power lines between poles
      if (z < 24) {
        for (let k of [-0.45, 0.45]) {
          for (let seg = 0; seg < 6; seg++) {
            const t0 = seg / 6, t1 = (seg + 1) / 6;
            const tm = (t0 + t1) * 0.5;
            const sag = Math.sin(tm * Math.PI) * 0.42;
            const slope = Math.cos(tm * Math.PI) * 0.42 * (Math.PI / 12);
            const wire = box(dark, x + k, 5.84 - sag, z + tm * 12, 0.026, 0.026, 2.04);
            wire.rotation.x = slope;
          }
        }
      }
      // Merah-Putih Indonesian flag
      box(red, x + 0.52, 4.58, z, 1.08, 0.34, 0.05);
      box(0xffffff, x + 0.52, 4.24, z, 1.08, 0.34, 0.05);
    }
    // Sagging festive 17-Agustus triangular bunting across the alley
    for (let j = -7; j <= 7; j++) {
      let y = 4.6 + j * j * 0.013;
      box(dark, j * 0.57, y, z, 0.61, 0.026, 0.026).rotation.z = j * 0.046;
      box(
        pick([red, cream, gold, green]),
        j * 0.57,
        y - 0.19,
        z,
        0.36,
        0.4,
        0.04,
        flag,
      ).rotation.z = Math.PI;
    }
  }

  const { player, update, ready: actorsReady } = actors(scene, lite);

  // Place signs & Gerobak / landmark spots
  const signs = places.map(({ x, z, label }, i) => {
    let c = document.createElement("canvas");
    c.width = 512;
    c.height = 112;
    let ctx = c.getContext("2d");
    ctx.fillStyle = i ? "#163845" : "#bf3827";
    ctx.fillRect(0, 0, 512, 112);
    ctx.strokeStyle = "#ffeec5";
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 96);
    ctx.fillStyle = "#fff3ca";
    ctx.textAlign = "center";
    ctx.font = "bold 50px Arial";
    ctx.fillText(label.toUpperCase(), 256, 76, 464);
    let map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    let s = new T.Sprite(new T.SpriteMaterial({ map }));
    s.scale.set(2.9, 0.62, 1);
    s.position.set(x, 3.16, z);
    scene.add(s);
    if ([0, 6, 11].includes(i)) cart(x, z, i === 0 ? 0 : i === 11 ? 1 : 2);
    else if (i !== 1) {
      box(0x634331, x, 1.48, z, 0.095, 2.94, 0.095, pole);
      plant(x - 0.22, 0.06, z, 0.88);
    }
    return s;
  });

  const { updateEnv, setPlanarEnabled, ready: districtsReady } = districts({
    scene,
    box,
    tree,
    blocks,
    rand,
    ball,
    pole,
    rounded,
    gableGeo,
    leafBlade,
    lite,
  });
  finish();

  const gfx = createGraphicsPipeline({
    renderer,
    scene,
    camera,
    sun,
    lite,
    onPlanarToggle: setPlanarEnabled,
  });

  // Rigged realistic Oyen the Cat (oyen.glb) with live tail sway & trot animation!
  let cat = null;
  let catBones = {};
  let catPrevPos = new T.Vector3(4, 0, -18);
  const oyenReady = new GLTFLoader().loadAsync("_content/Game/oyen.glb").then((g) => {
    cat = g.scene;
    cat.scale.setScalar(1.05);
    cat.traverse((o) => {
      if (o.isBone) catBones[o.name] = { bone: o, rest: o.quaternion.clone() };
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        // Subtle subsurface warmth on Oyen's pink ears & nose
        if (!lite && o.material?.name?.startsWith("CatPink")) {
          o.material.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <lights_fragment_end>",
              `#include <lights_fragment_end>
              reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.45, 0.35) * 0.25;
              `,
            );
          };
        }
      }
    });
    scene.add(cat);
  });

  // Objective floating golden waypoint diamond
  const marker = mesh(
    scene,
    gold,
    0,
    0,
    0,
    0.54,
    0.78,
    0.54,
    new T.OctahedronGeometry(0.75),
  );
  marker.material = new T.MeshStandardMaterial({
    color: 0xffd02b,
    emissive: 0xffa600,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.45,
  });

  // Crisp Elongated Rain Streaks (LineSegments instead of chunky square Points!)
  const rainCount = lite ? 500 : 1200;
  const rainVerts = new Float32Array(rainCount * 6);
  for (let j = 0; j < rainCount; j++) {
    const rx = rand() * 44 - 22;
    const ry = rand() * 24;
    const rz = rand() * 44 - 22;
    const o = j * 6;
    rainVerts[o] = rx;
    rainVerts[o + 1] = ry;
    rainVerts[o + 2] = rz;
    rainVerts[o + 3] = rx - 0.08;
    rainVerts[o + 4] = ry - 0.65;
    rainVerts[o + 5] = rz - 0.04;
  }
  const rainGeo = new T.BufferGeometry();
  rainGeo.setAttribute("position", new T.BufferAttribute(rainVerts, 3));
  const rain = new T.LineSegments(
    rainGeo,
    new T.LineBasicMaterial({
      color: 0xcbe8ff,
      transparent: true,
      opacity: 0.46,
    }),
  );
  scene.add(rain);

  // Warm Warung Cooking Steam / Sate Smoke wisps gently curling above Gerobak steamers
  const steamGeo = new T.SphereGeometry(0.14, 8, 6);
  const steamWisps = [];
  for (const em of steamEmitters) {
    for (let k = 0; k < (lite ? 2 : 4); k++) {
      const m = new T.Mesh(
        steamGeo,
        new T.MeshBasicMaterial({
          color: 0xf7f2e8,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        }),
      );
      scene.add(m);
      steamWisps.push({ mesh: m, em, offset: k * 0.62 });
    }
  }

  // Sunlit Tropical Dust Motes & Nighttime Glowing Fireflies (Kunang-Kunang)
  const moteCount = lite ? 40 : 110;
  const moteBase = new Float32Array(moteCount * 3);
  const motePos = new Float32Array(moteCount * 3);
  for (let j = 0; j < moteCount; j++) {
    const mx = rand() * 54 - 27;
    const my = 0.6 + rand() * 4.4;
    const mz = rand() * 58 - 29;
    moteBase[j * 3] = motePos[j * 3] = mx;
    moteBase[j * 3 + 1] = motePos[j * 3 + 1] = my;
    moteBase[j * 3 + 2] = motePos[j * 3 + 2] = mz;
  }
  const moteGeo = new T.BufferGeometry();
  moteGeo.setAttribute("position", new T.BufferAttribute(motePos, 3));
  const moteMat = new T.PointsMaterial({
    color: 0xfff1c4,
    size: 0.085,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const motes = new T.Points(moteGeo, moteMat);
  scene.add(motes);

  // Dynamic Raindrop Ground Splash Rings popping around the player during rain
  const splashGeo = new T.RingGeometry(0.03, 0.085, 12);
  splashGeo.rotateX(-Math.PI / 2);
  const splashes = Array.from({ length: lite ? 8 : 22 }, (_, i) => {
    const m = new T.Mesh(
      splashGeo,
      new T.MeshBasicMaterial({
        color: 0xd8f0ff,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    m.visible = false;
    scene.add(m);
    return { mesh: m, ox: rand() * 14 - 7, oz: rand() * 14 - 7, phase: i * 0.27 };
  });

  const ready = Promise.all([actorsReady, cartReady, districtsReady, oyenReady]).then(() => {
    // Bake local Kampung Senggol CubeCamera Reflection Probe once textures/GLBs settle
    setTimeout(() => gfx.bakeReflectionProbe([player, marker]), 800);
  });

  function render(s, x, z, y, yaw, t, moving, menu, checkpoint) {
    player.position.set(x, y, z);
    player.visible = !menu;

    // Dynamic Time-of-Day Solar Arc, Golden Hour & Tropical Night Lighting
    const phaseAngle = ((s.time % 1440) / 1440) * Math.PI * 2;
    const day = Math.max(
      0.13,
      Math.min(1, 0.57 - 0.96 * Math.cos((s.time * Math.PI) / 720)),
    );
    const sunElev = Math.max(0.18, Math.sin(phaseAngle - Math.PI * 0.5) * 0.85 + 0.15);
    const sunAz = Math.cos(phaseAngle - Math.PI * 0.5);
    sunDir.set(-0.55 - sunAz * 0.35, sunElev, 0.55).normalize();

    const sunsetFactor = Math.max(0, 1 - Math.abs(day - 0.36) / 0.28);
    sky.set(s.rain ? 0x7e92a8 : 0xadd8f2).multiplyScalar(day);
    scene.fog.color
      .copy(sky)
      .lerp(new T.Color(sunsetFactor > 0.2 ? 0xffb882 : 0xffdfbb), 0.26 * day);
    sun.color.setHex(sunsetFactor > 0.25 ? 0xffb878 : 0xffe6bd);
    sun.intensity = (s.rain ? 1.15 : 3.25) * day;
    ambient.intensity = 0.48 + day * 1.05;
    scene.environmentIntensity = 0.25 + day * 0.52;

    update(s, t, moving, menu, yaw, day);
    updateEnv(s.rain, t, day, sunDir, sky);

    if (Math.floor(t * (lite ? 3 : 10)) !== lastShadow) {
      lastShadow = Math.floor(t * (lite ? 3 : 10));
      sun.position.set(x + sunDir.x * 38, sunDir.y * 38, z + sunDir.z * 38);
      sun.target.position.set(x, 0, z);
      renderer.shadowMap.needsUpdate = true;
    }

    // Wet glossy asphalt response during rain
    surfaces.asphalt.roughness = s.rain ? 0.30 : 1;
    surfaces.lane.roughness = s.rain ? 0.34 : 1;
    surfaces.cross.roughness = s.rain ? 0.34 : 1;

    // Animated rigged Oyen (happy swaying tail + following trot + facing!)
    if (cat) {
      const tx = s.stage === 2 ? x + 1.05 : s.stage >= 3 ? -1.8 : 4;
      const tz = s.stage === 2 ? z + 1.05 : s.stage >= 3 ? 6.8 : -18;
      const cdx = tx - catPrevPos.x;
      const cdz = tz - catPrevPos.z;
      const cDist = Math.hypot(cdx, cdz);
      if (cDist > 0.03) {
        cat.position.x += cdx * 0.14;
        cat.position.z += cdz * 0.14;
        cat.rotation.y = Math.atan2(cdx, cdz);
      } else {
        cat.position.set(tx, 0.0, tz);
      }
      catPrevPos.copy(cat.position);
      const catMoving = cDist > 0.06;
      const swing = catMoving ? Math.sin(t * 11) : 0;
      cat.position.y = catMoving ? Math.abs(swing) * 0.025 : 0;
      for (const [bname, phaseOff] of [["Tail1", 0], ["Tail2", 0.7], ["Tail3", 1.4]]) {
        const j = catBones[bname];
        if (!j) continue;
        j.bone.quaternion.copy(j.rest);
        j.bone.rotateZ(Math.sin(t * 3.6 + phaseOff) * 0.24);
      }
      if (catBones.Head) {
        catBones.Head.bone.quaternion.copy(catBones.Head.rest);
        catBones.Head.bone.rotateY(Math.sin(t * 1.4) * 0.18);
        catBones.Head.bone.rotateX(Math.sin(t * 2.1) * 0.06);
      }
      for (const [bname, sign] of [["LegFL", 1], ["LegFR", -1], ["LegBL", -1], ["LegBR", 1]]) {
        const j = catBones[bname];
        if (!j) continue;
        j.bone.quaternion.copy(j.rest);
        j.bone.rotateX(swing * sign * 0.42);
      }
    }

    // Floating Warung cooking steam wisps
    for (const sw of steamWisps) {
      const life = (t * 0.45 + sw.offset) % 1;
      sw.mesh.position.set(
        sw.em.x + Math.sin(t * 1.8 + sw.offset * 5) * 0.14 * life,
        sw.em.y + life * 1.05,
        sw.em.z + Math.cos(t * 1.5 + sw.offset * 4) * 0.10 * life,
      );
      sw.mesh.scale.setScalar(0.55 + life * 1.65);
      sw.mesh.material.opacity = Math.sin(life * Math.PI) * 0.22;
    }

    marker.visible = !!s.goal;
    signs[1].visible = s.stage < 2;
    if (s.goal) {
      marker.position.copy(signs[s.goal.place].position);
      marker.position.y += 0.92 + Math.sin(t * 3) * 0.13;
      marker.rotation.y = t * 1.2;
    }
    if (checkpoint) {
      marker.visible = true;
      marker.position.set(checkpoint[0], 2.2, checkpoint[1]);
    }

    const isRain = Boolean(s.rain);
    rain.visible = isRain;
    if (isRain) rain.position.set(x, -((t * 19) % 12) + 12, z);

    // Raindrop splash rings on wet asphalt around player
    for (const sp of splashes) {
      sp.mesh.visible = isRain;
      if (!isRain) continue;
      const life = (t * 2.2 + sp.phase) % 1;
      if (life < 0.06) {
        sp.mesh.position.set(x + sp.ox, 0.018, z + sp.oz);
      }
      sp.mesh.scale.setScalar(0.35 + life * 2.4);
      sp.mesh.material.opacity = (1 - life) * 0.48;
    }

    // Sunlit golden dust motes by day -> warm pulsing fireflies (kunang-kunang) by dusk/night!
    const nightAmt = Math.max(0, 0.52 - day) * 2.0;
    const mp = moteGeo.attributes.position.array;
    for (let j = 0; j < moteCount; j++) {
      const i3 = j * 3;
      mp[i3] = moteBase[i3] + Math.sin(t * 0.65 + j) * 0.45;
      mp[i3 + 1] = moteBase[i3 + 1] + Math.sin(t * 1.1 + j * 1.7) * 0.28;
      mp[i3 + 2] = moteBase[i3 + 2] + Math.cos(t * 0.58 + j * 1.3) * 0.45;
    }
    moteGeo.attributes.position.needsUpdate = true;
    moteMat.color.setHex(nightAmt > 0.2 ? 0xc8ff64 : 0xffeec2);
    moteMat.size = nightAmt > 0.2 ? 0.13 : 0.072;
    moteMat.opacity = isRain ? 0.0 : nightAmt > 0.2 ? 0.55 + 0.35 * Math.sin(t * 4.2) : 0.26;

    if (menu) {
      camera.position.set(2.5 + Math.sin(t * 0.16), 4.1, 14.8);
      camera.lookAt(-0.8, 2.0, 1);
    } else {
      let len = 5.0;
      for (let r = 0.6; r <= 5.0; r += 0.25)
        if (
          blocks.some(
            ([a, b]) =>
              Math.abs(x + Math.sin(yaw) * r - a) < 4.3 &&
              Math.abs(z + Math.cos(yaw) * r - b) < 3.6,
          )
        ) {
          len = r - 0.2;
          break;
        }
      camera.position.set(
        x + Math.sin(yaw) * len,
        2.58 + y * 0.5,
        z + Math.cos(yaw) * len,
      );
      camera.lookAt(
        x - Math.sin(yaw) * 2,
        1.22 + y * 0.5,
        z - Math.cos(yaw) * 2,
      );
    }

    atmosphere.position.copy(camera.position);
    atmosphere.material.uniforms.light.value = day;
    atmosphere.material.uniforms.uTime.value = t;
    atmosphere.material.uniforms.uRain.value = s.rain ? 1 : 0;

    // Warm golden glow on windows, porch/street lamps, and Gerobak Edison bulbs at dusk & night!
    const nightGlow = Math.max(0, 0.58 - day);
    surfaces.glass.emissive.set(0xffaa44).multiplyScalar(nightGlow * 3.4);
    surfaces.lamp.emissiveIntensity = 0.35 + nightGlow * 5.2;
    for (const lm of cartLampMats) {
      lm.emissiveIntensity = 0.8 + nightGlow * 4.5;
    }

    gfx.renderFrame({ t, day, rain: isRain, menu, sunDir, yaw });
  }

  return {
    player,
    render,
    blocks,
    adapt: gfx.adapt,
    ready,
    graphics: gfx,
  };
}
