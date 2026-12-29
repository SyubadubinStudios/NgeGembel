import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

function createWaterMaterial(deepHex, shallowHex, flowX = 0.25, flowZ = 0.05) {
  return new T.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uDay: { value: 1 },
      uDeep: { value: new T.Color(deepHex) },
      uShallow: { value: new T.Color(shallowHex) },
      uSky: { value: new T.Color(0x9cd6f5) },
      uSunDir: { value: new T.Vector3(-0.5, 0.65, 0.55).normalize() },
      uFlow: { value: new T.Vector2(flowX, flowZ) },
      uAlpha: { value: 0.90 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDay;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uSky;
      uniform vec3 uSunDir;
      uniform vec2 uFlow;
      uniform float uAlpha;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float wave(vec2 p, float t) {
        float w = sin(p.x * 1.4 + t * 1.6) * cos(p.y * 1.1 - t * 1.2);
        w += 0.5 * sin(p.x * 3.1 - p.y * 2.4 + t * 2.3);
        w += 0.25 * cos(p.x * 6.2 + p.y * 5.3 - t * 3.1);
        return w;
      }

      void main() {
        vec2 p = vWorldPos.xz + uFlow * uTime;
        float eps = 0.08;
        float h0 = wave(p, uTime);
        float hx = wave(p + vec2(eps, 0.0), uTime);
        float hz = wave(p + vec2(0.0, eps), uTime);
        vec3 N = normalize(vec3((h0 - hx) * 0.22, 1.0, (h0 - hz) * 0.22));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = max(dot(N, V), 0.0);
        float fresnel = 0.06 + 0.94 * pow(1.0 - ndotv, 4.0);

        vec3 base = mix(uDeep, uShallow, 0.5 + 0.5 * clamp(h0 * 0.45, -1.0, 1.0));
        vec3 skyRefl = uSky * (0.45 + 0.65 * uDay);
        vec3 col = mix(base * (0.35 + 0.72 * uDay), skyRefl, fresnel * 0.72);

        // Sparkling sun specular reflection
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 96.0) * (1.2 * uDay);
        col += vec3(1.0, 0.94, 0.78) * spec;

        // Subtle shoreline foam near UV edges
        float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float foam = smoothstep(0.06, 0.0, edge + h0 * 0.012);
        col = mix(col, vec3(0.88, 0.94, 0.95) * (0.35 + 0.65 * uDay), foam * 0.48);

        gl_FragColor = vec4(col, uAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createPuddleMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDay: { value: 1 },
      uSky: { value: new T.Color(0x95b2c4) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vLocal;
      void main() {
        vLocal = position.xy;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDay;
      uniform vec3 uSky;
      varying vec3 vWorldPos;
      varying vec2 vLocal;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = 0.25 + 0.75 * pow(1.0 - max(V.y, 0.0), 3.0);

        // Animated concentric raindrop ripples
        vec2 cell = floor(vWorldPos.xz * 1.45);
        vec2 f = fract(vWorldPos.xz * 1.45) - 0.5;
        float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
        float phase = fract(uTime * 1.2 + h);
        float dist = length(f);
        float ring = exp(-pow((dist - phase * 0.48) * 26.0, 2.0)) * (1.0 - phase);

        vec3 base = mix(vec3(0.11, 0.14, 0.17), uSky * (0.45 + 0.65 * uDay), fresnel);
        base += vec3(0.42, 0.52, 0.60) * ring * 0.45 * uDay;

        float edgeFade = smoothstep(0.68, 0.36, length(vLocal));
        gl_FragColor = vec4(base, 0.62 * edgeFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function buildMountainRange(scene) {
  // Sculpted procedural volcanic mountain range behind Lereng Gunung (replaces giant stretched spheres!)
  const geo = new T.PlaneGeometry(240, 68, 64, 22);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = [];
  const lowCol = new T.Color(0x3a6445);
  const midCol = new T.Color(0x284d42);
  const highCol = new T.Color(0x525b58);
  const tmp = new T.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // Fade elevation smoothly to 0 along front/side edges so it blends into terrain
    const zEnv = Math.sin(((z + 34) / 68) * Math.PI);
    const xEnv = 1.0 - Math.pow(Math.abs(x) / 128, 3.0);
    // Multi-peak Javanese volcanic ridge profile
    const ridge1 = Math.abs(Math.sin(x * 0.036 + 0.8) * Math.cos(z * 0.065));
    const ridge2 = 0.5 * Math.sin(x * 0.095 - z * 0.08 + 1.4) + 0.5;
    const detail = 0.5 * Math.cos(x * 0.21 + z * 0.19) + 0.5;
    const h = Math.max(0, (ridge1 * 34 + ridge2 * 14 + detail * 4.5) * Math.max(0, zEnv) * Math.max(0, xEnv));
    pos.setY(i, h - 0.6);

    const t = Math.min(1, h / 38);
    if (t < 0.55) tmp.copy(lowCol).lerp(midCol, t / 0.55);
    else tmp.copy(midCol).lerp(highCol, (t - 0.55) / 0.45);
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mesh = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      flatShading: false,
    }),
  );
  mesh.position.set(0, 0, -172);
  mesh.receiveShadow = true;
  scene.add(mesh);
}

export function districts({ scene, box, tree, blocks, rand, ball, pole, rounded, gableGeo, leafBlade, lite }) {
  const tile = 0xd7bc90,
    wood = 0x925531;

  // Vast grassy base terrain & inter-district paved road network
  box(0x91b968, 0, -0.43, 0, 315, 0.6, 315);
  for (let i = -3; i <= 3; i++) {
    box(tile, i * 48, -0.125, 0, 8, 0.08, 300);
    box(tile, 0, -0.126, i * 48, 300, 0.08, 8);
  }

  // Realistic Animated Water Surfaces: Main Kali Ciliwung, Ciliwung Dock & Kampung Nelayan Sea
  const riverMat = createWaterMaterial(0x1b524d, 0x3b8b84, 0.55, 0.05);
  const seaMat = createWaterMaterial(0x11526e, 0x2ca2b8, 0.18, 0.32);

  const mainRiver = new T.Mesh(new T.PlaneGeometry(176, 8.6), riverMat);
  mainRiver.rotation.x = -Math.PI / 2;
  mainRiver.position.set(0, -0.09, -36);
  scene.add(mainRiver);

  const dockRiver = new T.Mesh(new T.PlaneGeometry(54, 18.5), riverMat);
  dockRiver.rotation.x = -Math.PI / 2;
  dockRiver.position.set(-99, -0.015, -105);
  scene.add(dockRiver);

  const coastSea = new T.Mesh(new T.PlaneGeometry(78, 40), seaMat);
  coastSea.rotation.x = -Math.PI / 2;
  coastSea.position.set(113, 0.02, -131);
  scene.add(coastSea);

  // True Planar Reflections (Reflector) rendered cleanly beneath translucent water surfaces!
  const planarReflectors = [];
  if (!lite) {
    const riverMirror = new Reflector(new T.PlaneGeometry(60, 8.4), {
      clipBias: 0.004,
      textureWidth: 512,
      textureHeight: 256,
      color: 0x5c7c7a,
    });
    riverMirror.rotation.x = -Math.PI / 2;
    riverMirror.position.set(0, -0.105, -36);
    riverMirror.visible = false;
    scene.add(riverMirror);

    const seaMirror = new Reflector(new T.PlaneGeometry(76, 38), {
      clipBias: 0.004,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x4c8ca0,
    });
    seaMirror.rotation.x = -Math.PI / 2;
    seaMirror.position.set(113, 0.005, -131);
    seaMirror.visible = false;
    scene.add(seaMirror);

    planarReflectors.push(riverMirror, seaMirror);
  }
  function setPlanarEnabled(on) {
    for (const r of planarReflectors) r.visible = !!on;
    // Lower top water alpha slightly when real planar reflections are visible underneath!
    riverMat.uniforms.uAlpha.value = on ? 0.56 : 0.90;
    seaMat.uniforms.uAlpha.value = on ? 0.58 : 0.90;
  }

  // Wooden Kampung Bridge over Kali Ciliwung (enhanced planks, timber rail posts & pilings)
  box(wood, 0, 0.015, -36, 8, 0.16, 9);
  for (let i = -4; i <= 4; i++) box(0xb98252, 0, 0.11, -36 + i, 8, 0.06, 0.88);
  for (let a of [-1, 1]) {
    box(wood, a * 3.9, 0.68, -36, 0.15, 0.14, 9.2);
    box(wood, a * 3.9, 0.38, -36, 0.10, 0.08, 9.0);
    for (let z of [-40, -38, -36, -34, -32])
      box(wood, a * 3.9, 0.35, z, 0.16, 1.0, 0.16, pole);
  }

  // Distant district houses with real pitched clay roofs + gables (no flat box roofs!)
  const distantWallCols = [0xf09b74, 0x52b5ad, 0xf7c976, 0xf5dfb8, 0x8bb6cf];
  for (let i = -3; i < 3; i++)
    for (let j = -3; j < 3; j++) {
      let x = i * 48 + 24,
        z = j * 48 + 24;
      if (Math.hypot(x, z) < 50 || (x > 60 && z > 60)) continue;
      const h = 3.2 + rand() * 1.8;
      const wCol = distantWallCols[Math.floor(rand() * distantWallCols.length)];
      blocks.push([x, z]);
      box(wCol, x, h / 2, z, 7.2, h, 6);
      box(0x633a32, x, 0.24, z, 7.3, 0.48, 6.1); // brick plinth
      // Solid pitched gable + twin clay-tile roof slopes + ridge cap
      const g = box(wCol, x, h, z, 7.1, 1.35, 5.95, gableGeo);
      g.userData.finish = "plaster";
      for (const side of [-1, 1]) {
        const slope = box(0x993728, x + side * 2.0, h + 0.56, z, 4.5, 0.22, 6.7);
        slope.rotation.z = -side * 0.37;
      }
      box(0x8c3020, x, h + 1.38, z, 0.26, 0.20, 6.8);
      for (let k of [-1, 1]) {
        box(wood, x, 1.15, z + 3.04 * k, 1.25, 2.3, 0.12);
        box(0x32566a, x + 2, 1.65, z + 3.04 * k, 1.5, 1.2, 0.12);
        tree(x + k * 8.2, z + 5.2, 1.65);
      }
    }

  // Zona 2: Kali Ciliwung Recycling Dock (timber pier + pilings + recycling bins & shelter)
  for (let i = 0; i < 14; i++) box(wood, -96, 0.08, -96 - i, 4.1, 0.18, 0.88);
  for (let z of [-97, -103, -109])
    for (let sx of [-1.8, 1.8])
      box(0x523424, -96 + sx, -0.1, z, 0.22, 1.4, 0.22, pole);
  for (let i = 0; i < 10; i++)
    box(i % 2 ? 0x227f58 : 0x26658c, -109 + i * 2.1, 0.32, -94, 1.25, 0.72, 0.86, rounded);

  // Zona 3: Kampung Ndeso Terraced Wet Rice Paddies (Sawah Terasering) + Bamboo Saung Hut!
  const paddyWaterMat = new T.MeshStandardMaterial({
    color: 0x4c7850,
    roughness: 0.14,
    metalness: 0.25,
  });
  for (let i = 0; i < 5; i++) {
    const px = -113 + i * 8;
    const py = 0.04 + i * 0.06;
    // Earthy mud bund (pematang sawah) + wet terraced paddy basin
    box(0x6d563c, px, py, 107, 7.6, 0.22, 22);
    const padWater = new T.Mesh(new T.PlaneGeometry(6.9, 20.9), paddyWaterMat);
    padWater.rotation.x = -Math.PI / 2;
    padWater.position.set(px, py + 0.125, 107);
    scene.add(padWater);
    // Organic clusters of arching rice stalk tufts (instanced leafBlade!) across each flooded terrace
    const colsPerRow = lite ? 5 : 7;
    const rows = lite ? 8 : 11;
    const stalkCol = i % 2 ? 0xa4bc3a : 0x4d8c30;
    for (let r = 0; r < rows; r++) {
      const rz = 97.6 + r * (18.8 / (rows - 1));
      for (let c = 0; c < colsPerRow; c++) {
        const rx = px - 2.8 + c * (5.6 / (colsPerRow - 1)) + (rand() - 0.5) * 0.28;
        for (let b = 0; b < 3; b++) {
          const stalk = box(
            stalkCol,
            rx,
            py + 0.12,
            rz + (rand() - 0.5) * 0.22,
            0.55,
            0.62 + rand() * 0.28,
            0.55,
            leafBlade,
          );
          stalk.rotation.order = "YXZ";
          stalk.rotation.y = b * 2.1 + rand() * 0.8;
          stalk.rotation.x = 0.22 + rand() * 0.26;
        }
      }
    }
  }
  // Traditional bamboo Saung Sawah hut overlooking the rice terraces
  const sx = -119.5, sz = 107;
  box(0x7c5332, sx, 0.45, sz, 3.0, 0.16, 3.0);
  for (const a of [-1.25, 1.25])
    for (const b of [-1.25, 1.25])
      box(0xb6904c, sx + a, 1.25, sz + b, 0.14, 2.5, 0.14, pole);
  for (const side of [-1, 1]) {
    const sr = box(0x8a6b38, sx + side * 0.95, 2.82, sz, 2.2, 0.14, 3.6);
    sr.rotation.z = -side * 0.45;
  }

  // Zona 4: Terminal Akhir Dunia (textured concrete apron + painted bay lines + shelter + 4 Angkot GLBs!)
  box(0x6f797f, 0, -0.05, 115, 44, 0.08, 29);
  for (const bx of [-18, -12, -6, 6, 12, 18])
    box(0xeec442, bx, 0.005, 114, 0.14, 0.02, 6.4); // painted yellow terminal parking bay lines
  // Terminal waiting shelter canopy along northern curb (clear of parked angkots & player path)
  box(0x889296, 0, 0.08, 127.5, 22, 0.18, 3.6);
  for (const px of [-9, -3, 3, 9])
    box(0x243144, px, 1.65, 127.5, 0.16, 3.2, 0.16, pole);
  box(0x2d5c6c, 0, 3.35, 127.5, 23, 0.16, 4.4);

  const gltfLoader = new GLTFLoader();
  const angkotReady = gltfLoader.loadAsync("_content/Game/angkot.glb").then(({ scene: model }) => {
    const liveries = [0x1a9687, 0x21809e, 0x2c8c64, 0x1b7c8e];
    [-15, -9, 9, 15].forEach((ax, idx) => {
      const van = model.clone(true);
      van.position.set(ax, 0, 114);
      van.rotation.y = idx % 2 ? 0 : Math.PI;
      van.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = !lite;
        o.receiveShadow = true;
        if (o.material?.name?.startsWith("AngkotBody") && idx > 0) {
          o.material = o.material.clone();
          o.material.color.setHex(liveries[idx % liveries.length]);
        }
      });
      scene.add(van);
    });
  });

  // Zona 5: Kampung Nelayan (weathered timber stilt piers + 4 animated Blender Perahu Jukung GLBs!)
  for (let x of [94, 108, 122, 136]) {
    box(wood, x, 0.18, -123, 3.1, 0.34, 25);
    for (let pz of [-114, -120, -126, -132])
      for (let sx2 of [-1.35, 1.35]) {
        box(0x4c2f20, x + sx2, -0.05, pz, 0.24, 1.5, 0.24, pole);
        box(0x3a2419, x + sx2, 0.45, pz, 0.22, 0.38, 0.22, pole); // mooring bollard
      }
  }
  const boats = [];
  const perahuReady = gltfLoader.loadAsync("_content/Game/perahu.glb").then(({ scene: model }) => {
    const sailColors = [0xc23827, 0x1d7085, 0xd48e24, 0x2c7858];
    [94, 108, 122, 136].forEach((bx, idx) => {
      const boat = model.clone(true);
      boat.position.set(bx + 4.4, -0.06, -125.5);
      boat.rotation.y = (idx % 2 ? 0.08 : -0.08) + Math.PI * 0.02;
      boat.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = !lite;
        o.receiveShadow = true;
        if (o.material?.name?.startsWith("BoatSail")) {
          o.material = o.material.clone();
          if (o.material.name.startsWith("BoatSailStripe") && idx > 0) {
            o.material.color.setHex(sailColors[idx % sailColors.length]);
          }
          // Backlit canvas sail translucency!
          if (!lite) {
            o.material.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <lights_fragment_end>",
                `#include <lights_fragment_end>
                reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.88, 0.65) * 0.22;
                `,
              );
            };
          }
        }
      });
      scene.add(boat);
      boats.push({ obj: boat, phase: idx * 1.45 });
    });
  });

  // Zona 6: Lereng Gunung Mountain Campsite (real volcanic ridge + A-frame canvas tents + glowing campfire!)
  buildMountainRange(scene);
  for (let i = -4; i <= 4; i++) {
    if (Math.abs(i) > 1) tree(i * 6.5, -132, 1.85);
  }
  // Sculpted peaked A-frame canvas camping tents with enclosed gable ends & horizontal ridge poles
  for (const [tx, tentCol] of [[-6.5, 0xe0852a], [6.5, 0x2d7a6e]]) {
    const gEnd = box(tentCol, tx, 0.0, -125, 2.8, 2.05, 3.7, gableGeo);
    gEnd.userData.finish = undefined;
    // Open dark doorway recess facing the campsite center
    box(0x1d1a18, tx, 0.72, -123.12, 1.05, 1.38, 0.08);
    // Horizontal wooden ridge pole along Z (scale Y=length before rotating X=90deg!)
    box(0x633a32, tx, 2.06, -125, 0.09, 4.05, 0.09, pole).rotation.x = Math.PI / 2;
    box(0x3b4a42, tx, 0.03, -125, 3.1, 0.06, 4.1); // waterproof groundsheet
  }
  // Stone-ringed glowing campfire clearly visible beside the tents!
  const fireX = -2.6, fireZ = -124.2;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    box(0x5a5753, fireX + Math.cos(a) * 0.62, 0.12, fireZ + Math.sin(a) * 0.62, 0.28, 0.22, 0.24, rounded);
  }
  box(0x4b2e1e, fireX, 0.14, fireZ, 0.14, 0.85, 0.14, pole).rotation.set(Math.PI / 2, 0, 0.6);
  box(0x4b2e1e, fireX, 0.16, fireZ, 0.14, 0.85, 0.14, pole).rotation.set(Math.PI / 2, 0, -0.7);
  const flame = new T.Mesh(
    new T.ConeGeometry(0.32, 0.85, 10),
    new T.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: 0.94 }),
  );
  flame.position.set(fireX, 0.54, fireZ);
  scene.add(flame);
  const fireLight = new T.PointLight(0xff8a30, 3.0, 18);
  fireLight.position.set(fireX, 1.1, fireZ);
  scene.add(fireLight);

  // Enclosed Vespa Racing Circuit (Sirkuit RT) + Start/Finish Gantry Arch!
  for (let x of [82, 126]) box(0x495460, x, -0.04, 108, 10, 0.1, 50);
  for (let z of [88, 128]) box(0x495460, 104, -0.045, z, 44, 0.1, 10);
  for (let k = 0; k < 27; k++) {
    let c = k % 2 ? 0xe84830 : 0xf7e8cb;
    for (let z of [83, 133]) box(c, 78 + k * 2, 0.28, z, 2, 0.56, 0.30, rounded);
    if (k < 25)
      for (let x of [77, 131]) box(c, x, 0.28, 84 + k * 2, 0.30, 0.56, 2, rounded);
  }
  for (let z of [93, 123]) box(wood, 104, 0.25, z, 34, 0.55, 0.25);
  for (let x of [87, 121]) box(wood, x, 0.25, 108, 0.25, 0.55, 30);
  // Start/Finish Gantry Arch framing (82, 88)
  for (const sx3 of [77.5, 86.5])
    box(0x243144, sx3, 2.2, 88, 0.24, 4.4, 0.24, pole);
  box(0x163845, 82, 4.35, 88, 9.6, 0.72, 0.36);
  for (let k = 0; k < 8; k++)
    box(k % 2 ? 0xffffff : 0x16191e, 78.5 + k * 1.0, 4.35, 87.8, 0.96, 0.52, 0.08);

  // Reflective Raindrop-Ripple Puddles on Kampung Roads
  const puddles = new T.Group();
  scene.add(puddles);
  const puddleMat = createPuddleMaterial();
  for (let j = 0; j < 60; j++) {
    const edge = new T.Shape();
    for (let a = 0; a <= 48; a++) {
      const theta = (a * Math.PI) / 24;
      const r =
        0.54 +
        0.115 * Math.sin(theta * 3 + j) +
        0.125 * Math.cos(theta * 5) +
        0.055 * Math.sin(theta * 11);
      edge[a ? "lineTo" : "moveTo"](Math.cos(theta) * r, Math.sin(theta) * r);
    }
    const p = new T.Mesh(new T.ShapeGeometry(edge), puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(
      rand() * 6 - 3 + ((j % 3) - 1) * 24,
      0.015,
      rand() * 60 - 30,
    );
    p.scale.set(0.76 + rand() * 1.4, 0.44 + rand(), 1);
    p.rotation.z = rand() * 3;
    puddles.add(p);
  }

  function updateEnv(wet, t, day, sunDir, skyColor) {
    const isWet = Boolean(wet);
    puddles.visible = isWet;
    riverMat.uniforms.uTime.value = t;
    riverMat.uniforms.uDay.value = day;
    riverMat.uniforms.uSunDir.value.copy(sunDir);
    riverMat.uniforms.uSky.value.copy(skyColor);

    seaMat.uniforms.uTime.value = t;
    seaMat.uniforms.uDay.value = day;
    seaMat.uniforms.uSunDir.value.copy(sunDir);
    seaMat.uniforms.uSky.value.copy(skyColor);

    if (isWet) {
      puddleMat.uniforms.uTime.value = t;
      puddleMat.uniforms.uDay.value = day;
      puddleMat.uniforms.uSky.value.copy(skyColor);
    }

    // Gentle boat buoyancy bobbing on coastal waves
    for (const b of boats) {
      b.obj.position.y = -0.06 + Math.sin(t * 1.6 + b.phase) * 0.055;
      b.obj.rotation.z = Math.sin(t * 1.3 + b.phase) * 0.042;
      b.obj.rotation.x = Math.cos(t * 1.1 + b.phase) * 0.022;
    }

    // Flickering mountain campfire
    const flick = 0.85 + 0.25 * Math.sin(t * 14.0) * Math.cos(t * 9.3);
    flame.scale.set(1.0, flick, 1.0);
    fireLight.intensity = (1.6 + Math.max(0, 0.7 - day) * 4.5) * flick;
  }

  return {
    updateEnv,
    setPlanarEnabled,
    ready: Promise.all([angkotReady, perahuReady]),
  };
}
