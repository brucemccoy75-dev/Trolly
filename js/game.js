// Trolly - minimal game shell.
// A fixed-timestep loop, input handling and a controllable sprite, so the
// Pages deployment and the dev setup can be verified end to end.
(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const fpsEl = document.getElementById('fps');

  const W = canvas.width;
  const H = canvas.height;
  const STEP = 1000 / 60;

  const state = {
    paused: false,
    score: 0,
    player: { x: W / 2, y: H / 2, r: 18, speed: 240 },
    coin: spawnCoin(),
  };

  const keys = new Set();
  let pointer = null;

  function spawnCoin() {
    return { x: 40 + Math.random() * (W - 80), y: 40 + Math.random() * (H - 80), r: 10 };
  }

  // Input
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { state.paused = !state.paused; e.preventDefault(); return; }
    keys.add(e.code);
    if (e.code.startsWith('Arrow')) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
  }
  canvas.addEventListener('pointerdown', (e) => { pointer = toCanvas(e); canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (pointer) pointer = toCanvas(e); });
  canvas.addEventListener('pointerup', () => { pointer = null; });
  canvas.addEventListener('pointercancel', () => { pointer = null; });

  // Update
  function update(dt) {
    if (state.paused) return;
    const p = state.player;
    let dx = 0, dy = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 1;

    if (pointer) {
      const vx = pointer.x - p.x, vy = pointer.y - p.y;
      const len = Math.hypot(vx, vy);
      if (len > 4) { dx = vx / len; dy = vy / len; }
    } else if (dx || dy) {
      const len = Math.hypot(dx, dy);
      dx /= len; dy /= len;
    }

    p.x = Math.min(W - p.r, Math.max(p.r, p.x + dx * p.speed * dt));
    p.y = Math.min(H - p.r, Math.max(p.r, p.y + dy * p.speed * dt));

    const c = state.coin;
    if (Math.hypot(c.x - p.x, c.y - p.y) < c.r + p.r) {
      state.score += 1;
      scoreEl.textContent = String(state.score);
      state.coin = spawnCoin();
    }
  }

  // Render
  function render() {
    ctx.clearRect(0, 0, W, H);

    // grid
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // coin
    const c = state.coin;
    ctx.fillStyle = '#ffb000';
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();

    // player
    const p = state.player;
    ctx.fillStyle = '#4cc9f0';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();

    if (state.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#e6edf3';
      ctx.font = 'bold 32px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', W / 2, H / 2);
    }
  }

  // Loop
  let last = performance.now();
  let acc = 0;
  let frames = 0, fpsTimer = 0;

  function frame(now) {
    const elapsed = Math.min(now - last, 250);
    last = now;
    acc += elapsed;
    while (acc >= STEP) { update(STEP / 1000); acc -= STEP; }
    render();

    frames += 1; fpsTimer += elapsed;
    if (fpsTimer >= 500) { fpsEl.textContent = String(Math.round(frames * 1000 / fpsTimer)); frames = 0; fpsTimer = 0; }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Exposed for debugging in the console / tests.
  window.Trolly = { state };
})();
