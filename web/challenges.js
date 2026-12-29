export const route = [
  [82, 88],
  [126, 88],
  [126, 128],
  [82, 128],
  [82, 88],
];
export const plans = [
  "Buka kios daur ulang",
  "Kirim hasil panen ke dapur RT",
  "Bentuk tim bengkel",
  "Mulai budidaya lele",
  "Biayai pentas keliling",
];
export function fishing(modal, resume, step) {
  let frame,
    score = 0;
  const finish = () => {
    cancelAnimationFrame(frame);
    resume();
    step(-4, false, score);
  };
  modal(
    '<h2>Tarik senar</h2><p>Tekan Tarik saat pelampung masuk area hijau.</p><div class="pond"><i></i></div>',
    [
      ["Tarik · E", finish],
      ["Batal", resume],
    ],
  );
  const bob = document.querySelector(".pond i");
  const start = performance.now();
  function animate(now) {
    if (!bob.isConnected || document.getElementById("overlay").hidden) return;
    const offset = Math.sin((now - start) * 0.003 - 1.57);
    bob.style.left = 50 + offset * 47 + "%";
    score = Math.round(100 - 100 * Math.abs(offset));
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
}
export function startRace() {
  return { index: 1, elapsed: 0 };
}
export function raceTick(r, x, z, dt) {
  r.elapsed += dt;
  if (r.elapsed > 90) return -1;
  const [a, b] = route[r.index];
  if (Math.hypot(x - a, z - b) < 2.95) r.index++;
  return r.index === route.length ? Math.round(r.elapsed * 1000) : 0;
}
export function insideTrack(x, z) {
  return (
    x >= 77 &&
    x <= 131 &&
    z >= 83 &&
    z <= 133 &&
    (x <= 87 || x >= 121 || z <= 93 || z >= 123)
  );
}
