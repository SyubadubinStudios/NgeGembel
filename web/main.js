import { physics } from "./physics";
import { openSave } from "./save";
import {
  plans,
  fishing,
  startRace,
  raceTick,
  route,
  insideTrack,
} from "./challenges";
import { village } from "./scene";
import "@fontsource/lilita-one/latin-400.css";
import "@fontsource/nunito/latin-800.css";
const $ = (id) => document.getElementById(id);
window.startGame = async (api, places, story, endings, outcomes) => {
  let game,
    move,
    db,
    race,
    neighbor = -1,
    fpsTime = 0,
    frames = 0;
  try {
    game = village(places);
    [move, db] = await Promise.all([
      physics(game.blocks, places),
      openSave(),
      game.ready,
    ]);
  } catch (e) {
    $("panel").textContent =
      "Gagal memuat dunia. Periksa WebGL 2 dan penyimpanan lokal. Data lama tetap tersedia.";
    console.error(e);
    return;
  }
  const heroes = [
      "Ujang",
      "Siti",
      "Pak Darto",
      "Bu Yati",
      "Bang Jali",
      "Mpok Nani",
      "Mbah Karto",
      "Mak Ijah",
    ],
    skills = [
      "Jago mancing",
      "Harga hemat",
      "Ahli servis",
      "Jualan laris",
      "Vespa cepat",
      "Akrab dengan warga",
      "Hemat air",
      "Tahan lapar",
    ];
  const ambience = new Audio("_content/Game/gang.mp3"),
    music = new Audio("_content/Game/kampung.mp3");
  ambience.loop = true;
  ambience.volume = 0.22;
  music.loop = true;
  music.volume = 0.26;
  let audio,
    on = localStorage.sound !== "off",
    s = { time: 450, hero: 0, stage: 0 },
    started = false,
    paused = true,
    busy = false,
    keys = {},
    x = 0,
    z = 13,
    y = 0,
    vy = 0,
    yaw = 0,
    near = -1,
    t = 0,
    elapsed = 0,
    timeout,
    padX = 0,
    padZ = 0;
  function sound() {
    if (on) ambience.play().catch(() => {});
    else ambience.pause();
    if (on) music.play().catch(() => {});
    else music.pause();
  }
  function ding() {
    if (!on) return;
    audio ??= new AudioContext();
    const o = audio.createOscillator(),
      v = audio.createGain();
    o.frequency.value = 690;
    v.gain.value = 0.095;
    v.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.23);
    o.connect(v).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + 0.24);
  }
  function notice(msg) {
    clearTimeout(timeout);
    $("notice").textContent = msg;
    timeout = setTimeout(() => ($("notice").textContent = ""), 4200);
  }
  function save() {
    if (started) {
      db.write({ ...s, x, z }).catch(() =>
        notice("Gagal menyimpan. Periksa ruang perangkat."),
      );
      $("world").dataset.x = x;
      $("world").dataset.stage = s.stage;
    }
  }
  function clear() {
    keys = {};
    padX = padZ = 0;
  }
  function modal(html, actions, home = false) {
    paused = true;
    clear();
    save();
    $("hud").hidden = true;
    $("overlay").hidden = false;
    $("overlay").className = home ? "home" : "";
    $("panel").innerHTML = html;
    for (const [label, fn] of actions) {
      let b = document.createElement("button");
      b.innerHTML = label;
      b.onclick = fn;
      $("panel").append(b);
    }
  }
  function resume() {
    paused = false;
    $("overlay").hidden = true;
    $("hud").hidden = false;
    draw();
  }
  async function start(data) {
    sound();
    try {
      s = await api.invokeMethodAsync("Start", data);
    } catch {
      notice("Gagal memuat.");
      return menu();
    }
    race = null;
    started = true;
    x = s.x;
    z = s.z;
    y = yaw = vy = elapsed = 0;
    game.player.rotation.y = Math.PI;
    save();
    resume();
  }
  function choose() {
    modal("<small>KAMPUNG SENGGOL</small><h2>Pilih karakter</h2>", [
      ...heroes.map((h, i) => [
        h + "<span>" + skills[i] + "</span>",
        () => start({ hero: i }),
      ]),
      ["Kembali", menu],
    ]);
  }
  function credits() {
    modal(
      '<h2>Kredit</h2><div class="credits"><p>Dibuat oleh<br>Ariana Mischa Fadhila<br>dan<br>Raihanna Feyza Jasmine<br><br>Syubadubin Studios</p></div>',
      [["Kembali", menu]],
    );
  }
  function menu() {
    const actions = [];
    if (started) actions.push(["Lanjut main", resume]);
    else if (db.read())
      actions.push([
        "Lanjut main",
        () => {
          try {
            start(db.read());
          } catch {
            choose();
          }
        },
      ]);
    actions.push(
      [
        "Mulai baru",
        () =>
          db.read()
            ? modal(
                "<h2>Ganti progres?</h2><p>Memilih karakter baru akan mengganti simpanan lama.</p>",
                [
                  ["Pilih karakter", choose],
                  ["Batal", menu],
                ],
              )
            : choose(),
      ],
      [
        "Cara main",
        () =>
          modal(
            "<h2>Cara main</h2><p>Ikuti penanda kuning. 20 misi pertama masing-masing memberi Rp2.000 dan 5 reputasi.</p><p>WASD · jalan &nbsp; Shift · lari<br>Seret layar · putar kamera<br>Spasi · lompat &nbsp; E · aksi<br>V · Vespa setelah misi 7<br>Q · sapa warga &nbsp; M · peta &nbsp; I · tas &nbsp; Esc · jeda</p><p>Progres tersimpan otomatis di perangkat ini.</p>",
            [["Kembali", menu]],
          ),
      ],
      [
        "Suara<span>" + (on ? "Aktif" : "Mati") + "</span>",
        () => {
          on = !on;
          localStorage.sound = on ? "on" : "off";
          sound();
          menu();
        },
      ],
      [
        "Grafis<span>" + game.graphics.getQualityLabel() + "</span>",
        () => {
          game.graphics.cycleQuality();
          menu();
        },
      ],
      [
        "Motion blur<span>" + (game.graphics.getMotionBlur() ? "Aktif" : "Mati") + "</span>",
        () => {
          game.graphics.setMotionBlur(!game.graphics.getMotionBlur());
          menu();
        },
      ],
      ["Kredit", credits],
    );
    modal(
      started
        ? "<h2>Istirahat dulu</h2>"
        : "<small>SYUBADUBIN STUDIOS</small><h1>NGE<span>GEMBEL</span></h1><p>Hidup boleh susah, petualangan harus mewah!</p>",
      actions,
      true,
    );
  }
  function map(wide = Math.abs(x) > 33 || Math.abs(z) > 33) {
    const size = wide ? 155 : 33;
    const pins = places
      .map((p, i) => ({ ...p, i }))
      .filter((p) => (wide ? p.i >= 12 : p.i < 12));
    if (wide) pins.unshift({ x: 0, z: 0, i: -1, label: "Kampung Senggol" });
    const pin = (a, b, label, c) =>
      '<b class="' +
      c +
      '" style="left:' +
      ((a + size) * 100) / (size * 2) +
      "%;top:" +
      ((b + size) * 100) / (size * 2) +
      '%">' +
      label +
      "</b>";
    modal(
      '<h2>Kampung Senggol</h2><div class="map">' +
        pins
          .map(({ x: px, z: pz, i, label }) =>
            pin(px, pz, i + 1, i === s.goal?.place ? "target" : ""),
          )
          .join("") +
        (Math.max(Math.abs(x), Math.abs(z)) <= size
          ? pin(x, z, "●", "me")
          : "") +
        '</div><div class="list">' +
        pins
          .map(
            ({ x: px, z: pz, i, label }) =>
              "<div>" + (i + 1) + " · " + label + "</div>",
          )
          .join("") +
        "</div>",
      [
        [wide ? "Detail pusat" : "Seluruh kawasan", () => map(!wide)],
        ["Kembali", resume],
      ],
    );
  }
  function draw() {
    $("stats").innerHTML =
      "<strong>" +
      heroes[s.hero] +
      " · Rp" +
      s.cash.toLocaleString("id-ID") +
      "</strong>" +
      ["Kenyang", "Minum", "Energi"]
        .map(
          (a, i) =>
            "<label>" +
            a +
            '<meter max="100" value="' +
            [s.food, s.water, s.energy][i] +
            '"></meter></label>',
        )
        .join("");
    $("clock").textContent =
      "Hari " +
      (1 + Math.floor(s.time / 1440)) +
      " · " +
      [Math.floor(s.time / 60) % 24, s.time % 60]
        .map((v) => String(v).padStart(2, "0"))
        .join(":") +
      (s.rain ? " · Hujan" : "");
  }
  let pending = Promise.resolve();
  function step(action = -1, sprint = false, value = 0) {
    if (busy && action === -1) return pending;
    const px = x,
      pz = z;
    pending = pending
      .then(() => dispatch(action, sprint, value, px, pz))
      .catch(() => {
        notice("Koneksi permainan terputus. Muat ulang untuk melanjutkan.");
      });
    return pending;
  }
  async function dispatch(action, sprint, value, px, pz) {
    busy = true;
    try {
      const n = Math.floor(elapsed);
      elapsed -= n;
      let r = await api.invokeMethodAsync(
        "Step",
        px,
        pz,
        n,
        sprint,
        action,
        value,
      );
      s = r.state;
      save();
      draw();
      if (action === -6 && s.title) {
        modal(
          "<small>AKHIR CERITA</small><h2>" +
            s.title +
            "</h2><p>" +
            r.message +
            "</p>",
          [
            ["Jelajah bebas", resume],
            ["Kredit", credits],
          ],
        );
      }
      if (r.message) {
        notice(r.message);
        ding();
      }
    } finally {
      busy = false;
    }
  }
  function interact() {
    if (near < 0 || race) return;
    if (near === s.goal?.place && s.stage >= 20) {
      const vote = (v) => {
        resume();
        step(-6, false, v);
      };
      const actions =
        s.stage === 25
          ? endings.flatMap((name, i) =>
              i === 5 || s.routeVotes[i] ? [[name, () => vote(i)]] : [],
            )
          : [
              [plans[s.stage - 20] + " · Rp4.000", () => vote(0)],
              ["Sumbang ke koperasi · +10 reputasi", () => vote(1)],
            ];
      modal(
        "<h2>" +
          places[near].label +
          "</h2><p>" +
          (s.stage === 25
            ? "Pilih hasil musyawarah."
            : "Proyek lokal membuka pilihan akhir. Koperasi selalu tersedia.") +
          "</p>",
        [...actions, ["Kembali", resume]],
      );
    } else if ([3, 15].includes(near) && near !== s.goal?.place)
      fishing(modal, resume, step);
    else if (near === 17 && s.stage >= 7)
      modal(
        "<h2>Grand Prix RT 03</h2><p>Lewati empat penanda dalam 90 detik. Tetap di aspal. V untuk mundur dari lomba.</p>",
        [
          [
            "Mulai",
            async () => {
              if (!s.bike) await step(-2);
              race = startRace();
              yaw = -Math.PI / 2;
              resume();
            },
          ],
          ["Kembali", resume],
        ],
      );
    else step(near);
  }
  function key(k) {
    if (paused) {
      if (k === "e" && document.querySelector(".pond"))
        $("panel").querySelector("button").click();
      if (started && ["Escape", "i", "m"].includes(k)) resume();
      return;
    }
    if (k === "Escape") menu();
    if (k === "m") map();
    if (k === "i")
      modal(
        "<h2>Tas " +
          heroes[s.hero] +
          "</h2><p>Titipan · " +
          s.cargo +
          "<br>Barang bekas · " +
          s.scrap +
          "<br>Ikan ditandai · " +
          s.fish +
          "<br>Reputasi · " +
          s.respect +
          "<br>Misi selesai · " +
          s.stage +
          "/" +
          story.length +
          "<br>Rekor balap · " +
          (s.bestMs ? s.bestMs / 1000 + " s" : "—") +
          "<br>Warga dikenal · " +
          s.visits.filter(Boolean).length +
          "/30<br>" +
          (s.title ?? "") +
          "</p>",
        [["Kembali", resume]],
      );
    if (k === "q" && neighbor >= 0) step(-3, false, neighbor);
    if (k === "v") {
      if (race) {
        race = null;
        notice("Keluar sirkuit");
      } else step(-2);
    }
    if (k === " " && y === 0 && !s.bike) vy = 6;
    if (k === "e") interact();
  }
  const norm = (k) => (k.length === 1 ? k.toLowerCase() : k);
  addEventListener("keydown", (e) => {
    if (!e.repeat) {
      keys[norm(e.key)] = true;
      key(norm(e.key));
    }
  });
  addEventListener("keyup", (e) => (keys[norm(e.key)] = false));
  addEventListener("blur", () => {
    clear();
    if (!paused) menu();
  });
  document
    .querySelectorAll("[data-key]")
    .forEach((b) => (b.onclick = () => key(b.dataset.key)));
  $("talk").onclick = () => key("q");
  $("action").onclick = () => key("e");
  for (let el of [$("world"), $("pad")]) {
    let last;
    el.onpointerdown = (e) => {
      el.setPointerCapture(e.pointerId);
      last = e.clientX;
    };
    el.onpointermove = (e) => {
      if (!el.hasPointerCapture(e.pointerId) || paused) return;
      if (el.id === "world") {
        yaw -= (e.clientX - last) * 0.009;
        last = e.clientX;
      } else {
        let r = el.getBoundingClientRect();
        padX = (e.clientX - r.left - 50) / 44;
        padZ = (e.clientY - r.top - 50) / 44;
      }
    };
    el.onlostpointercapture = () => (padX = padZ = 0);
  }
  let prev = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    let moving = false;
    if (!paused) {
      let a = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + padX,
        b = (keys.s ? 1 : 0) - (keys.w ? 1 : 0) + padZ;
      let length = Math.hypot(a, b);
      moving = length > 0.12;
      let sprint = !!(
        moving &&
        !s.bike &&
        (keys.Shift || (length > 1.05 && padX !== 0)) &&
        s.energy > 4
      );
      if (moving) {
        let dx = (a * Math.cos(yaw) + b * Math.sin(yaw)) / length,
          dz = (b * Math.cos(yaw) - a * Math.sin(yaw)) / length;
        let speed =
          dt *
          (s.bike ? (s.hero === 4 ? 15 : 12) : sprint ? 7 : s.energy ? 4 : 2) *
          (s.rain ? 0.88 : 1);
        const [nx, nz] = move(x, z, dx * speed, dz * speed);
        if (!race || insideTrack(nx, nz)) {
          x = nx;
          z = nz;
        }
        game.player.rotation.y = Math.atan2(dx, dz);
      }
      vy -= 16 * dt;
      y = Math.max(0, y + vy * dt);
      if (!y) vy = 0;
      elapsed += dt * 2;
      if (elapsed >= 1) step(-1, sprint);
      let dist = (p) => Math.hypot(p.x - x, p.z - z);
      near = places.findIndex(
        (p, i) => dist(p) <= 3 && (i !== 1 || s.stage < 2),
      );
      neighbor = race ? -1 : s.residents.findIndex((r) => dist(r) < 3.4);
      $("talk").hidden = neighbor < 0;
      if (neighbor >= 0)
        $("talk").textContent = "Q · " + s.residents[neighbor].name;
      if (race) {
        near = -1;
        const result = raceTick(race, x, z, dt);
        if (result) {
          race = null;
          if (result > 0) step(-5, false, result);
          else notice("Waktu habis");
        }
      }
      let p = race
        ? { x: route[race.index][0], z: route[race.index][1] }
        : places[s.goal?.place];
      let direction = p ? (Math.atan2(p.x - x, z - p.z) + yaw).toFixed(2) : 0;
      let goal = p
        ? '<b style="transform:rotate(' +
          direction +
          'rad)">↑</b>' +
          (race
            ? "Gerbang " +
              race.index +
              "/4 · " +
              (90 - race.elapsed).toFixed(1) +
              " dtk"
            : s.goal.title) +
          " · " +
          Math.ceil(dist(p)) +
          " m"
        : (s.title ?? "Pahlawan RT 03");
      if ($("goal").dataset.value !== goal) {
        $("goal").innerHTML = goal;
        $("goal").dataset.value = goal;
      }
      $("action").hidden = near < 0;
      if (near >= 0)
        $("action").textContent =
          "E · " +
          (near === s.goal?.place
            ? s.goal.title
            : [
                "Makan Rp" + s.price,
                "Sapa",
                "Tidur 6 jam",
                "Mancing",
                "Jual barang",
                "Servis",
                "Jual cilok",
                "Mengamen",
                "Cek paket",
                "Minum",
                "Berkebun",
                "Cari barang",
                "Bersihkan kali",
                "Panen",
                "Bantu angkot",
                "Mancing",
                "Kemah",
                "Balapan",
              ][near]);
    }
    if (!paused || !started) {
      t += dt;
      game.render(
        s,
        x,
        z,
        y,
        yaw,
        t,
        moving,
        !started,
        race && route[race.index],
      );
      frames++;
      if (now - fpsTime >= 1200) {
        $("fps").textContent =
          Math.round((frames * 1000) / (now - fpsTime)) + " FPS";
        if (frames > 1 && fpsTime > 0)
          game.adapt((frames * 1000) / (now - fpsTime));
        fpsTime = now;
        frames = 0;
      }
    }
    requestAnimationFrame(frame);
  }
  menu();
  requestAnimationFrame(frame);
};
