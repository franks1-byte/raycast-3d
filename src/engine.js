/** Pure 2D grid & DDA raycasting math (testable in Node without DOM). */

export function createDefaultMap() {
  // 0 = empty, 1 = stone brick, 2 = tech panel, 3 = hazard stripe, 4 = wood
  return [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,2,2,0,0,0,3,0,0,4,4,4,0,0,1],
    [1,0,2,0,0,0,0,3,0,0,4,0,0,0,0,1],
    [1,0,2,0,0,1,0,0,0,0,0,0,0,2,0,1],
    [1,0,0,0,0,1,0,0,0,0,0,0,0,2,0,1],
    [1,0,0,0,0,1,1,0,0,3,3,0,0,0,0,1],
    [1,0,4,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,4,4,0,0,0,2,0,0,0,1,1,0,0,1],
    [1,0,0,0,0,0,0,2,0,0,0,1,0,0,0,1],
    [1,0,0,3,3,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  ];
}

export function castRay(map, posX, posY, rayDirX, rayDirY) {
  let mapX = Math.floor(posX);
  let mapY = Math.floor(posY);

  const deltaDistX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
  const deltaDistY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);

  let stepX, sideDistX;
  if (rayDirX < 0) {
    stepX = -1;
    sideDistX = (posX - mapX) * deltaDistX;
  } else {
    stepX = 1;
    sideDistX = (mapX + 1.0 - posX) * deltaDistX;
  }

  let stepY, sideDistY;
  if (rayDirY < 0) {
    stepY = -1;
    sideDistY = (posY - mapY) * deltaDistY;
  } else {
    stepY = 1;
    sideDistY = (mapY + 1.0 - posY) * deltaDistY;
  }

  let hit = 0;
  let side = 0;
  let steps = 0;
  const rows = map.length;
  const cols = map[0].length;

  while (hit === 0 && steps++ < 128) {
    if (sideDistX < sideDistY) {
      sideDistX += deltaDistX;
      mapX += stepX;
      side = 0;
    } else {
      sideDistY += deltaDistY;
      mapY += stepY;
      side = 1;
    }
    if (mapY < 0 || mapY >= rows || mapX < 0 || mapX >= cols) {
      hit = 1;
      break;
    }
    if (map[mapY][mapX] > 0) hit = map[mapY][mapX];
  }

  const perpWallDist = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
  let wallX = side === 0 ? posY + perpWallDist * rayDirY : posX + perpWallDist * rayDirX;
  wallX -= Math.floor(wallX);

  return { hit, side, perpWallDist: Math.max(0.05, perpWallDist), wallX, mapX, mapY };
}

export function moveWithCollision(map, x, y, dx, dy, margin = 0.22) {
  let nx = x + dx;
  let ny = y + dy;
  const isBlocked = (px, py) => {
    const checks = [
      [px - margin, py - margin], [px + margin, py - margin],
      [px - margin, py + margin], [px + margin, py + margin],
    ];
    return checks.some(([cx, cy]) => {
      const mx = Math.floor(cx), my = Math.floor(cy);
      return my < 0 || my >= map.length || mx < 0 || mx >= map[0].length || map[my][mx] > 0;
    });
  };
  if (isBlocked(nx, y)) nx = x;
  if (isBlocked(nx, ny)) ny = y;
  return { x: nx, y: ny };
}
