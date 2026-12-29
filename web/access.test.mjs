import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { physics } from "./physics.js";

// Reuse actual place coordinates and scenery layout for a two-metre navigation grid.
const data = readFileSync("src/Game/World.cs", "utf8")
  .split("Place[] Places = [")[1]
  .split("];")[0];
const places = [
  ...data.matchAll(/new\("([^"]+)",\s*(-?\d+),\s*(-?\d+)\)/g),
].map(([, label, x, z]) => ({ label, x: +x, z: +z }));
assert.equal(places.length, 18);
const buildings = [];
for (const x of [-15.6, -8.4, 8.4, 15.6])
  for (const z of [-15, -9, 9, 15]) buildings.push([x, z]);
for (let x = -120; x <= 120; x += 48)
  for (let z = -120; z <= 120; z += 48)
    if (Math.hypot(x, z) >= 50 && !(x > 60 && z > 60)) buildings.push([x, z]);
const move = await physics(buildings, places);
const queue = [[0, 13]];
const seen = new Set(["0/13"]);
const remaining = new Set(places);
for (const [x, z] of queue) {
  for (const p of remaining)
    if (Math.hypot(x - p.x, z - p.z) < 2.95) remaining.delete(p);
  if (!remaining.size) break;
  for (const [dx, dz] of [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ]) {
    const key = x + dx + "/" + (z + dz);
    if (seen.has(key)) continue;
    const [a, b] = move(x, z, dx, dz);
    if (Math.hypot(a - x - dx, b - z - dz) < 0.03) {
      queue.push([x + dx, z + dz]);
      seen.add(key);
    }
  }
}
assert.deepEqual([...remaining], []);
console.log("All 18 locations reachable from spawn with Rapier collisions");
