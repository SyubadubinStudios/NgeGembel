import assert from "node:assert/strict";
import { physics } from "./physics.js";
import { insideTrack, startRace, raceTick, route } from "./challenges.js";

const move = await physics([[10, 10]], [{ x: -3, z: 5 }]);
const walk = (from, to) => {
  let [x, z] = from;
  for (let i = 0; i < 400; i++) {
    const d = Math.hypot(to[0] - x, to[1] - z);
    if (d < 1.5) return [x, z];
    const next = move(x, z, (to[0] - x) / d, (to[1] - z) / d);
    if (Math.hypot(next[0] - x, next[1] - z) < 0.001) return [x, z];
    [x, z] = next;
  }
  return [x, z];
};
assert(walk([0, 10], [12, 10])[0] < 6.1);
assert(walk([0, 0], [0, -110])[1] < -100);
assert(walk([20, 0], [20, -110])[1] > -32);
assert(walk([0, 0], [200, 0])[0] < 150);
assert(!insideTrack(100, 100));
let race = startRace(),
  ms = 0;
for (const [i, [x, z]] of route.entries()) {
  assert(insideTrack(x, z));
  ms = raceTick(race, x, z, 3);
  if (i < 4) assert.equal(ms, 0);
}
assert.equal(ms, 15000);
assert.equal(raceTick(startRace(), 82, 88, 91), -1);
console.log("Rapier boundaries, bridge, course and race timer passed");
