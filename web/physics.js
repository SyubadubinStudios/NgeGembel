import R from "@dimforge/rapier3d-compat";
export async function physics(blocks, places) {
  await R.init();
  const world = new R.World({ x: 0, y: 0, z: 0 });
  function wall(x, z, w, d) {
    world.createCollider(
      R.ColliderDesc.cuboid(w, 3, d).setTranslation(x, 0, z),
    );
  }
  for (const [x, z] of blocks) wall(x, z, 3.6, 3);
  places.forEach(({ x, z }, i) => {
    if (i !== 1) wall(x, z, 0.54, [0, 6, 11].includes(i) ? 1.15 : 0.5);
  });
  for (const side of [-1, 1]) {
    wall(side * 151, 0, 1, 151);
    wall(0, side * 151, 151, 1);
  }
  // River crossings at the north road and the western bypass.
  wall(-46, -36, 42, 4);
  wall(46, -36, 42, 4);
  wall(-112.5, -105, 11.5, 8);
  wall(-83, -105, 10, 8);
  for (const x of [101, 115, 129]) wall(x, -130, 5, 17);
  for (const x of [-15, -9, 9, 15]) wall(x, 114, 1.5, 3);
  for (const z of [93, 123]) wall(104, z, 17, 0.13);
  for (const x of [87, 121]) wall(x, 108, 0.13, 15);
  const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
  const shape = world.createCollider(R.ColliderDesc.capsule(0.45, 0.37), body);
  const driver = world.createCharacterController(0.025);
  driver.setSlideEnabled(true);
  world.step();
  return (x, z, dx, dz) => {
    body.setTranslation({ x, y: 1, z }, true);
    world.step();
    driver.computeColliderMovement(shape, { x: dx, y: 0, z: dz });
    const move = driver.computedMovement();
    return [x + move.x, z + move.z];
  };
}
