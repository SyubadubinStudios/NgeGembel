import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

// Authentic visual profiles for the 8 playable Indonesian kampung heroes
const HERO_PROFILES = [
  // 0: Ujang - Raja Kolong Jembatan
  { shirt: 0xe69c2a, denim: 0x324c68, skin: 0xb8784e, hat: "cap", capCol: 0xbf3324, bag: true, bagCol: 0x265e57, apron: false, glasses: false },
  // 1: Siti - Ratu Gang Senggol
  { shirt: 0xc94a3b, denim: 0x2c3e52, skin: 0xc88a5e, hat: "hijab", hijabCol: 0x2f7c73, bag: false, apron: false, glasses: false },
  // 2: Pak Darto - Sultan Pengangguran
  { shirt: 0x2c7864, denim: 0x3b3d42, skin: 0xa66742, hat: "peci", bag: false, apron: false, glasses: true },
  // 3: Bu Yati - Emak-Emak Legend
  { shirt: 0xecd39f, denim: 0x45352d, skin: 0xb9794f, hat: "hijab", hijabCol: 0x8f2e30, bag: false, apron: true, apronCol: 0x99342a, glasses: false },
  // 4: Bang Jali - Preman Tobat
  { shirt: 0x2f5a84, denim: 0x242a34, skin: 0x995a3a, hat: "cap", capCol: 0x243140, bag: true, bagCol: 0x4d3a2c, apron: false, glasses: false },
  // 5: Mpok Nani - Ratu Warung
  { shirt: 0xd46b79, denim: 0x3d3646, skin: 0xc98c62, hat: "bun", bag: false, apron: true, apronCol: 0x1d6b60, glasses: false },
  // 6: Mbah Karto - Sesepuh Kampung
  { shirt: 0x7b8848, denim: 0x4f3e31, skin: 0x9f623e, hat: "peci", bag: false, apron: false, glasses: true },
  // 7: Mak Ijah - Nenek Barbar
  { shirt: 0x6f5185, denim: 0x362f3b, skin: 0xab6c46, hat: "hijab", hijabCol: 0xb87c2b, bag: false, apron: true, apronCol: 0x2c5c52, glasses: true },
];

// Resident gender/style hints matching Residents.cs Names[0..29]
const FEMALE_INDICES = new Set([1, 4, 6, 8, 11, 13, 15, 17, 19, 21, 22, 24, 26, 28]);
const SHIRT_PALETTE = [
  0xe3962c, 0xb53c2e, 0x267967, 0xe8ce9b, 0x36648b, 0xcf6d79, 0x655087,
  0x7e8f44, 0xd4793c, 0x39828d, 0x8f4350, 0x5c7554,
];
const HIJAB_PALETTE = [0x2f7c73, 0x8d3538, 0xc78938, 0x3f5e84, 0x6c4c7a, 0x4c6e50, 0xb8665e];
const CAP_PALETTE = [0xb73323, 0x253345, 0x4a6855, 0x973e28, 0xb88446];
const SKIN_PALETTE = [0xbc7c52, 0xa86842, 0xcf9064, 0x965539, 0xc18358];
const DENIM_PALETTE = [0x334b66, 0x3f3e42, 0x2a3f54, 0x5c4436, 0x38423a];

function residentProfile(idx) {
  const female = FEMALE_INDICES.has(idx);
  const job = idx % 6; // 0:RT, 1:penjahit, 2:mekanik, 3:nelayan, 4:pedagang, 5:petani
  return {
    shirt: SHIRT_PALETTE[idx % SHIRT_PALETTE.length],
    denim: DENIM_PALETTE[idx % DENIM_PALETTE.length],
    skin: SKIN_PALETTE[idx % SKIN_PALETTE.length],
    hat: female
      ? idx % 3 === 0 ? "bun" : "hijab"
      : idx === 0 || idx % 7 === 0 ? "peci" : idx % 3 === 0 ? "cap" : "short",
    capCol: CAP_PALETTE[idx % CAP_PALETTE.length],
    hijabCol: HIJAB_PALETTE[idx % HIJAB_PALETTE.length],
    bag: !female && idx % 5 === 0,
    bagCol: CAP_PALETTE[(idx + 2) % CAP_PALETTE.length],
    apron: job === 4 || (female && idx % 6 === 1),
    apronCol: idx % 2 ? 0x8f3329 : 0x1d685c,
    glasses: idx === 0 || idx % 8 === 6,
  };
}

function applyProfile(actor, prof) {
  const { parts, mats } = actor.userData;
  if (!parts) return;
  const setVis = (name, visible) => {
    const list = parts[name];
    if (list) for (const node of list) node.visible = visible;
  };
  setVis("HairShort", prof.hat === "short" || prof.hat === "cap" || prof.hat === "peci");
  setVis("HairBun", prof.hat === "bun");
  setVis("Accessory_Cap", prof.hat === "cap");
  setVis("Accessory_Peci", prof.hat === "peci");
  setVis("Accessory_Hijab", prof.hat === "hijab");
  setVis("Accessory_Bag", !!prof.bag);
  setVis("Accessory_Apron", !!prof.apron);
  setVis("Accessory_Glasses", !!prof.glasses);

  if (mats.Skin) mats.Skin.color.setHex(prof.skin);
  if (mats.Shirt) mats.Shirt.color.setHex(prof.shirt);
  if (mats.Collar) mats.Collar.color.setHex(prof.shirt).multiplyScalar(0.84);
  if (mats.Denim) mats.Denim.color.setHex(prof.denim);
  if (mats.HatCap && prof.capCol) mats.HatCap.color.setHex(prof.capCol);
  if (mats.HijabCloth && prof.hijabCol) mats.HijabCloth.color.setHex(prof.hijabCol);
  if (mats.BagPack && prof.bagCol) mats.BagPack.color.setHex(prof.bagCol);
  if (mats.ApronCloth && prof.apronCol) mats.ApronCloth.color.setHex(prof.apronCol);
}

export function actors(scene, lite) {
  // Soft contact shadow blob underneath every character
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 96;
  const ctx = shadowCanvas.getContext("2d");
  const grad = ctx.createRadialGradient(48, 48, 2, 48, 48, 48);
  grad.addColorStop(0, "#120a05b0");
  grad.addColorStop(0.55, "#160d0748");
  grad.addColorStop(1, "#160b0700");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 96, 96);
  const shadowMat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadowCanvas),
    transparent: true,
    depthWrite: false,
  });
  const shadowPlane = new T.PlaneGeometry(1.18, 0.94);

  const all = Array.from({ length: 31 }, (_, i) => {
    const group = new T.Group();
    scene.add(group);
    const shadow = new T.Mesh(shadowPlane, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.016;
    group.add(shadow);
    if (i) {
      const s = 0.90 + ((i * 7) % 9) * 0.018;
      group.scale.setScalar(s);
    }
    return group;
  });
  const [player, ...people] = all;

  // Realistic Blender Vespa scooter container + animated exhaust smoke puffs
  const bike = new T.Group();
  bike.visible = false;
  player.add(bike);
  let vespaWheels = [];
  let vespaHeadlightMat = null;
  let vespaPaintMat = null;
  const VESPA_COLORS = [0x168d7a, 0xc74434, 0x2c6e8f, 0xd89e2e, 0x285f52, 0x9b4658, 0x5c7548, 0x455a75];

  // Subtle Vespa exhaust smoke puff pool
  const puffGeo = new T.SphereGeometry(0.08, 8, 6);
  const puffs = Array.from({ length: lite ? 5 : 10 }, () => {
    const m = new T.Mesh(
      puffGeo,
      new T.MeshBasicMaterial({ color: 0xe6e2da, transparent: true, opacity: 0, depthWrite: false }),
    );
    m.visible = false;
    scene.add(m);
    return { mesh: m, age: 99, vx: 0, vy: 0, vz: 0 };
  });
  let puffCursor = 0;
  let puffTimer = 0;

  const loader = new GLTFLoader();
  const vespaReady = loader.loadAsync("_content/Game/vespa.glb").then(({ scene: vScene }) => {
    vScene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = !lite;
        o.receiveShadow = true;
        const mname = o.material?.name || "";
        if (mname.startsWith("VespaHeadlight")) vespaHeadlightMat = o.material;
        if (mname.startsWith("VespaPaint")) vespaPaintMat = o.material;
      }
      if (o.name.startsWith("WheelFront") || o.name.startsWith("WheelRear")) {
        vespaWheels.push(o);
      }
    });
    bike.add(vScene);
  });

  const wargaReady = loader.loadAsync("_content/Game/warga.glb").then(({ scene: model }) => {
    all.forEach((p, i) => {
      const body = clone(model);
      p.add(body);
      const joints = {};
      const parts = {};
      const mats = {};
      const clonedCache = new Map();
      const PART_KEYS = [
        "HairShort",
        "HairBun",
        "Accessory_Cap",
        "Accessory_Peci",
        "Accessory_Hijab",
        "Accessory_Bag",
        "Accessory_Apron",
        "Accessory_Glasses",
      ];
      body.traverse((o) => {
        if (o.isBone) joints[o.name] = { bone: o, rest: o.quaternion.clone() };
        for (const pk of PART_KEYS) {
          if (o.name === pk || o.name.startsWith(pk + "_") || o.name.startsWith(pk + ".")) {
            (parts[pk] ||= []).push(o);
            break;
          }
        }
        if (!o.isMesh) return;
        o.castShadow = !lite;
        o.receiveShadow = true;

        // Clone tintable materials per actor cleanly (deduplicated within actor)
        const cloneMat = (mat) => {
          const key = mat.name.split(".")[0];
          if (
            ["Skin", "Shirt", "Collar", "Denim", "HatCap", "HijabCloth", "BagPack", "ApronCloth"].includes(key)
          ) {
            if (!clonedCache.has(key)) {
              const cm = mat.clone();
              // Subsurface Scattering (SSS) wrap-diffuse & warm skin scatter tint!
              if (key === "Skin" && !lite) {
                cm.onBeforeCompile = (shader) => {
                  shader.fragmentShader = shader.fragmentShader.replace(
                    "#include <lights_fragment_end>",
                    `#include <lights_fragment_end>
                    vec3 sssTint = vec3(0.88, 0.30, 0.14);
                    float sssRim = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), 2.4);
                    reflectedLight.directDiffuse += diffuseColor.rgb * sssTint * (0.14 + 0.18 * sssRim);
                    `,
                  );
                };
              }
              clonedCache.set(key, cm);
              mats[key] = cm;
            }
            return clonedCache.get(key);
          }
          return mat;
        };
        if (Array.isArray(o.material)) o.material = o.material.map(cloneMat);
        else if (o.material) o.material = cloneMat(o.material);
      });
      p.userData = { body, joints, parts, mats, lastHero: -1 };
      applyProfile(p, i === 0 ? HERO_PROFILES[0] : residentProfile(i - 1));
    });
  });

  const ready = Promise.all([wargaReady, vespaReady]);

  function pose(p, phase, moving, riding = false) {
    const { body, joints } = p.userData;
    if (!body) return;
    const swing = moving ? Math.sin(phase) : 0;
    const idleBreath = Math.sin(phase * 0.25);

    // Position body smoothly on leather Vespa saddle when riding, or natural walking bounce
    body.position.y = riding
      ? 0.04
      : moving
        ? 0.028 * Math.abs(swing)
        : 0.004 * idleBreath;
    body.position.z = riding ? -0.17 : 0;
    body.rotation.x = riding ? 0.14 : moving ? 0.05 : 0;
    body.rotation.z = riding ? 0 : swing * 0.022;

    if (joints.Torso) {
      joints.Torso.bone.quaternion.copy(joints.Torso.rest);
      joints.Torso.bone.rotateY(riding ? 0 : -swing * 0.075);
    }
    if (joints.Head) {
      joints.Head.bone.quaternion.copy(joints.Head.rest);
      joints.Head.bone.rotateY(riding ? 0 : Math.sin(phase * 0.18) * 0.08);
      joints.Head.bone.rotateX(riding ? -0.08 : idleBreath * 0.025);
    }

    for (const [i, side] of [
      [-1, "L"],
      [1, "R"],
    ]) {
      const v = swing * i;
      const angles = {
        Leg: riding ? -1.32 : 0.48 * v,
        Shin: riding
          ? 1.24
          : 0.05 + (moving ? Math.max(0, Math.cos(phase) * i) * 0.72 : 0),
        Arm: riding ? -0.78 : -0.38 * v,
        Fore: riding ? -0.62 : -0.14 - Math.max(0, v) * 0.34,
      };
      for (const [name, angle] of Object.entries(angles)) {
        const j = joints[name + side];
        if (!j) continue;
        j.bone.quaternion.copy(j.rest);
        j.bone.rotateX(angle);
        if (riding && name === "Arm") j.bone.rotateZ(i * 0.12);
      }
    }
  }

  let prevT = 0;
  function update(s, t, moving, menu, yaw, day = 1) {
    const dt = Math.min(0.1, Math.max(0.001, t - prevT));
    prevT = t;

    bike.visible = !!s.bike;
    if (player.userData.parts && player.userData.lastHero !== s.hero) {
      player.userData.lastHero = s.hero;
      applyProfile(player, HERO_PROFILES[s.hero % HERO_PROFILES.length]);
      if (vespaPaintMat) vespaPaintMat.color.setHex(VESPA_COLORS[s.hero % VESPA_COLORS.length]);
    }
    if (vespaHeadlightMat) {
      vespaHeadlightMat.emissiveIntensity = 0.6 + Math.max(0, 0.65 - day) * 3.8;
    }
    if (s.bike && moving) {
      for (const w of vespaWheels) w.rotation.x += dt * 14.0;
      puffTimer += dt;
      if (puffTimer > 0.09) {
        puffTimer = 0;
        const pf = puffs[puffCursor++ % puffs.length];
        const py = player.rotation.y;
        pf.mesh.position.set(
          player.position.x - Math.sin(py) * 0.85 + Math.cos(py) * 0.16,
          player.position.y + 0.24,
          player.position.z - Math.cos(py) * 0.85 - Math.sin(py) * 0.16,
        );
        pf.mesh.scale.setScalar(0.55);
        pf.mesh.visible = true;
        pf.age = 0;
        pf.vx = -Math.sin(py) * 0.9 + (Math.random() - 0.5) * 0.2;
        pf.vy = 0.45 + Math.random() * 0.25;
        pf.vz = -Math.cos(py) * 0.9 + (Math.random() - 0.5) * 0.2;
      }
    }
    for (const pf of puffs) {
      if (!pf.mesh.visible) continue;
      pf.age += dt;
      if (pf.age > 0.75) {
        pf.mesh.visible = false;
      } else {
        pf.mesh.position.x += pf.vx * dt;
        pf.mesh.position.y += pf.vy * dt;
        pf.mesh.position.z += pf.vz * dt;
        pf.mesh.scale.setScalar(0.55 + pf.age * 2.1);
        pf.mesh.material.opacity = 0.42 * (1 - pf.age / 0.75);
      }
    }

    pose(player, t * 9, moving, s.bike);

    people.forEach((p, i) => {
      const r = s.residents?.[i];
      const x = r?.x ?? Math.sin(t * 0.32 + i) * 22;
      const z = r?.z ?? ((i % 3) - 1) * 24 + i * 0.06;
      const dx = x - p.position.x;
      const dz = z - p.position.z;
      if (Math.hypot(dx, dz) > 0.05) p.rotation.y = Math.atan2(dx, dz);
      p.position.set(x, 0, z);
      const distance = p.position.distanceTo(player.position);
      p.visible =
        distance < (lite ? 25 : 42) &&
        !(
          distance < 4.5 &&
          (x - player.position.x) * Math.sin(yaw) +
            (z - player.position.z) * Math.cos(yaw) >
            0 &&
          Math.abs(
            (x - player.position.x) * Math.cos(yaw) -
              (z - player.position.z) * Math.sin(yaw),
          ) < 0.84
        );
      if (p.visible)
        pose(p, t * 6 + i, !["istirahat", "bekerja"].includes(r?.activity));
    });
  }
  return { player, update, ready };
}
