import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DecalGeometry } from "three/examples/jsm/geometries/DecalGeometry.js";

// Inject view-dependent backlit translucency onto thin foliage/cloth materials
function enableTranslucency(mat, tintHex, strength = 0.34) {
  const tint = new T.Color(tintHex);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTransTint = { value: tint };
    shader.uniforms.uTransStrength = { value: strength };
    shader.fragmentShader =
      "uniform vec3 uTransTint;\nuniform float uTransStrength;\n" +
      shader.fragmentShader.replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        vec3 tViewDir = normalize(vViewPosition);
        float tBack = pow(clamp(dot(tViewDir, vec3(0.45, -0.55, -0.55)), 0.0, 1.0), 2.2);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * uTransTint * (0.12 + uTransStrength * tBack);
        `,
      );
  };
}

// Create baked vertical crevice Ambient Occlusion + subtle warm GI bounce Lightmap texture
function createBakedAoAndLightMaps() {
  const aoCanvas = document.createElement("canvas");
  aoCanvas.width = 64;
  aoCanvas.height = 128;
  const actx = aoCanvas.getContext("2d");
  const agrad = actx.createLinearGradient(0, 0, 0, 128);
  // Darken top under-eave crevice & bottom ground-contact plinth for natural architectural grounding
  agrad.addColorStop(0.0, "#8f8f8f");
  agrad.addColorStop(0.14, "#f4f4f4");
  agrad.addColorStop(0.84, "#ffffff");
  agrad.addColorStop(0.95, "#b4b4b4");
  agrad.addColorStop(1.0, "#757575");
  actx.fillStyle = agrad;
  actx.fillRect(0, 0, 64, 128);
  const aoTex = new T.CanvasTexture(aoCanvas);

  const lmCanvas = document.createElement("canvas");
  lmCanvas.width = 64;
  lmCanvas.height = 128;
  const lctx = lmCanvas.getContext("2d");
  const lgrad = lctx.createLinearGradient(0, 0, 0, 128);
  // Subtle sky-blue zenith bounce + warm terracotta ground bounce (baked GI lightmap!)
  lgrad.addColorStop(0.0, "#4c5a6c");
  lgrad.addColorStop(0.45, "#5a564e");
  lgrad.addColorStop(1.0, "#6e553e");
  lctx.fillStyle = lgrad;
  lctx.fillRect(0, 0, 64, 128);
  const lmTex = new T.CanvasTexture(lmCanvas);
  lmTex.colorSpace = T.SRGBColorSpace;
  return { aoTex, lmTex };
}

// Create authentic Indonesian Kampung wall poster / moss / road drain decals
function createDecalTexture(kind, text1 = "", text2 = "", accent = "#bf3827") {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 256, 256);

  if (kind === "poster") {
    ctx.fillStyle = "#f4ebd2";
    ctx.fillRect(14, 14, 228, 228);
    ctx.fillStyle = accent;
    ctx.fillRect(14, 14, 228, 62);
    ctx.strokeStyle = "#2b2520";
    ctx.lineWidth = 5;
    ctx.strokeRect(18, 18, 220, 220);
    ctx.fillStyle = "#fff8e6";
    ctx.textAlign = "center";
    ctx.font = "bold 26px Arial";
    ctx.fillText(text1, 128, 54, 206);
    ctx.fillStyle = "#22201d";
    ctx.font = "bold 22px Arial";
    ctx.fillText(text2, 128, 136, 200);
    ctx.fillStyle = accent;
    ctx.fillRect(42, 168, 172, 42);
    ctx.fillStyle = "#fff8e6";
    ctx.font = "bold 20px Arial";
    ctx.fillText("RT 03 • RW 06", 128, 196);
  } else if (kind === "moss") {
    // Organic tropical dampness & moss stains along base of plastered kampung walls
    const g = ctx.createRadialGradient(128, 190, 12, 128, 170, 118);
    g.addColorStop(0, "rgba(44, 62, 30, 0.56)");
    g.addColorStop(0.55, "rgba(56, 70, 38, 0.28)");
    g.addColorStop(1, "rgba(56, 70, 38, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = i % 2 ? "rgba(38,54,24,0.22)" : "rgba(70,62,42,0.18)";
      ctx.beginPath();
      ctx.arc((i * 53) % 210 + 22, 120 + ((i * 37) % 120), 10 + (i % 18), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "grate") {
    // Weathered iron stormwater drain grate (tutup got) on asphalt edge
    ctx.fillStyle = "rgba(38,42,46,0.92)";
    ctx.fillRect(22, 22, 212, 212);
    ctx.fillStyle = "rgba(12,14,16,0.95)";
    for (let y = 42; y < 210; y += 26) ctx.fillRect(40, y, 176, 13);
    ctx.strokeStyle = "rgba(108,112,116,0.75)";
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, 208, 208);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function artDirection({
  scene,
  group,
  box,
  cube,
  rand,
  lite,
  renderer,
}) {
  const loader = new T.TextureLoader();
  if (location.protocol === "file:") loader.setCrossOrigin(undefined);
  const caps = renderer.capabilities.getMaxAnisotropy();
  const surfaces = {};

  const { aoTex, lmTex } = createBakedAoAndLightMaps();

  function pbr(name, u, v, strength = 0.72, bump = 0.0, useAo = false) {
    function map(type) {
      const url = "_content/Game/materials/" + name + "_" + type + ".jpg";
      let texture;
      if (location.protocol === "file:" && typeof createImageBitmap === "function") {
        // Offline Android file:// origin: decode local asset bytes into an origin-clean ImageBitmap
        // so WebGL2 texImage2D never throws opaque-origin SecurityError.
        texture = new T.Texture();
        texture.flipY = false;
        fetch(url)
          .then((res) => res.blob())
          .then((blob) =>
            createImageBitmap(blob, {
              imageOrientation: "flipY",
              premultiplyAlpha: "none",
            }),
          )
          .then((bmp) => {
            texture.image = bmp;
            texture.needsUpdate = true;
            renderer.shadowMap.needsUpdate = true;
          })
          .catch(() => {});
      } else {
        texture = loader.load(url, () => {
          renderer.shadowMap.needsUpdate = true;
        });
      }
      texture.wrapS = texture.wrapT = T.RepeatWrapping;
      texture.repeat.set(u, v);
      texture.anisotropy = Math.min(caps, lite ? 4 : 8);
      if (type === "Diffuse") texture.colorSpace = T.SRGBColorSpace;
      return texture;
    }
    const diff = map("Diffuse");
    const material = new T.MeshStandardMaterial({
      map: diff,
      roughness: 1,
    });
    // Normal + roughness maps are very cheap even on mobile GPUs and hugely improve realism!
    material.normalMap = map("nor_gl");
    material.normalScale.setScalar(strength);
    const rough = map("Rough");
    material.roughnessMap = rough;
    if (!lite && bump > 0) {
      material.bumpMap = rough;
      material.bumpScale = bump;
    }
    if (useAo) {
      material.aoMap = aoTex;
      material.aoMapIntensity = 0.58;
      material.lightMap = lmTex;
      material.lightMapIntensity = 0.34;
    }
    return material;
  }

  surfaces.asphalt = pbr("asphalt_02", 2, 12, 0.85, 0.035, false);
  surfaces.plaster = pbr("white_plaster_02", 2, 1.5, 0.65, 0.02, true);
  surfaces.clay = pbr("clay_roof_tiles", 3, 2, 0.86, 0.06, false);
  surfaces.wood = pbr("wood_table_001", 1, 1, 0.45, 0.025, false);
  surfaces.grass = pbr("grass_ground", 55, 55, 0.65, 0.02, false);
  surfaces.brick = pbr("brick_wall_001", 2.6, 0.35, 0.80, 0.055, true);
  surfaces.concrete = pbr("concrete_floor_02", 0.55, 1.05, 0.6, 0.02, true);
  surfaces.cement = pbr("concrete_floor_02", 2, 2, 0.6, 0.02, false);
  surfaces.track = surfaces.asphalt.clone();
  for (const prop of ["map", "normalMap", "roughnessMap"]) {
    if (surfaces.asphalt[prop]) {
      surfaces.track[prop] = surfaces.asphalt[prop].clone();
      surfaces.track[prop].repeat.set(12, 2);
    }
  }
  const roadSurface = (x, z) => {
    const surface = surfaces.asphalt.clone();
    for (const prop of ["map", "normalMap", "roughnessMap"])
      if (surface[prop]) {
        surface[prop] = surface[prop].clone();
        surface[prop].repeat.set(x, z);
      }
    return surface;
  };
  surfaces.lane = roadSurface(1.6, 60);
  surfaces.cross = roadSurface(60, 1.6);
  surfaces.farTile = surfaces.clay;

  const pot = new T.CylinderGeometry(0.52, 0.34, 1, 18);
  const pole = new T.CylinderGeometry(0.42, 0.5, 1, 12);
  const rounded = new RoundedBoxGeometry(1, 1, 1, 2, 0.08);

  // Realistic curved tropical potted leaf blade (pointed arching leaf with midrib V-fold!)
  const leafBlade = new T.BufferGeometry();
  {
    const lv = [];
    const lc = [];
    const segs = 7;
    function pushTri(a, b, c, ca, cb, cc) {
      lv.push(...a, ...b, ...c);
      lc.push(...ca, ...cb, ...cc);
    }
    const pt = (t, side) => {
      const w = Math.sin(Math.pow(t, 0.65) * Math.PI) * 0.24 * side;
      const y = t * 1.0;
      const droop = Math.pow(t, 1.85) * 0.38;
      const midFold = Math.abs(side) * 0.035;
      return [w, y, droop - midFold];
    };
    const colAt = (t) => [
      0.035 + 0.085 * t,
      0.135 + 0.215 * t,
      0.018 + 0.038 * t,
    ];
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const c0 = colAt(t0);
      const c1 = colAt(t1);
      const m0 = pt(t0, 0);
      const m1 = pt(t1, 0);
      for (const s of [-1, 1]) {
        const e0 = pt(t0, s);
        const e1 = pt(t1, s);
        pushTri(m0, e0, m1, c0, c0, c1);
        pushTri(e0, e1, m1, c0, c1, c1);
      }
    }
    leafBlade.setAttribute("position", new T.Float32BufferAttribute(lv, 3));
    leafBlade.setAttribute("color", new T.Float32BufferAttribute(lc, 3));
    leafBlade.computeVertexNormals();
  }
  surfaces.foliage = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.62,
  });
  if (!lite) enableTranslucency(surfaces.foliage, 0x9cd844, 0.42);

  // Sculpted organic foliage cluster for tropical mango / banyan shade trees
  const canopyGeo = new T.IcosahedronGeometry(0.55, 2);
  {
    const pos = canopyGeo.attributes.position;
    const cols = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const n = 1.0 + 0.17 * Math.sin(x * 7.5 + y * 5.2) * Math.cos(z * 6.8 - y * 4.1);
      pos.setXYZ(i, x * n, y * n * 0.82, z * n);
      const lift = Math.max(0, Math.min(1, y + 0.55));
      cols.push(0.055 + 0.105 * lift, 0.155 + 0.215 * lift, 0.028 + 0.042 * lift);
    }
    canopyGeo.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
    canopyGeo.computeVertexNormals();
  }

  // Triangular gable prism geometry (closes hollow triangular roof ends on houses!)
  const gableGeo = new T.BufferGeometry();
  {
    const gv = new Float32Array([
      // Front & back gable triangles + underside (width=1 along X, height=1 along Y, depth=1 along Z)
      -0.5, 0,  0.5,   0.5, 0,  0.5,   0, 1,  0.5,
       0.5, 0, -0.5,  -0.5, 0, -0.5,   0, 1, -0.5,
      -0.5, 0, -0.5,  -0.5, 0,  0.5,   0, 1,  0.5,
      -0.5, 0, -0.5,   0,   1,  0.5,   0, 1, -0.5,
       0.5, 0,  0.5,   0.5, 0, -0.5,   0, 1, -0.5,
       0.5, 0,  0.5,   0,   1, -0.5,   0, 1,  0.5,
    ]);
    gableGeo.setAttribute("position", new T.BufferAttribute(gv, 3));
    gableGeo.computeVertexNormals();
  }

  // Curved coconut palm trunk geometry (gently arched ringed trunk instead of rigid straight cylinder!)
  const curvedTrunk = new T.BufferGeometry();
  {
    const segsY = 10, segsR = 10;
    const tv = [], tu = [], ti = [];
    for (let iy = 0; iy <= segsY; iy++) {
      const t = iy / segsY;
      const r = (0.20 - 0.08 * t) * (1 + 0.08 * Math.sin(t * Math.PI * 16));
      const curveX = Math.sin(t * Math.PI * 0.65) * 0.28;
      for (let ir = 0; ir <= segsR; ir++) {
        const a = (ir / segsR) * Math.PI * 2;
        tv.push(curveX + Math.cos(a) * r, t, Math.sin(a) * r);
        tu.push(ir / segsR, t * 4);
      }
    }
    const st = segsR + 1;
    for (let iy = 0; iy < segsY; iy++) {
      for (let ir = 0; ir < segsR; ir++) {
        const a = iy * st + ir, b = (iy + 1) * st + ir;
        ti.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
    curvedTrunk.setAttribute("position", new T.Float32BufferAttribute(tv, 3));
    curvedTrunk.setAttribute("uv", new T.Float32BufferAttribute(tu, 2));
    curvedTrunk.setIndex(ti);
    curvedTrunk.computeVertexNormals();
  }

  // Bent feathered palm fronds with split leaflets
  const frond = new T.BufferGeometry(), vv = [], cc = [];
  function tri(a, b, c, l) {
    vv.push(...a, ...b, ...c);
    for (const s of [1, 0.78, 1.14]) cc.push(l * 0.28 * s, l * 0.62 * s, l * 0.12 * s);
  }
  function base(t) {
    return [t, 0.44 * Math.sin(t * 2.92) - 0.30 * t, 0];
  }
  for (let i = 0; i < 28; i++) {
    const t = i / 28, tip = (i + 1) / 28;
    for (const side of [-1, 1]) {
      const a = base(t), b = base(tip), c = base(t), d = base(tip);
      for (const p of [c, d]) {
        p[0] += 0.055 + 0.092 * t;
        p[1] -= 0.085 + rand() * 0.055;
        p[2] = side * (0.032 + 0.13 * Math.sin(Math.PI * t));
      }
      const l = 0.48 + rand() * 0.34;
      tri(a, b, c, l);
      tri(b, d, c, l);
    }
  }
  frond.setAttribute("position", new T.Float32BufferAttribute(vv, 3));
  frond.setAttribute("color", new T.Float32BufferAttribute(cc, 3));
  frond.computeVertexNormals();
  surfaces.palm = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.72,
  });
  if (!lite) enableTranslucency(surfaces.palm, 0x9ed43e, 0.48);

  const metal = new T.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.55,
    roughness: 0.36,
  });
  const glass = new T.MeshStandardMaterial({
    color: 0xd9eef5,
    roughness: 0.12,
    metalness: 0.18,
  });
  const lampGlow = new T.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: new T.Color(0xffb94d),
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  surfaces.metal = metal;
  surfaces.glass = glass;
  surfaces.lamp = lampGlow;

  function mark(o, name) {
    o.userData.finish = name;
    return o;
  }

  // Realistic terracotta planter with arching tropical leaves & subtle bougainvillea blooms
  function plant(x, y, z, h) {
    box(0xa65336, x, y + h * 0.21, z, h * 0.48, h * 0.44, h * 0.48, pot);
    box(0x883f28, x, y + h * 0.43, z, h * 0.54, h * 0.08, h * 0.54, pole);
    box(0x2f2119, x, y + h * 0.47, z, h * 0.44, h * 0.02, h * 0.44, pole);
    const nLeaves = lite ? 8 : 13;
    for (let i = 0; i < nLeaves; i++) {
      const a = i * 2.399 + rand() * 0.3;
      const spread = 0.28 + (i / nLeaves) * 0.58;
      const lh = h * (0.55 + rand() * 0.42);
      const blade = mark(
        box(0xffffff, x, y + h * 0.45, z, lh * 0.85, lh, lh * 0.85, leafBlade),
        "foliage",
      );
      blade.rotation.order = "YXZ";
      blade.rotation.y = a;
      blade.rotation.x = spread;
    }
    // Subtle natural tropical blooms nestled inside the leaf crown (petals, never boxy cubes)
    if (rand() > 0.58) {
      const bloomCol = rand() > 0.5 ? 0xd93b68 : 0xeb7e2a;
      for (let b = 0; b < 5; b++) {
        const a = b * 1.26 + rand() * 0.4;
        const petal = box(
          bloomCol,
          x + Math.cos(a) * h * 0.13,
          y + h * (0.64 + rand() * 0.12),
          z + Math.sin(a) * h * 0.13,
          h * 0.14,
          h * 0.16,
          h * 0.14,
          leafBlade,
        );
        petal.rotation.order = "YXZ";
        petal.rotation.y = a;
        petal.rotation.x = 0.85;
      }
    }
  }

  // Alternating realistic curved Coconut Palms (with coconut clusters!) and leafy Indonesian Mango trees
  function tree(x, z, s) {
    const isPalm = rand() > 0.38;
    if (isPalm) {
      const h = s * (3.6 + rand() * 2.4);
      const rotY = rand() * Math.PI * 2;
      const trunk = mark(box(0x7c5a43, x, 0, z, s, h, s, curvedTrunk), "wood");
      trunk.rotation.y = rotY;
      // Tip offset matches curvedTrunk sin(pi*0.65)*0.28
      const tipOff = 0.249 * s;
      const tx = x + Math.cos(rotY) * tipOff;
      const tz = z - Math.sin(rotY) * tipOff;
      // Cluster of hanging green-brown coconuts under the crown!
      for (let c = 0; c < 4; c++) {
        const ca = c * 1.57 + rotY;
        box(
          c % 2 ? 0x5c6e2a : 0x6b4b28,
          tx + Math.cos(ca) * 0.19 * s,
          h - 0.22 * s,
          tz + Math.sin(ca) * 0.19 * s,
          0.17 * s,
          0.21 * s,
          0.17 * s,
          rounded,
        );
      }
      for (let i = 0; i < (lite ? 9 : 14); i++) {
        const l = s * (1.85 + rand() * 0.9);
        const blade = mark(box(0xffffff, tx, h, tz, l, l, l, frond), "palm");
        blade.rotation.order = "YXZ";
        blade.rotation.y = i * 2.399 + rotY;
        blade.rotation.z = 0.54 - i * 0.062;
      }
    } else {
      // Lush Indonesian tropical shade tree (Pohon Mangga / Beringin)
      const h = s * (2.6 + rand() * 1.3);
      mark(box(0x634532, x, h * 0.5, z, s * 0.36, h, s * 0.36, pole), "wood");
      // Branching limbs + layered organic foliage canopy puffs
      const puffs = [
        [0, h + s * 0.95, 0, 1.95],
        [-0.82 * s, h + s * 0.62, 0.55 * s, 1.48],
        [0.86 * s, h + s * 0.58, -0.45 * s, 1.45],
        [0.32 * s, h + s * 0.68, 0.82 * s, 1.38],
        [-0.44 * s, h + s * 0.72, -0.78 * s, 1.35],
      ];
      for (const [ox, oy, oz, rad] of puffs) {
        const c = mark(
          box(0xffffff, x + ox, oy, z + oz, rad * s, rad * s, rad * s, canopyGeo),
          "foliage",
        );
        c.rotation.set(rand() * 2, rand() * 6, rand() * 2);
      }
    }
  }

  // Enhanced Kampung House Facade: gables, AC outdoor unit, PLN meter, porch lamp, carved louvers, soft laundry
  function facade(front, z, dir, h, roofCol) {
    const at = (color, d, y, u, w, b, l, geo) =>
      box(color, front + dir * d, y, z + u, w, b, l, geo);

    // Side plaster pilasters & stone foundation plinths
    for (let side of [-1, 1]) {
      at(0xf3debb, 0.08, h / 2, side * 2.83, 0.30, h, 0.25);
      at(0x706256, 0.14, 0.36, side * 2.83, 0.34, 0.72, 0.34);
      for (let j = 0; j < 4; j++)
        at(0x452f24, 0.11, 0.48 + j * 0.48, -1.35, 0.11, 0.37, 1.07);
    }

    // Window iron grilles, wooden shutters, sills & concrete ventilation roster blocks
    for (let y of h > 5 ? [1.6, 4.3] : [1.6]) {
      for (let i = 0; i < 8; i++)
        at(0x3a3530, 0.20, y, 0.17 + i * 0.237, 0.044, 1.40, 0.024);
      for (let i of [-0.54, 0, 0.54])
        at(0x523f34, 0.21, y + i, 1, 0.044, 0.032, 2.02);
      at(0xdcc7ae, 0.19, y - 0.82, 1, 0.38, 0.10, 2.34);
      // Ventilation roster header strip above window
      at(0xe5d3b5, 0.14, y + 0.94, 1, 0.22, 0.18, 2.26);
    }

    // Above-door wooden louver vents + awning support diagonal brackets + fascia beam
    for (let i = 0; i < 5; i++)
      at(0x4a3a2d, 0.04, 2.54, -1.74 + i * 0.2, 0.11, 0.16, 0.135);
    for (let u of [-2.3, 2.3])
      at(0x3b332d, 0.58, 2.43, u, 1.46, 0.042, 0.042).rotation.z = -dir * 0.41;
    at(0x5a4336, 0.08, 2.91, 0, 0.24, 0.14, 5.74);

    // PLN electricity meter box + conduit pipe + warm glowing porch light!
    at(0xe6dcc2, 0.15, 1.79, -2.37, 0.14, 0.36, 0.24, rounded);
    at(0x343a40, 0.23, 1.84, -2.37, 0.04, 0.11, 0.16);
    at(0x393732, 0.14, 2.52, -2.4, 0.028, 1.17, 0.028, pole);
    // Warm porch wall lamp above front door
    at(0x28313a, 0.18, 2.58, -1.35, 0.18, 0.07, 0.18, rounded);
    mark(at(0xfff0c8, 0.22, 2.48, -1.35, 0.14, 0.14, 0.14, rounded), "lamp");

    // Iconic outdoor AC condenser unit on side of facade (half of houses!)
    if (rand() > 0.42) {
      const acY = h > 5 ? 3.55 : 2.32;
      at(0xe8e4d8, 0.28, acY, 2.32, 0.32, 0.52, 0.68, rounded);
      at(0x262c32, 0.44, acY, 2.24, 0.04, 0.36, 0.36, pole).rotation.z = Math.PI / 2;
      at(0x34393e, 0.24, acY - 0.32, 2.32, 0.36, 0.05, 0.54); // metal wall bracket
    }

    // Two-story veranda balcony with metal railing & soft folded draped laundry
    if (h > 5) {
      at(0xe2d1ac, 0.44, 3.26, 0, 1.24, 0.18, 5.88);
      for (let j = -10; j <= 10; j++)
        at(0x243236, 0.98, 3.74, j * 0.265, 0.044, 0.88, 0.044);
      at(0x3a3e3b, 0.98, 4.16, 0, 0.074, 0.072, 5.56);
      const laundry = [0xd9cdab, 0x993e34, 0x3b6778, 0xe8dfd0, 0xc78936];
      laundry.forEach((c, i) => {
        const cloth = at(
          c,
          1.03,
          3.84,
          -2.05 + i * 0.68,
          0.045,
          0.62 + rand() * 0.38,
          0.52,
          rounded,
        );
        cloth.rotation.z = dir * (0.04 + rand() * 0.05);
      });
    }

    // Terracotta potted tropical plants flanking porch
    plant(front + dir * 0.88, 0.12, z + 2.04, 0.86 + rand() * 0.42);
    plant(front + dir * 1.14, 0.12, z + 1.56, 0.62);
  }

  // Projected Decals (Indonesian Kampung posters, weathered wall moss stains & road drain grates)
  function addKampungDecals() {
    const posterDefs = [
      ["LOMBA 17-AN", "PANJAT PINANG!", "#c43025"],
      ["SERVIS VESPA", "BANG JALI OK!", "#1f687a"],
      ["NASI UDUK", "WARUNG BU YATI", "#c87b1e"],
      ["JAGA BERSIH", "KAMPUNG SENGGOL", "#23734a"],
    ];
    const posterMats = posterDefs.map(([t1, t2, acc]) =>
      new T.MeshStandardMaterial({
        map: createDecalTexture("poster", t1, t2, acc),
        transparent: true,
        roughness: 0.86,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        depthWrite: false,
      }),
    );
    const mossMat = new T.MeshStandardMaterial({
      map: createDecalTexture("moss"),
      transparent: true,
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      depthWrite: false,
    });
    const grateMat = new T.MeshStandardMaterial({
      map: createDecalTexture("grate"),
      transparent: true,
      roughness: 0.55,
      metalness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      depthWrite: false,
    });

    // Use genuine DecalGeometry projected onto house wall proxy meshes & asphalt surface
    const wallProxy = new T.Mesh(new T.BoxGeometry(7.2, 4.0, 5.9));
    let pIdx = 0;
    for (const x of [-8.4, 8.4]) {
      const dir = x < 0 ? 1 : -1;
      for (const z of [-15, -9, 9, 15]) {
        wallProxy.position.set(x, 2.0, z);
        wallProxy.updateMatrixWorld(true);
        // Tropical dampness/moss stain decal along lower wall foundation
        const mossGeo = new DecalGeometry(
          wallProxy,
          new T.Vector3(x + dir * 3.6, 0.72, z + (pIdx % 2 ? 0.4 : -0.3)),
          new T.Euler(0, dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0),
          new T.Vector3(2.2, 1.35, 0.3),
        );
        const mossMesh = new T.Mesh(mossGeo, mossMat);
        mossMesh.receiveShadow = true;
        scene.add(mossMesh);

        // Authentic Indonesian kampung street poster decal
        if (pIdx % 2 === 0) {
          const postGeo = new DecalGeometry(
            wallProxy,
            new T.Vector3(x + dir * 3.6, 1.82, z - 2.42),
            new T.Euler(0, dir > 0 ? Math.PI / 2 : -Math.PI / 2, (pIdx % 3 - 1) * 0.04),
            new T.Vector3(0.68, 0.74, 0.25),
          );
          const postMesh = new T.Mesh(postGeo, posterMats[(pIdx >> 1) % posterMats.length]);
          postMesh.receiveShadow = true;
          scene.add(postMesh);
        }
        pIdx++;
      }
    }

    // Cast-iron road stormwater grates & zebra crosswalk stripes projected onto central asphalt
    const roadProxy = new T.Mesh(new T.BoxGeometry(10, 0.1, 64));
    roadProxy.position.set(0, -0.05, 0);
    roadProxy.updateMatrixWorld(true);
    for (const gz of [-18, -4, 10, 20]) {
      for (const gx of [-3.55, 3.55]) {
        const gGeo = new DecalGeometry(
          roadProxy,
          new T.Vector3(gx, 0.0, gz),
          new T.Euler(-Math.PI / 2, 0, 0),
          new T.Vector3(0.72, 0.72, 0.2),
        );
        const gMesh = new T.Mesh(gGeo, grateMat);
        gMesh.receiveShadow = true;
        scene.add(gMesh);
      }
    }
    // Faded painted pedestrian zebra crossing near the northern Gapura
    const stripeMat = new T.MeshStandardMaterial({
      color: 0xe6dec8,
      roughness: 0.88,
      transparent: true,
      opacity: 0.68,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      depthWrite: false,
    });
    for (let sx = -2.8; sx <= 2.81; sx += 0.93) {
      const zGeo = new DecalGeometry(
        roadProxy,
        new T.Vector3(sx, 0.0, -21.2),
        new T.Euler(-Math.PI / 2, 0, 0),
        new T.Vector3(0.42, 1.85, 0.2),
      );
      const zMesh = new T.Mesh(zGeo, stripeMat);
      zMesh.receiveShadow = true;
      scene.add(zMesh);
    }
  }

  // True multi-level THREE.LOD outer-perimeter tropical shade trees (High / Medium / Low detail)
  function addLodPerimeterTrees() {
    const hiTrunk = new T.CylinderGeometry(0.18, 0.28, 3.2, 10);
    const loTrunk = new T.CylinderGeometry(0.20, 0.28, 3.2, 5);
    const hiCrown = canopyGeo;
    const medCrown = new T.IcosahedronGeometry(1.45, 1);
    const loCrown = new T.OctahedronGeometry(1.45, 0);
    const medMat = new T.MeshStandardMaterial({ color: 0x3b6c2c, roughness: 0.84 });
    const loMat = new T.MeshStandardMaterial({ color: 0x346229, roughness: 0.9 });

    const coords = [
      [-40, -18], [40, -18], [-40, 18], [40, 18],
      [-42, -55], [42, -55], [-42, 55], [42, 55],
      [-72, -25], [72, -25], [-72, 25], [72, 25],
      [-75, -70], [75, -70], [-75, 70], [75, 70],
    ];
    for (const [lx, lz] of coords) {
      const lod = new T.LOD();
      // Level 0 (0 - 42m): detailed trunk + layered organic foliage clusters
      const g0 = new T.Group();
      const t0 = new T.Mesh(hiTrunk, surfaces.wood);
      t0.position.y = 1.6;
      g0.add(t0);
      for (const [ox, oy, oz, sc] of [[0, 3.8, 0, 2.5], [-1.0, 3.3, 0.7, 1.8], [1.0, 3.2, -0.6, 1.7]]) {
        const c = new T.Mesh(hiCrown, surfaces.foliage);
        c.position.set(ox, oy, oz);
        c.scale.setScalar(sc);
        g0.add(c);
      }
      lod.addLevel(g0, 0);

      // Level 1 (42 - 92m): medium poly trunk + single crown
      const g1 = new T.Group();
      const t1 = new T.Mesh(loTrunk, surfaces.wood);
      t1.position.y = 1.6;
      const c1 = new T.Mesh(medCrown, medMat);
      c1.position.y = 3.7;
      g1.add(t1, c1);
      lod.addLevel(g1, 42);

      // Level 2 (92m+): ultra-light distant silhouette
      const c2 = new T.Mesh(loCrown, loMat);
      c2.position.y = 3.6;
      lod.addLevel(c2, 92);

      lod.position.set(lx, 0, lz);
      scene.add(lod);
    }
  }

  // Real Blender Gerobak GLB loader & placer!
  const cartSpots = [];
  const steamEmitters = [];
  const cartLampMats = [];
  function cart(x, z, styleIdx = 0) {
    cartSpots.push({ x, z, styleIdx });
    steamEmitters.push({ x: x + (x < 0 ? 0.1 : -0.1), y: 1.78, z: z + 0.65 });
  }

  const gltfLoader = new GLTFLoader();
  const cartReady = gltfLoader.loadAsync("_content/Game/gerobak.glb").then(({ scene: model }) => {
    const canopyColors = [0xb82b22, 0x1e6961, 0xc97b1e];
    const bodyColors = [0x156858, 0x26526b, 0x6e4328];
    cartSpots.forEach(({ x, z, styleIdx }, idx) => {
      const inst = model.clone(true);
      inst.position.set(x, 0, z);
      // Face cart showcase toward the center street!
      inst.rotation.y = x < 0 ? 0 : Math.PI;
      inst.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        const mname = o.material?.name || "";
        if (mname.startsWith("CartCanopyRed") && idx > 0) {
          o.material = o.material.clone();
          o.material.color.setHex(canopyColors[styleIdx % canopyColors.length]);
        }
        if (mname.startsWith("CartBody") && idx > 0) {
          o.material = o.material.clone();
          o.material.color.setHex(bodyColors[styleIdx % bodyColors.length]);
        }
        if (mname.startsWith("CartGlass")) {
          o.material = o.material.clone();
          o.material.transparent = true;
          o.material.opacity = 0.24;
          o.material.depthWrite = false;
        }
        if (mname.startsWith("CartLamp")) {
          o.material = o.material.clone();
          cartLampMats.push(o.material);
        }
      });
      scene.add(inst);
    });
  });

  // Authentic Kampung Landmarks (Pos Ronda, Bengkel, Panggung, Bak Air) placed neatly without blocking paths!
  function landmarks() {
    // 1. Pos Ronda pavilion tucked on eastern sidewalk edge near (3, 18)
    const rx = 5.55, rz = 18.2;
    box(0x6e5948, rx, 0.14, rz, 2.3, 0.28, 2.4); // raised concrete floor
    for (const sx of [-0.95, 0.95])
      for (const sz of [-1.0, 1.0])
        box(0x633a32, rx + sx, 1.38, rz + sz, 0.13, 2.3, 0.13, pole);
    // Wooden bench & perimeter railing + hanging bamboo Kentongan slit-drum!
    box(0x7a482a, rx + 0.55, 0.62, rz, 0.65, 0.10, 1.85);
    box(0x7a482a, rx, 0.98, rz + 1.0, 1.9, 0.08, 0.08);
    box(0x7a482a, rx, 0.98, rz - 1.0, 1.9, 0.08, 0.08);
    box(0xc79e54, rx - 0.95, 1.72, rz - 0.55, 0.18, 0.72, 0.18, pole); // Kentongan!
    mark(box(0xfff0c8, rx, 2.28, rz, 0.18, 0.18, 0.18, rounded), "lamp");
    // Pitched clay-tile Pos Ronda roof + ridge
    for (const side of [-1, 1]) {
      const rp = mark(box(0xffffff, rx + side * 0.72, 2.74, rz, 1.68, 0.14, 2.8), "clay");
      rp.rotation.z = -side * 0.36;
    }
    box(0x9c3e26, rx, 3.04, rz, 0.24, 0.18, 2.86);

    // 2. Bak Air / Elevated Blue Water Tank (Toren Air) near (14, 21) -> shifted slightly to (14.4, 22.4)
    const tx = 14.5, tz = 22.6;
    box(0x7d6d5f, tx, 0.45, tz, 1.45, 0.9, 1.45); // brick cistern base
    for (const sx of [-0.55, 0.55])
      for (const sz of [-0.55, 0.55])
        mark(box(0x243144, tx + sx, 1.7, tz + sz, 0.09, 2.2, 0.09, pole), "metal");
    box(0x1f6aa5, tx, 3.25, tz, 1.15, 1.25, 1.15, pole); // Iconic Indonesian blue water tank!
    box(0x185585, tx, 3.92, tz, 0.45, 0.14, 0.45, pole);

    // 3. Bengkel Vespa props near (20, 6) -> tucked at (21.8, 6.2)
    const bx = 22.0, bz = 6.2;
    box(0x52392b, bx, 0.46, bz - 0.8, 0.9, 0.92, 1.8); // workbench
    box(0x1e5c8a, bx - 0.2, 0.48, bz + 1.1, 0.56, 0.92, 0.56, pole); // blue oil drum
    box(0xb53226, bx + 0.5, 0.48, bz + 1.25, 0.56, 0.92, 0.56, pole); // red oil drum
    for (let k = 0; k < 3; k++)
      box(0x1f2226, bx + 0.35, 0.14 + k * 0.22, bz - 1.9, 0.62, 0.20, 0.62, pole); // tire stack!

    // 4. Panggung Kampung stage near (21, -18) -> tucked at (22.2, -18.5)
    const px = 22.8, pz = -18.5;
    box(0x633a32, px, 0.38, pz, 3.2, 0.76, 5.4); // timber stage platform
    box(0xbf2c22, px - 1.62, 0.38, pz, 0.06, 0.72, 5.38); // festive red stage skirting
    for (const sz of [-2.2, 2.2]) {
      // Sound Horeg dual speaker towers!
      box(0x1e2228, px - 0.8, 1.38, pz + sz, 0.78, 1.25, 0.82, rounded);
      box(0x363d47, px - 1.2, 1.15, pz + sz, 0.06, 0.46, 0.46, pole).rotation.z = Math.PI / 2;
      box(0x363d47, px - 1.2, 1.68, pz + sz, 0.06, 0.38, 0.38, pole).rotation.z = Math.PI / 2;
      mark(box(0x243144, px + 1.3, 2.1, pz + sz, 0.12, 3.5, 0.12, pole), "metal");
    }
    mark(box(0x243144, px + 1.3, 3.85, pz, 0.12, 0.12, 4.6), "metal");
    for (let k = -3; k <= 3; k++)
      mark(box(0xfff0c8, px + 1.15, 3.68, pz + k * 0.65, 0.15, 0.15, 0.15, rounded), "lamp");
  }

  function finish() {
    landmarks();
    addKampungDecals();
    addLodPerimeterTrees();

    // Sculpted Timber & Brick Kampung Senggol Gate (Gapura Nusantara)
    const panel = document.createElement("canvas");
    panel.width = 1024;
    panel.height = 176;
    const ctx = panel.getContext("2d");
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 176);
    bgGrad.addColorStop(0, "#104332");
    bgGrad.addColorStop(1, "#0b2e22");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 176);
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#eab95f";
    ctx.strokeRect(10, 10, 1004, 156);
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 984, 136);
    ctx.fillStyle = "#fff8df";
    ctx.textAlign = "center";
    ctx.font = "bold 66px Georgia";
    ctx.fillText("KAMPUNG  SENGGOL", 512, 90);
    ctx.font = "bold 34px Arial";
    ctx.fillStyle = "#f4c468";
    ctx.fillText("R T   0 3   •   R W   0 6   •   J A K A R T A", 512, 140);
    const board = new T.CanvasTexture(panel);
    board.colorSpace = T.SRGBColorSpace;
    board.anisotropy = 4;

    for (const z of [-23, 26]) {
      const gate = new T.Mesh(
        new T.PlaneGeometry(7.4, 1.2),
        new T.MeshStandardMaterial({ map: board, roughness: 0.65 }),
      );
      gate.rotation.y = z < 0 ? 0 : Math.PI;
      gate.position.set(0, 4.76, z + (z < 0 ? 0.24 : -0.24));
      scene.add(gate);
      box(0x6b3c23, 0, 4.76, z, 8.1, 1.32, 0.42);
      for (const side of [-1, 1]) {
        box(0x88482b, side * 3.74, 2.55, z, 0.34, 5.1, 0.44);
        box(0x624937, side * 3.74, 0.69, z, 0.72, 1.38, 0.76);
        box(0xf1d5a8, side * 3.74, 1.36, z, 0.82, 0.18, 0.86);
        const roof = mark(
          box(0xffffff, 0, 5.62, z + side * 0.52, 9.0, 0.15, 1.3),
          "clay",
        );
        roof.rotation.x = side * 0.38;
        for (let a = 0; a < 4; a++)
          box(0xba3d2d, side * 3.74, 1.66 + a * 0.62, z, 0.38, 0.32, 0.50);
        // Warm glowing lanterns hanging under Gapura corners!
        mark(box(0xfff0c8, side * 3.25, 3.92, z, 0.22, 0.28, 0.22, rounded), "lamp");
        tree(side * 7.4, z, 1.65);
      }
      box(0x9a3d26, 0, 5.92, z, 9.1, 0.18, 0.24); // ridge beam
    }

    // Coconut & tropical groves framing the bridge (crossing clear)
    for (const x of [-11, -6, 6, 11]) {
      tree(x, -29, 1.48);
      tree(x, -46, 2.25);
      for (let i = 0; i < 4; i++)
        plant(x + rand() * 3, -0.1, -29 - rand() * 2, 1.1 + rand() * 0.7);
    }

    // Scattered fallen tropical dry leaves along curbs
    for (let i = 0; i < 160; i++) {
      const sign = i % 2 ? 1 : -1;
      const x = sign * (3.24 + rand() * 0.74), z = rand() * 46 - 23;
      box(
        [0xa07538, 0x7e4f28, 0x7f7c34][i % 3],
        x,
        0.014,
        z,
        0.05 + rand() * 0.06,
        0.010,
        0.09 + rand() * 0.09,
        rounded,
      ).rotation.y = rand() * 6;
    }

    // Roadside potted plants
    for (let z of [-20, -11, 1, 12, 20]) {
      const side = z % 2 ? 1 : -1;
      for (let j = 0; j < 2; j++)
        plant(
          side * (3.85 + rand() * 0.42),
          0.12,
          z + j * 0.62,
          0.62 + rand() * 0.52,
        );
    }

    // Batch all static meshes into InstancedMeshes grouped by geometry + PBR material!
    const bags = new Map();
    for (const o of group.children) {
      const { x: w, y: h } = o.scale;
      const rgb = o.material.color.getHex();
      let name = o.userData.finish;
      if (!name) {
        if (rgb === 0xd7bc90) name = w === 8 ? "lane" : "cross";
        else if (rgb === 0x993728) name = "farTile";
        else if (rgb === 0xbaada0) name = w === 10 ? "asphalt" : "track";
        else if (rgb === 0xe2ccae) name = "concrete";
        else if (rgb === 0x6f797f) name = "cement";
        else if (rgb === 0x94ba69 || rgb === 0x91b968) name = "grass";
        else if (w === 7.2 && h > 2) name = "plaster";
        else if (w === 4.45 && h > 0.2) name = "clay";
        else if (w === 7.3) name = "brick";
        else if (rgb === 0x633a32 || rgb === 0x925531 || rgb === 0x402c23 || rgb === 0x6b3c23 || rgb === 0x7a482a)
          name = "wood";
        else if (rgb === 0x32566a) name = "glass";
        else if (rgb === 0x243144) name = "metal";
      }
      const key = o.geometry.uuid + "_" + name;
      if (!bags.has(key)) bags.set(key, { geo: o.geometry, name, list: [] });
      bags.get(key).list.push(o);
    }

    const baseMaterial = new T.MeshStandardMaterial({ roughness: 0.78 });
    for (const { list, name, geo } of bags.values()) {
      // Ensure uv1 exists whenever aoMap/lightMap are used on the geometry
      if (!geo.attributes.uv1 && geo.attributes.uv) {
        geo.setAttribute("uv1", geo.attributes.uv);
      }
      const mat = surfaces[name] || baseMaterial;
      const batch = new T.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => {
        m.updateMatrix();
        batch.setMatrixAt(i, m.matrix);
        const tint = m.material.color.clone();
        if (
          [
            "brick",
            "grass",
            "clay",
            "asphalt",
            "concrete",
            "cement",
            "track",
            "lane",
            "cross",
            "foliage",
            "palm",
            "lamp",
          ].includes(name)
        )
          tint.set(0xffffff);
        if (name === "wood") tint.set(0xb69475);
        if (name === "plaster") tint.multiplyScalar(1.32);
        batch.setColorAt(i, tint);
      });
      batch.castShadow = name !== "grass" && name !== "asphalt" && name !== "lane" && name !== "cross";
      batch.receiveShadow = true;
      scene.add(batch);
    }
    group.clear();
  }

  return {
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
  };
}
