// Headless smoke test: loads the game, plays through key mechanics, fails on any page error.
// Run: node tests/smoke.js  (needs a static server on :8765, e.g. `python3 -m http.server 8765`)
const { chromium } = require('playwright');
const URL = process.env.AB_URL || 'http://localhost:8765/';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 960, height: 528 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  // title -> 1-1 (the level select screen is parked; the scene still exists and is tested by setScene below)
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  const selectShown = await page.evaluate(() => AB.game.scene !== 'select');

  const res = await page.evaluate(async (selectShown) => {
    const raf = () => new Promise(r => requestAnimationFrame(r));
    const down = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code }));
    const up = (code) => window.dispatchEvent(new KeyboardEvent('keyup', { code }));
    const out = {};
    let w = AB.game.world;
    out.titleStarts11 = selectShown && AB.game.scene === 'play' && w.level.name === '1-1';
    for (let i = 0; i < 30; i++) await raf();
    out.runs = w.player.x > 40 && w.player.vx > 0;
    down('ShiftLeft'); for (let i = 0; i < 30; i++) await raf();
    out.stopHalts = w.player.vx === 0;
    out.stopTimerDrains = w.stopTimer < 10;
    down('Space'); for (let i = 0; i < 10; i++) await raf(); up('Space');
    out.jumpsWhileStopped = w.player.vy < 0 || !w.player.onGround;
    up('ShiftLeft'); for (let i = 0; i < 60; i++) await raf();

    // stomp
    w.player.x = 40 * 16; w.camX = w.player.x - 80; w.player.vx = 0;
    w.enemies.push({ type: 'blob', x: w.player.x - 1, y: 128, w: 14, h: 16, vx: 0, vy: 0, onGround: true, alive: true, flat: 0, knocked: false, timer: 0, dir: -1 });
    w.player.y = 60; w.player.vy = 0; w.player.onGround = false;
    down('ShiftLeft');
    for (let i = 0; i < 90; i++) { await raf(); if (w.enemies.some(e => e.flat) || w.player.dead) break; }
    up('ShiftLeft');
    out.stomp = w.enemies.some(e => e.flat) && !w.player.dead;

    // grow from the first M block (col 32, row 6)
    AB.game.world.reset(); w = AB.game.world;
    w.spawns.forEach(s => s.done = true);
    w.player.x = 32 * 16 + 2; w.camX = w.player.x - 80;
    down('ShiftLeft'); await raf(); await raf(); down('Space');
    for (let i = 0; i < 60; i++) { await raf(); if (i === 12) up('Space'); }
    up('ShiftLeft');
    for (let i = 0; i < 300; i++) { await raf(); if (w.player.big) break; }
    out.grow = w.player.big;

    // fireball kills the walker at col 90 (the turret there now sits up on the bricks, out of fireball reach)
    AB.game.world.reset(); w = AB.game.world;
    w.grow(); w.freeze = 0; w.player.fire = true; w.player.x = 82 * 16; w.camX = w.player.x - 80;
    for (let i = 0; i < 300; i++) { await raf(); if (w.enemies.some(e => e.knocked)) break; }
    out.fireKill = w.enemies.some(e => e.knocked);

    // pit death
    AB.game.world.reset(); w = AB.game.world;
    w.player.x = 66 * 16; w.camX = w.player.x - 80; // first pit is at cols 70-71
    for (let i = 0; i < 400; i++) { await raf(); if (w.player.dead) break; }
    out.pitDeath = w.player.dead && w.player.deadReason === 'pit';

    // castle clear
    AB.game.world.reset(); w = AB.game.world;
    w.player.x = w.castleX - 100; w.camX = w.player.x - 80;
    for (let i = 0; i < 400; i++) { await raf(); if (AB.game.scene === 'clear') break; }
    out.clear = AB.game.scene === 'clear';

    // ---- 1-2: the castle ----
    AB.startLevel(1); w = AB.game.world;
    out.castleLoads = w.theme === 'castle' && w.platforms.length >= 4;
    // the elevator in the first lava pool carries Chase up and down
    const lift = w.platforms[0];
    const y0 = lift.y;
    w.spawns.forEach(s => s.done = true);
    w.player.x = lift.x + 16; w.player.y = lift.y - 16; w.player.vy = 0; w.camX = w.player.x - 80;
    down('ShiftLeft');
    let carried = true, moved = false;
    for (let i = 0; i < 150; i++) { await raf(); if (i > 5 && (!w.player.onGround || Math.abs(w.player.y + 16 - lift.y) > 1)) carried = false; if (lift.y !== y0) moved = true; }
    out.elevatorMoves = moved;
    out.ridesElevator = carried && !w.player.dead;
    // jump off the elevator
    down('Space'); await raf(); await raf(); up('Space');
    out.jumpsOffElevator = w.player.vy < 0;
    up('ShiftLeft');
    // the horizontal mover carries him sideways while he stands still on it
    const slide = w.platforms.find(p => p.axis === 'x');
    w.player.x = slide.x + 16; w.player.y = slide.y - 16; w.player.vy = 0; w.player.vx = 0; w.camX = w.player.x - 80;
    down('ShiftLeft'); await raf(); await raf();
    const sx = w.player.x - slide.x, slideStart = slide.x;
    for (let i = 0; i < 90; i++) await raf();
    out.moverCarries = Math.abs((w.player.x - slide.x) - sx) < 1 && w.player.onGround && slide.x !== slideStart;
    up('ShiftLeft');
    // lava kills
    w.reset(); w.spawns.forEach(s => s.done = true);
    w.player.x = 24 * 16; w.camX = w.player.x - 80;
    for (let i = 0; i < 300; i++) { await raf(); if (w.player.dead) break; }
    out.lavaDeath = w.player.dead && w.player.deadReason === 'pit';
    // the gate ends the level, and continuing starts 1-3
    w.reset(); w.spawns.forEach(s => s.done = true);
    w.player.x = w.castleX - 100; w.camX = w.player.x - 80;
    for (let i = 0; i < 400; i++) { await raf(); if (AB.game.scene === 'clear') break; }
    out.gateClears = AB.game.scene === 'clear';
    AB.game.sceneTimer = 100; down('Space'); await raf(); up('Space'); await raf();
    out.advancesTo13 = AB.game.scene === 'play' && AB.game.world.level.name === '1-3';

    // ---- 1-3: treetops ----
    w = AB.game.world; w.spawns.forEach(s => s.done = true);
    out.treetopsHasMovers = w.platforms.length >= 2 && w.theme === 'overworld';
    w.player.x = w.castleX - 100; w.camX = w.player.x - 80;
    for (let i = 0; i < 400; i++) { await raf(); if (AB.game.scene === 'clear') break; }
    out.treetopsClears = AB.game.scene === 'clear';
    AB.game.sceneTimer = 100; down('Space'); await raf(); up('Space'); await raf();
    out.advancesTo14 = AB.game.scene === 'play' && AB.game.world.level.name === '1-4';

    // ---- 1-4: the dragon's keep ----
    w = AB.game.world; w.spawns.forEach(s => s.done = true);
    out.keepLoads = w.theme === 'castle' && w.dragons.length === 3 && w.platforms.filter(p => p.kind === 'lift').length === 6 && w.stopTimer === 14;
    // stray flames show up on the approach within their 5 s interval
    {
      let seen = false; w.enemies.length = 0; w.player.x = 6 * 16; w.camX = w.player.x - 80; down('ShiftLeft');
      for (let i = 0; i < 320 && !w.player.dead; i++) { await raf(); if (w.shots.some(s => s.kind === 'ghost')) { seen = true; break; } }
      up('ShiftLeft'); out.ghostFireFlies = seen;
    }
    // a lift waits for a STOP: running on without one keeps the bottom tunnel
    {
      w.reset(); w.spawns.forEach(s => s.done = true);
      const lift = w.platforms.filter(p => p.kind === 'lift')[0], p = w.player;
      p.x = lift.ox - 40; p.y = lift.oy - p.h; p.vy = 0; w.camX = p.x - 80;
      let rose = false;
      for (let i = 0; i < 120; i++) { await raf(); w.shots.length = 0; if (lift.y < lift.oy) rose = true; }
      // running straight across: the lift waits, Chase keeps the bottom tunnel (small or grown)
      out.liftRunAcross = !rose && p.x > lift.ox + 48 && p.y + p.h === lift.oy && !p.dead;
      w.reset(); w.spawns.forEach(s => s.done = true); w.grow(); w.freeze = 0;
      const lift2 = w.platforms.filter(p => p.kind === 'lift')[0], p2 = w.player;
      p2.x = lift2.ox - 40; p2.y = lift2.oy - p2.h; p2.vy = 0; w.camX = p2.x - 80;
      for (let i = 0; i < 120; i++) { await raf(); w.shots.length = 0; }
      out.liftRunAcrossBig = lift2.y === lift2.oy && p2.x > lift2.ox + 48 && p2.y + p2.h === lift2.oy && !p2.dead;
      // riding costs no stop time while the car moves
      w.reset(); w.spawns.forEach(s => s.done = true);
      const lift3 = w.platforms.filter(p => p.kind === 'lift')[0], p3 = w.player;
      p3.x = lift3.ox + 16; p3.y = lift3.oy - p3.h; p3.vy = 0; w.camX = p3.x - 80;
      down('ShiftLeft'); const t0 = w.stopTimer;
      for (let i = 0; i < 40; i++) { await raf(); w.shots.length = 0; }
      up('ShiftLeft');
      out.liftRideIsFree = lift3.state === 'up' && t0 - w.stopTimer < 0.1;
    }
    // a lift ridden with STOP held climbs to the top tunnel, pausing at each floor
    {
      w.reset(); w.spawns.forEach(s => s.done = true);
      const lift = w.platforms.filter(p => p.kind === 'lift')[0], p = w.player;
      p.x = lift.ox + 16; p.y = lift.oy - p.h; p.vy = 0; w.camX = p.x - 80; w.shots.length = 0;
      down('ShiftLeft');
      let top = false, took = 0;
      for (let i = 0; i < 400; i++) { await raf(); w.shots.length = 0; took = i; if (p.platform === lift && lift.stop === 2 && lift.state === 'dwell') { top = true; break; } }
      up('ShiftLeft');
      // with STOP held the car does not wait out the middle pause: two 48 px climbs at 1 px/frame plus a few frames
      out.liftRidesToTop = top && Math.abs(p.y + p.h - 48) <= 1 && took < 120;
      // let go: Chase walks off into the top tunnel, and the lift goes home once he is gone
      for (let i = 0; i < 70; i++) { await raf(); w.shots.length = 0; }
      const walkedOff = p.platform === null && p.onGround && p.y + p.h === 48 && p.x > lift.ox + 48;
      for (let i = 0; i < 100; i++) { await raf(); w.shots.length = 0; }
      out.liftReturns = walkedOff && lift.state === 'idle' && lift.y === lift.oy;
    }
    // the dragon breathes fire down its tunnel, and fire hits Chase in that tunnel
    {
      w.reset(); w.spawns.forEach(s => s.done = true);
      const d = w.dragons[0], p = w.player; p.big = false; p.h = 16;
      p.x = d.roomStartX + 64; p.y = d.y - p.h; p.vy = 0; w.camX = p.x - 80; w.shots.length = 0;
      let fired = false; down('ShiftLeft');
      for (let i = 0; i < 400; i++) { await raf(); if (w.shots.some(s => s.kind === 'dfire')) { fired = true; break; } }
      out.dragonFires = fired && d.y === (3 + 3 * d.tunnel) * 16;
      for (let i = 0; i < 900 && !p.dead; i++) await raf();
      up('ShiftLeft');
      out.dragonFireHurts = p.dead;
    }
    // dragon 3 hunts: a quarter of the way in, with Chase in the top tunnel, it moves there and breathes at once
    {
      w.reset(); w.spawns.forEach(s => s.done = true);
      const d = w.dragons[2], p = w.player;
      p.x = d.switchX - 40; p.y = 48 - p.h; p.vy = 0; w.camX = p.x - 80; w.shots.length = 0;
      for (let i = 0; i < 60; i++) { await raf(); if (d.switched) break; }
      out.dragonHunts = d.switched && d.tunnel === 0 && d.y === 48 && d.switchX < d.midX && w.shots.some(s => s.kind === 'dfire' && s.y === 48 - 14);
      // a passed dragon stops breathing
      w.shots.length = 0; p.x = d.x + 40; p.y = 96 - p.h; w.camX = p.x - 80;
      for (let i = 0; i < 200; i++) { await raf(); }
      out.passedDragonQuiet = d.passed && !w.shots.some(s => s.kind === 'dfire');
    }
    // passing a dragon scores, the gate past the last one ends the level, and that ends world 1
    {
      w.reset(); w.spawns.forEach(s => s.done = true);
      const p = w.player, before = AB.game.score, d3 = w.dragons[2]; d3.switched = true; // it stays where it is
      p.x = d3.x - 60; p.y = (3 + 3 * ((d3.tunnel + 1) % 3)) * 16 - p.h; p.vy = 0; w.camX = p.x - 80; // a different tunnel
      for (let i = 0; i < 120; i++) { await raf(); w.shots.length = 0; }
      out.passScores = w.dragons[2].passed && AB.game.score - before >= 1000;
      for (let i = 0; i < 500; i++) { await raf(); w.shots.length = 0; if (AB.game.scene === 'clear') break; }
      out.keepClears = AB.game.scene === 'clear';
      AB.game.sceneTimer = 100; down('Space'); await raf(); up('Space'); await raf();
      out.worldCompleteScreen = AB.game.scene === 'gameover' && AB.game.endTitle === 'WORLD 1 COMPLETE!' && !AB.game.canContinue;
      if (!document.getElementById('name-entry').hidden) { document.getElementById('name-entry').requestSubmit(); await raf(); }
      AB.game.sceneTimer = 100; down('Space'); await raf(); up('Space'); await raf();
      out.endsAtTitle = AB.game.scene === 'title';
    }

    // ---- stationary shooters are harmless to touch: walking into the 1-2 lobber costs nothing ----
    AB.startLevel(1);
    {
      const w = AB.game.world, p = w.player, sp = w.spawns.find((e) => e.type === 'lobber');
      p.x = sp.col * 16 - 48; p.y = sp.row * 16; p.vy = 0; w.camX = p.x - 40; w.spawnEnemies();
      const lob = w.enemies.find((e) => e.type === 'lobber'); p.x = lob.x - 20; p.y = lob.y;
      w.shots.length = 0; const lives = AB.game.lives, big = p.big;
      for (let i = 0; i < 40; i++) { w.shots.length = 0; await raf(); }
      out.shooterSafeToTouch = AB.game.lives === lives && p.big === big && !p.dead && lob.alive;
    }
    // ---- 1-2 has power-up blocks ----
    out.castleHasPowerups = AB.game.world.grid.reduce((n, row) => n + row.filter((t) => t === 'M').length, 0) >= 3;

    // ---- high scores: a qualifying run opens the name entry; the name lands in the table; the table persists ----
    localStorage.removeItem('ab.scores');
    AB.game.scores = AB.loadScores();
    AB.startLevel(1); AB.game.score = 4200; AB.game.lives = 0; AB.game.world.kill('enemy');
    for (let i = 0; i < 200; i++) { await raf(); if (AB.game.scene === 'gameover') break; }
    const form = document.getElementById('name-entry');
    out.nameEntryOpens = AB.game.scene === 'gameover' && !form.hidden;
    // taps and keys do nothing while the form is open
    AB.game.sceneTimer = 100; down('Space'); await raf(); up('Space'); await raf();
    out.endWaitsForName = AB.game.scene === 'gameover';
    document.getElementById('name-input').value = 'mom';
    form.requestSubmit(); await raf();
    out.nameRecorded = form.hidden && AB.game.scores[0] && AB.game.scores[0].name === 'MOM' && AB.game.scores[0].score === 4200 && AB.game.newRank === 0 && localStorage.getItem('ab.scores') === 'MOM 4200';
    // a lower score below a full table does not qualify; a zero score never does
    for (let i = 0; i < 9; i++) AB.recordScore('P' + i, 5000 + i);
    out.tableCapsAtTen = AB.game.scores.length === 10 && !AB.qualifies(100) && !AB.qualifies(0) && AB.qualifies(4300);

    // ---- continue: a lost game on 1-2 can be resumed there with fresh lives ----
    AB.startLevel(1); AB.game.score = 0; AB.game.lives = 0; AB.game.world.kill('enemy');
    for (let i = 0; i < 200; i++) { await raf(); if (AB.game.scene === 'gameover') break; }
    out.gameOver = AB.game.scene === 'gameover' && form.hidden;
    AB.game.sceneTimer = 100; down('Space'); await raf(); up('Space'); await raf();
    out.continuesAt12 = AB.game.scene === 'play' && AB.game.world.level.name === '1-2' && AB.game.lives === 3;
    // ---- level select by tap: a tap on the fourth panel starts 1-4; the stomp-bounce rule is in the checker ----
    AB.setScene('select'); for (let i = 0; i < 20; i++) await raf();
    AB.game.input.tap = { x: 262 + 32, y: 54 + 40 }; await raf(); await raf();
    out.tapSelects = AB.game.scene === 'play' && AB.game.world.level.name === '1-4';
    // ---- power state carries to the next level; the castle sits in the ground; fireworks on entry ----
    AB.startGameAt(0); await raf();
    w = AB.game.world; w.spawns.forEach(s => s.done = true);
    out.castleSeated = w.castleY === 9 * 16 - w.exitSprite().height + 3;
    out.walkerRow = w.spawns.filter(s => s.type === 'blob' && s.col > 100 && s.col < 130).length >= 5;
    if (!w.player.big) w.grow(); w.freeze = 0; w.player.fire = true;
    w.player.x = w.castleX - 60; w.camX = w.player.x - 80;
    let sparks = false;
    for (let i = 0; i < 400; i++) { await raf(); if (w.particles.some(pt => pt.kind === 'spark')) sparks = true; if (AB.game.scene === 'clear') break; }
    out.fireworks = sparks && AB.game.scene === 'clear';
    AB.game.sceneTimer = 100; down('Space'); await raf(); up('Space'); await raf();
    out.carriesPower = AB.game.scene === 'play' && AB.game.world.level.name === '1-2' && AB.game.world.player.big && AB.game.world.player.fire;
    return out;
  }, selectShown);
  await browser.close();

  const failed = Object.entries(res).filter(([, v]) => !v).map(([k]) => k);
  console.log(JSON.stringify({ errors, checks: res }, null, 1));
  if (errors.length || failed.length) { console.error('FAILED:', failed.join(', '), errors.join('; ')); process.exit(1); }
  console.log('all checks passed');
})();
