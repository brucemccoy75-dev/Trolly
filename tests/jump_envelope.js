// Measures the jump envelope headlessly (height and distance for tap, medium and full holds, running and from a stop).
// Run: node tests/jump_envelope.js  (needs a static server on :8765). The numbers feed the design limits in src/game/levels/format.js.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 960, height: 528 } });
  await page.goto('http://localhost:8765/', { waitUntil: 'load' });
  await page.waitForTimeout(600); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  const run = async (holdFrames, fromStop) => page.evaluate(async ([hold, fromStop]) => {
    const w = AB.game.world; w.spawns.forEach(s => s.done = true);
    // flat ground: make rows 0..8 empty over cols 4..60 and ground at 9
    for (let r = 0; r < 9; r++) for (let c = 4; c < 60; c++) w.grid[r][c] = '.';
    for (let c = 4; c < 60; c++) { w.grid[9][c] = '#'; w.grid[10][c] = 'G'; }
    w.player.x = 6 * 16; w.player.y = 8 * 16; w.player.vx = fromStop ? 0 : 1.5; w.player.vy = 0; w.player.onGround = true; w.camX = 0;
    const inp = AB.game.input; const x0 = w.player.x;
    let maxH = 0, frames = 0, landedX = null;
    inp.stop = false; inp.jump = true; inp._jumpPressed = true;
    for (let i = 0; i < 200; i++) {
      if (i >= hold) inp.jump = false;
      w.update(inp); frames++;
      maxH = Math.max(maxH, 8 * 16 - w.player.y);
      if (i > 2 && w.player.onGround) { landedX = w.player.x - x0; break; }
    }
    inp.jump = false;
    return { hold, fromStop, maxH: +maxH.toFixed(1), dist: landedX && +landedX.toFixed(1), frames };
  }, [holdFrames, fromStop]);
  for (const h of [2, 8, 20, 40]) console.log(JSON.stringify(await run(h, false)));
  console.log(JSON.stringify(await run(40, true)));
  await browser.close();
})();
