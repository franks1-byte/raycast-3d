import { castRay, createDefaultMap, moveWithCollision } from './engine.js';

const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
const mini = document.getElementById('minimap');
const mctx = mini.getContext('2d');
const statsEl = document.getElementById('stats');

const W = 480;
const H = 300;
canvas.width = W;
canvas.height = H;

const TEX_SIZE = 64;
const textures = buildProceduralTextures();

const map = createDefaultMap();
const player = { x: 1.5, y: 1.5, dirX: 1, dirY: 0, planeX: 0, planeY: 0.66 };
const sprites = [
  { x: 4.5, y: 2.5, color: '#38bdf8' },
  { x: 8.5, y: 5.5, color: '#f43f5e' },
  { x: 12.5, y: 7.5, color: '#a855f7' },
  { x: 6.5, y: 9.5, color: '#22c55e' },
];
const keys = new Set();
let showMini = true;
let fogDist = 11;

function buildProceduralTextures() {
  const mk = (fn) => {
    const buf = new Uint8ClampedArray(TEX_SIZE * TEX_SIZE * 4);
    for (let y = 0; y < TEX_SIZE; y++) {
      for (let x = 0; x < TEX_SIZE; x++) {
        const [r, g, b] = fn(x, y);
        const i = (y * TEX_SIZE + x) * 4;
        buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = 255;
      }
    }
    return buf;
  };
  return {
    1: mk((x, y) => { // Stone brick
      const mortar = y % 16 === 0 || (x + (Math.floor(y / 16) % 2) * 16) % 32 === 0;
      if (mortar) return [40, 44, 52];
      const n = ((x * 13 ^ y * 29) & 15) - 8;
      return [135 + n, 72 + n, 64 + n];
    }),
    2: mk((x, y) => { // Tech panel
      const border = x < 3 || y < 3 || x > 60 || y > 60;
      if (border) return [30, 41, 59];
      const glow = (x > 26 && x < 38 && y > 16 && y < 48);
      return glow ? [56, 189, 248] : [51, 65, 85];
    }),
    3: mk((x, y) => { // Hazard stripe
      const stripe = ((x + y) >> 4) & 1;
      return stripe ? [234, 179, 8] : [30, 30, 35];
    }),
    4: mk((x, y) => { // Wood planks
      const seam = x % 16 === 0;
      if (seam) return [55, 35, 20];
      const grain = ((Math.sin(y * 0.4 + (x % 16)) * 12) | 0);
      return [120 + grain, 82 + grain, 48 + grain];
    }),
  };
}

function rotatePlayer(angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const oldDirX = player.dirX;
  player.dirX = player.dirX * c - player.dirY * s;
  player.dirY = oldDirX * s + player.dirY * c;
  const oldPlaneX = player.planeX;
  player.planeX = player.planeX * c - player.planeY * s;
  player.planeY = oldPlaneX * s + player.planeY * c;
}

function update(dt) {
  const moveSpeed = 3.2 * dt;
  const rotSpeed = 2.2 * dt;
  if (keys.has('KeyW') || keys.has('ArrowUp')) {
    const p = moveWithCollision(map, player.x, player.y, player.dirX * moveSpeed, player.dirY * moveSpeed);
    player.x = p.x; player.y = p.y;
  }
  if (keys.has('KeyS') || keys.has('ArrowDown')) {
    const p = moveWithCollision(map, player.x, player.y, -player.dirX * moveSpeed, -player.dirY * moveSpeed);
    player.x = p.x; player.y = p.y;
  }
  if (keys.has('KeyQ')) {
    const p = moveWithCollision(map, player.x, player.y, -player.planeX * moveSpeed, -player.planeY * moveSpeed);
    player.x = p.x; player.y = p.y;
  }
  if (keys.has('KeyE')) {
    const p = moveWithCollision(map, player.x, player.y, player.planeX * moveSpeed, player.planeY * moveSpeed);
    player.x = p.x; player.y = p.y;
  }
  if (keys.has('KeyA') || keys.has('ArrowLeft')) rotatePlayer(-rotSpeed);
  if (keys.has('KeyD') || keys.has('ArrowRight')) rotatePlayer(rotSpeed);
}

const frameBuf = ctx.createImageData(W, H);
const zBuffer = new Float64Array(W);

function render3D() {
  const data = frameBuf.data;
  // Ceiling & Floor gradient
  for (let y = 0; y < H; y++) {
    const isCeil = y < H / 2;
    const t = isCeil ? 1 - y / (H / 2) : (y - H / 2) / (H / 2);
    const c = isCeil ? [18 + t * 20, 22 + t * 24, 34 + t * 32] : [26 + t * 28, 30 + t * 28, 36 + t * 28];
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
    }
  }

  for (let x = 0; x < W; x++) {
    const camX = (2 * x) / W - 1;
    const rayDirX = player.dirX + player.planeX * camX;
    const rayDirY = player.dirY + player.planeY * camX;
    const res = castRay(map, player.x, player.y, rayDirX, rayDirY);
    zBuffer[x] = res.perpWallDist;

    const lineH = Math.floor(H / res.perpWallDist);
    const drawStart = Math.max(0, Math.floor(-lineH / 2 + H / 2));
    const drawEnd = Math.min(H - 1, Math.floor(lineH / 2 + H / 2));

    const tex = textures[res.hit] || textures[1];
    let texX = Math.floor(res.wallX * TEX_SIZE);
    if (res.side === 0 && rayDirX > 0) texX = TEX_SIZE - texX - 1;
    if (res.side === 1 && rayDirY < 0) texX = TEX_SIZE - texX - 1;
    texX = Math.max(0, Math.min(TEX_SIZE - 1, texX));

    const step = TEX_SIZE / lineH;
    let texPos = (drawStart - H / 2 + lineH / 2) * step;
    const shade = (res.side === 1 ? 0.72 : 1.0) * Math.max(0.12, 1 - res.perpWallDist / fogDist);

    for (let y = drawStart; y <= drawEnd; y++) {
      const texY = Math.floor(texPos) & (TEX_SIZE - 1);
      texPos += step;
      const ti = (texY * TEX_SIZE + texX) * 4;
      const di = (y * W + x) * 4;
      data[di] = tex[ti] * shade;
      data[di + 1] = tex[ti + 1] * shade;
      data[di + 2] = tex[ti + 2] * shade;
    }
  }
  ctx.putImageData(frameBuf, 0, 0);

  // Depth-sorted sprites
  const sorted = sprites
    .map((s) => ({ ...s, dist: (player.x - s.x) ** 2 + (player.y - s.y) ** 2 }))
    .sort((a, b) => b.dist - a.dist);
  const invDet = 1.0 / (player.planeX * player.dirY - player.dirX * player.planeY);

  for (const sp of sorted) {
    const sx = sp.x - player.x;
    const sy = sp.y - player.y;
    const tx = invDet * (player.dirY * sx - player.dirX * sy);
    const ty = invDet * (-player.planeY * sx + player.planeX * sy);
    if (ty <= 0.1) continue;

    const screenX = Math.floor((W / 2) * (1 + tx / ty));
    const size = Math.abs(Math.floor(H / ty)) * 0.55;
    const startX = Math.floor(screenX - size / 2);
    const endX = Math.floor(screenX + size / 2);
    const topY = Math.floor(H / 2 - size / 4);

    ctx.fillStyle = sp.color;
    ctx.globalAlpha = Math.max(0.15, 1 - ty / fogDist);
    for (let stripe = Math.max(0, startX); stripe < Math.min(W, endX); stripe++) {
      if (ty < zBuffer[stripe]) {
        ctx.fillRect(stripe, topY, 1, size * 0.75);
      }
    }
    ctx.globalAlpha = 1;
  }
}

function renderMinimap() {
  if (!showMini) { mini.style.display = 'none'; return; }
  mini.style.display = 'block';
  const cell = 10;
  mini.width = map[0].length * cell;
  mini.height = map.length * cell;
  mctx.fillStyle = '#0f172a';
  mctx.fillRect(0, 0, mini.width, mini.height);

  const colors = { 1: '#b91c1c', 2: '#38bdf8', 3: '#eab308', 4: '#a16207' };
  for (let y = 0; y < map.length; y++) {
    for (let x = 0; x < map[0].length; x++) {
      if (map[y][x] > 0) {
        mctx.fillStyle = colors[map[y][x]] || '#64748b';
        mctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
      }
    }
  }
  for (const sp of sprites) {
    mctx.fillStyle = sp.color;
    mctx.fillRect(sp.x * cell - 2, sp.y * cell - 2, 4, 4);
  }
  mctx.fillStyle = '#22c55e';
  mctx.beginPath();
  mctx.arc(player.x * cell, player.y * cell, 3, 0, Math.PI * 2);
  mctx.fill();
  mctx.strokeStyle = '#22c55e';
  mctx.beginPath();
  mctx.moveTo(player.x * cell, player.y * cell);
  mctx.lineTo((player.x + player.dirX * 1.4) * cell, (player.y + player.dirY * 1.4) * cell);
  mctx.stroke();
}

// Click on minimap to toggle walls!
mini.addEventListener('click', (e) => {
  const rect = mini.getBoundingClientRect();
  const cell = 10;
  const mx = Math.floor(((e.clientX - rect.left) / rect.width) * map[0].length);
  const my = Math.floor(((e.clientY - rect.top) / rect.height) * map.length);
  if (my > 0 && my < map.length - 1 && mx > 0 && mx < map[0].length - 1) {
    if (Math.floor(player.x) !== mx || Math.floor(player.y) !== my) {
      map[my][mx] = (map[my][mx] + 1) % 5;
    }
  }
});

addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyM') showMini = !showMini;
});
addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('click', () => canvas.requestPointerLock?.());
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) rotatePlayer(e.movementX * 0.0028);
});
document.getElementById('fog').oninput = (e) => (fogDist = Number(e.target.value));

let last = performance.now(), fps = 60;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  fps = fps * 0.92 + (1 / Math.max(dt, 1e-4)) * 0.08;
  update(dt);
  const t0 = performance.now();
  render3D();
  const ms = performance.now() - t0;
  renderMinimap();
  statsEl.textContent = `${Math.round(fps)} FPS · ${ms.toFixed(1)} ms/frame · pos (${player.x.toFixed(1)}, ${player.y.toFixed(1)})`;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
