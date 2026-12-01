// Whispering Grove — a tiny 2D forest metroidvania (HTML5 Canvas, no dependencies)
const cv = document.getElementById('c'), g = cv.getContext('2d');
const VW = 320, VH = 180, T = 16, W = 80, H = 22;
cv.width = VW; cv.height = VH;
const msgEl = document.getElementById('msg'), hudEl = document.getElementById('hud');

let M, p, ens, cp, hasDJ, hasDash, maxhp, hp, state, frame = 0, winAt = 0;
const cam = { x: 0, y: 0 };

// ---------- World ----------
function build() {
  M = Array.from({ length: H }, () => Array(W).fill('.'));
  const F = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) M[j][i] = c; };
  F(0, 0, W, 1, '#'); F(0, 0, 1, H, '#'); F(W - 1, 0, 1, H, '#'); F(0, 17, W, 5, '#'); // frame + ground
  F(8, 14, 4, 1, '#'); F(12, 8, 4, 1, '#');       // zone 1: high ledge (needs double jump)
  M[7][13] = 'H'; M[16][20] = 'J'; M[16][27] = 'C';
  F(30, 12, 2, 5, '#');                            // zone 2: tall wall (needs double jump)
  F(36, 14, 3, 1, '#'); F(41, 11, 3, 1, '#'); F(45, 8, 4, 1, '#');
  M[7][47] = 'D'; M[16][50] = 'C';
  F(52, 17, 9, 4, '.'); F(52, 20, 9, 1, '^');      // zone 3: spike pit (needs dash)
  M[16][61] = 'C';
  F(65, 1, 2, 16, 'B');                            // thorn wall (dash breaks it)
  M[16][75] = 'W';
}
const S = (x, y) => y < 0 || x < 0 || x >= W || y >= H || M[y][x] === '#' || M[y][x] === 'B';
const box = o => {
  for (let ty = Math.floor(o.y / T); ty <= Math.floor((o.y + o.h - .001) / T); ty++)
    for (let tx = Math.floor(o.x / T); tx <= Math.floor((o.x + o.w - .001) / T); tx++) if (S(tx, ty)) return true;
  return false;
};
function moveX(o, dx) {
  o.x += dx;
  if (box(o)) o.x = dx > 0 ? Math.floor((o.x + o.w) / T) * T - o.w : (Math.floor(o.x / T) + 1) * T;
}
function moveY(o, dy) {
  o.y += dy;
  if (box(o)) {
    if (dy > 0) { o.y = Math.floor((o.y + o.h) / T) * T - o.h; o.ground = true; }
    else o.y = (Math.floor(o.y / T) + 1) * T;
    o.vy = 0;
  }
}
const ov = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// ---------- State ----------
function reset() {
  build();
  p = { x: 3 * T, y: 17 * T - 14, w: 10, h: 14, vx: 0, vy: 0, dir: 1, ground: false, coy: 0, air2: true,
        dash: 0, dcd: 0, atk: 0, inv: 0, swing: 0, knock: 0 };
  cp = { x: p.x, y: p.y, tx: -1 };
  ens = [[12, 16], [23, 16], [35, 16], [43, 16], [70, 16], [73, 16]]
    .map(([x, y]) => ({ x: x * T + 2, y: (y + 1) * T - 10, w: 12, h: 10, d: 1, hp: 2, sw: -1, fl: 0 }));
  hasDJ = hasDash = false; maxhp = hp = 3; state = 'play';
  hud(); say('← → حرکت · Space پرش · X شمشیر · Z دش');
}
function hud() {
  hudEl.innerHTML = `<span class="hp">${'♥'.repeat(hp)}<i>${'♥'.repeat(maxhp - hp)}</i></span>` +
    `<span>${hasDJ ? '🍃 پرش دوبل ' : ''}${hasDash ? '💨 دش' : ''}</span>`;
}
function say(t, ms = 3800) {
  msgEl.textContent = t; msgEl.classList.add('on');
  clearTimeout(say.t); say.t = setTimeout(() => msgEl.classList.remove('on'), ms);
}
const toCP = () => { p.x = cp.x; p.y = cp.y; p.vx = p.vy = 0; p.dash = 0; p.knock = 0; };
function die() { hp = maxhp; toCP(); p.inv = 60; hud(); say('از آخرین نقطهٔ نجات ادامه بده…'); }
function hurt(side) {
  if (p.inv > 0) return;
  hp--; p.inv = 70; p.vx = side * 2.5; p.vy = -3; p.knock = 10; p.dash = 0;
  if (hp <= 0) die(); else hud();
}

// ---------- Update ----------
function update() {
  frame++;
  if (state !== 'play') { if (pr.jump && frame > winAt + 90) reset(); return; }
  p.inv--; p.dcd--; p.atk--; p.knock--;
  p.coy = p.ground ? 6 : p.coy - 1;
  if (p.ground) p.air2 = true;
  if (p.knock <= 0) {
    const dx = (k.r ? 1 : 0) - (k.l ? 1 : 0);
    if (p.dash > 0) { p.dash--; p.vx = p.dir * 5; p.vy = 0; breakThorns(); }
    else {
      p.vx = dx * 1.6; if (dx) p.dir = dx;
      p.vy = Math.min(p.vy + .28, 6);
      if (pr.jump) {
        if (p.coy > 0) { p.vy = -5.6; p.coy = 0; }
        else if (hasDJ && p.air2) { p.vy = -5.6; p.air2 = false; }
      }
      if (pr.dash && hasDash && p.dcd <= 0) { p.dash = 12; p.dcd = 40; }
      if (pr.atk && p.atk <= 0) { p.atk = 12; p.swing++; }
    }
  } else p.vy = Math.min(p.vy + .28, 6);
  moveX(p, p.vx); p.ground = false; moveY(p, p.vy);

  // tiles
  const cx = Math.floor((p.x + p.w / 2) / T), cy = Math.floor((p.y + p.h / 2) / T), c = M[cy][cx];
  if (c === 'J') { hasDJ = true; M[cy][cx] = '.'; hud(); say('روحِ پرندگان: پرش دوبل! در هوا دوباره Space بزن'); }
  if (c === 'D') { hasDash = true; M[cy][cx] = '.'; hud(); say('روحِ باد: دش! با Z یا Shift از میان خارها بگذر'); }
  if (c === 'H') { maxhp++; hp = maxhp; M[cy][cx] = '.'; hud(); say('قلبِ درخت: یک جان بیشتر'); }
  if (c === 'C' && cp.tx !== cx) {
    cp = { x: cx * T + 3, y: (cy + 1) * T - p.h, tx: cx }; hp = maxhp; hud(); say('نقطهٔ نجات ذخیره شد');
  }
  if (c === 'W') { state = 'win'; winAt = frame; say('قلبِ جنگل دوباره می‌تپد. تو آن را نجات دادی! (Space برای شروع دوباره)', 60000); }
  if (M[Math.floor((p.y + p.h - 1) / T)][cx] === '^') {
    hp--; if (hp <= 0) die(); else { hud(); toCP(); p.inv = 60; say('خارها!'); }
  }

  // enemies
  const hb = { x: p.dir > 0 ? p.x + p.w : p.x - 16, y: p.y, w: 16, h: 14 };
  for (const e of ens) {
    e.x += e.d * .5;
    const fx = Math.floor((e.x + (e.d > 0 ? e.w : 0)) / T), my = Math.floor((e.y + e.h / 2) / T), fy = Math.floor((e.y + e.h + 1) / T);
    if (S(fx, my) || !S(fx, fy)) { e.x -= e.d * .5; e.d *= -1; }
    e.fl--;
    if (p.atk > 0 && ov(hb, e) && e.sw !== p.swing) { e.sw = p.swing; e.hp--; e.fl = 8; }
    if (ov(p, e)) hurt(p.x < e.x ? -1 : 1);
  }
  ens = ens.filter(e => e.hp > 0);

  cam.x += (Math.max(0, Math.min(W * T - VW, p.x + 5 - VW / 2)) - cam.x) * .15;
  cam.y += (Math.max(0, Math.min(H * T - VH, p.y - VH / 2)) - cam.y) * .15;
}
function breakThorns() {
  const x = Math.floor((p.dir > 0 ? p.x + p.w + 2 : p.x - 2) / T);
  for (const oy of [p.y + 1, p.y + p.h - 1]) {
    const y = Math.floor(oy / T);
    if (M[y] && M[y][x] === 'B') M[y][x] = '.';
  }
}

// ---------- Draw ----------
function layer(par, col, w, gap, cx) {
  g.fillStyle = col;
  for (let i = -1; i < VW / gap + 2; i++) {
    const x = i * gap - ((cx * par) % gap);
    g.fillRect(x, 0, w, VH); g.fillRect(x - 8, 0, w + 16, 18 + ((i * 7) % 9));
  }
}
function draw() {
  const cx = Math.round(cam.x), cy = Math.round(cam.y);
  g.fillStyle = '#0a1a1c'; g.fillRect(0, 0, VW, VH);
  g.fillStyle = '#10272a'; g.fillRect(0, VH * .45, VW, VH);
  layer(.25, '#0f2a26', 9, 46, cx); layer(.5, '#17402f', 13, 70, cx);
  g.fillStyle = '#e8d44d';
  for (let i = 0; i < 18; i++) if (Math.sin(frame / 20 + i) > 0)
    g.fillRect((i * 61) % VW + Math.sin(frame / 50 + i) * 12, (i * 37) % VH + Math.cos(frame / 43 + i * 2) * 10, 1, 1);

  for (let ty = Math.floor(cy / T); ty <= (cy + VH) / T; ty++) for (let tx = Math.floor(cx / T); tx <= (cx + VW) / T; tx++) {
    if (ty < 0 || ty >= H || tx < 0 || tx >= W) continue;
    const c = M[ty][tx], sx = tx * T - cx, sy = ty * T - cy, n = (tx * 31 + ty * 17) % 7, bob = Math.sin(frame / 15) * 2;
    if (c === '#') {
      g.fillStyle = '#2e2219'; g.fillRect(sx, sy, T, T);
      g.fillStyle = '#3c2d21'; g.fillRect(sx + n, sy + (n * 5) % 12, 4, 2);
      g.fillStyle = '#241a13'; g.fillRect(sx + (n * 3) % 10, sy + 9, 3, 3);
      if (!S(tx, ty - 1)) {
        g.fillStyle = '#4f9a4a'; g.fillRect(sx, sy, T, 4);
        g.fillStyle = '#7ccf6a'; g.fillRect(sx, sy, T, 1);
        if (n % 2) g.fillRect(sx + n, sy - 2, 2, 2);
      }
    } else if (c === 'B') {
      g.fillStyle = '#3b1f3a'; g.fillRect(sx, sy, T, T);
      g.fillStyle = '#6b2d5c'; g.fillRect(sx + 2, sy, 2, T); g.fillRect(sx + 9, sy, 2, T);
      g.fillStyle = '#d65db1'; g.fillRect(sx, sy + ((tx + ty) % 2 ? 3 : 9), 5, 2); g.fillRect(sx + 11, sy + ((tx + ty) % 2 ? 9 : 3), 5, 2);
    } else if (c === '^') {
      g.fillStyle = '#d8d2b8';
      for (let i = 0; i < 3; i++) { g.fillRect(sx + i * 5 + 1, sy + 10, 4, 6); g.fillRect(sx + i * 5 + 2, sy + 5, 2, 5); }
    } else if (c === 'J' || c === 'D') {
      const col = c === 'J' ? '#7ee0d0' : '#b48cff';
      g.globalAlpha = .25; g.fillStyle = col; g.fillRect(sx + 1, sy + 1 + bob, 14, 14); g.globalAlpha = 1;
      g.fillRect(sx + 5, sy + 5 + bob, 6, 6); g.fillStyle = '#fff'; g.fillRect(sx + 6, sy + 6 + bob, 2, 2);
    } else if (c === 'H') {
      g.fillStyle = '#e0506a'; g.fillRect(sx + 3, sy + 4 + bob, 4, 4); g.fillRect(sx + 9, sy + 4 + bob, 4, 4);
      g.fillRect(sx + 3, sy + 6 + bob, 10, 4); g.fillRect(sx + 5, sy + 10 + bob, 6, 2); g.fillRect(sx + 7, sy + 12 + bob, 2, 1);
    } else if (c === 'W') {
      g.globalAlpha = .3; g.fillStyle = '#e8d44d'; g.fillRect(sx - 4, sy - 4 + bob, 24, 24); g.globalAlpha = 1;
      g.fillStyle = '#4f9a4a'; g.fillRect(sx + 7, sy + 8, 2, 8);
      g.fillStyle = '#e8d44d'; g.fillRect(sx + 4, sy + 3 + bob, 8, 8); g.fillRect(sx + 2, sy + 5 + bob, 12, 4);
      g.fillStyle = '#fff'; g.fillRect(sx + 7, sy + 6 + bob, 2, 2);
    } else if (c === 'C') {
      g.fillStyle = '#d8d2b8'; g.fillRect(sx + 7, sy + 10, 3, 6);
      g.fillStyle = cp.tx === tx ? '#7ee0d0' : '#3a8f84'; g.fillRect(sx + 4, sy + 6, 9, 5);
      if (cp.tx === tx) { g.globalAlpha = .25; g.fillRect(sx, sy + 2, 17, 14); g.globalAlpha = 1; }
    }
  }

  for (const e of ens) {
    const ex = Math.round(e.x - cx), ey = Math.round(e.y - cy);
    g.fillStyle = e.fl > 0 ? '#fff' : '#c4523a'; g.fillRect(ex, ey, 12, 6);
    g.fillStyle = '#e8e2c8'; g.fillRect(ex + 2, ey + 1, 2, 2); g.fillRect(ex + 8, ey + 2, 2, 2);
    g.fillStyle = '#d8c9a0'; g.fillRect(ex + 3, ey + 6, 6, 4);
    g.fillStyle = '#111'; g.fillRect(ex + (e.d > 0 ? 6 : 3), ey + 7, 1, 1);
  }

  if (state === 'play' && !(p.inv > 0 && frame % 6 < 3)) {
    const px = Math.round(p.x - cx), py = Math.round(p.y - cy);
    if (p.dash > 0) { g.globalAlpha = .35; g.fillStyle = '#7ee0d0'; g.fillRect(px - p.dir * 8, py + 2, 10, 12); g.globalAlpha = 1; }
    g.fillStyle = '#2e6e5e'; g.fillRect(px + 1, py + 4, 8, 10);
    g.fillStyle = '#3f9a7e'; g.fillRect(px + 1, py, 8, 5);
    g.fillStyle = '#e8e2c8'; g.fillRect(px + (p.dir > 0 ? 5 : 2), py + 2, 3, 2);
    g.fillStyle = '#1c3a33'; g.fillRect(px + 2 + ((frame >> 3) & 1) * 3 * (p.vx ? 1 : 0), py + 12, 3, 2);
    if (p.atk > 0) {
      g.fillStyle = `rgba(232,226,200,${p.atk / 12})`;
      const sx = p.dir > 0 ? px + p.w : px - 16;
      g.fillRect(sx, py + 2, 16, 2); g.fillRect(sx + (p.dir > 0 ? 2 : 0), py + 6, 14, 2); g.fillRect(sx + (p.dir > 0 ? 6 : 0), py + 10, 10, 2);
    }
  }
}

// ---------- Input ----------
const k = {}, pr = {};
const keymap = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump',
  KeyX: 'atk', KeyJ: 'atk', KeyZ: 'dash', KeyK: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash' };
addEventListener('keydown', e => {
  if (e.code === 'KeyR' && state === 'win') reset();
  const n = keymap[e.code]; if (!n) return;
  e.preventDefault(); k[n] = true; if (!e.repeat) pr[n] = true;
});
addEventListener('keyup', e => { const n = keymap[e.code]; if (n) k[n] = false; });
document.querySelectorAll('#pad button').forEach(b => {
  const n = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); k[n] = true; pr[n] = true; });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, () => { k[n] = false; }));
});

// ---------- Loop ----------
let last = 0, acc = 0;
function loop(t) {
  acc += Math.min(t - last, 100); last = t;
  while (acc >= 16.67) { update(); for (const n in pr) delete pr[n]; acc -= 16.67; }
  draw(); requestAnimationFrame(loop);
}
reset(); requestAnimationFrame(loop);
