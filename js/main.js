// Game loop, camera, modes and the world scene.
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let viewK = 1;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const vw = window.visualViewport ? visualViewport.width : innerWidth;
  const vh = window.visualViewport ? visualViewport.height : innerHeight;
  W = Math.round(clamp(H * vw / vh, 960, 1280));   // show more world on wide phones instead of black bars
  const scale = Math.min(vw / W, vh / H);
  const wrap = document.getElementById('wrap');
  wrap.style.width = W * scale + 'px'; wrap.style.height = H * scale + 'px';
  // Buttons grow a bit on small phone screens so thumbs can hit them.
  const btn = scale * (H * scale < 440 ? 1.25 : 1);
  document.documentElement.style.setProperty('--s', btn);
  canvas.style.width = W * scale + 'px'; canvas.style.height = H * scale + 'px';
  canvas.width = Math.round(W * scale * dpr); canvas.height = Math.round(H * scale * dpr);
  viewK = scale * dpr;
}
addEventListener('resize', resize);
if (window.visualViewport) visualViewport.addEventListener('resize', resize);
const portraitPhone = matchMedia('(orientation: portrait) and (pointer: coarse)');

// Sky, sun, clouds and parallax hills. Darkens as the camera goes underground.
function drawMoonSky(c, camX, camY, t) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#05051a'); g.addColorStop(1, '#1b1f4a');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) {
    const x = ((i * 137.5 - camX * 0.05) % W + W) % W, y = (i * 61.3) % (H * 0.8);
    c.fillStyle = `rgba(255,255,255,${0.4 + 0.4 * Math.sin(t * 2 + i)})`;
    c.fillRect(x, y, 2, 2);
  }
  // Earth hanging in the sky.
  const ex = W * 0.78, ey = 110;
  if (Moon.earthHit > 0) { Moon.earthHit -= 1 / 60; c.fillStyle = `rgba(255,200,120,${Moon.earthHit / 3})`; c.beginPath(); c.arc(ex, ey, 58 + (3 - Moon.earthHit) * 30, 0, TAU); c.fill(); }
  ell(c, ex, ey, 58, 58, '#4dabf7', 4);
  c.fillStyle = '#69db7c';
  c.beginPath(); c.ellipse(ex - 18, ey - 12, 20, 13, 0.5, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(ex + 20, ey + 16, 16, 22, -0.3, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.ellipse(ex + 4, ey - 36, 22, 6, 0, 0, TAU); c.fill();
}
// Skull Island: bright tropical sky, open sea to the horizon, little islands far off.
function drawTropicSky(c, camX, camY, t, zoom) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3bc9db'); g.addColorStop(1, '#e3fafc');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const surfY = (SURF * TS - camY) * zoom, off = surfY - 440;
  Game.sunAt = { x: 170, y: 120 + off * 0.1 };
  drawSun(c, 170, 120 + off * 0.1, t, Eggs.sunCool);
  Asteroid.drawSky(c, t);
  for (let i = 0; i < 4; i++) drawCloud(c, ((i * 330 - camX * 0.06 - t * 5) % (W + 300) + W + 300) % (W + 300) - 150, 80 + (i * 41 % 70) + off * 0.15, 0.8);
  const hy = surfY + TS * zoom;   // the far sea lines up with the real sea, never above the land
  c.fillStyle = '#1c7ed6'; c.fillRect(0, hy, W, H - hy);
  for (let i = 0; i < 3; i++) { const ix = ((i * 520 + 200 - camX * 0.1) % (W + 400) + W + 400) % (W + 400) - 200; ell(c, ix, hy, 70 + i * 20, 18, '#2f9e44', 0); }
  c.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 10; i++) c.fillRect(((i * 97 - t * 15 - camX * 0.1) % W + W) % W, hy + 8 + (i * 13) % 40, 30, 3);
}
function drawBackdrop(c, camX, camY, t, zoom = 1) {
  if (Game.onMoon) { drawMoonSky(c, camX, camY, t); return; }
  if (Game.away === 'pirate') { drawTropicSky(c, camX, camY, t, zoom); return; }
  if (Game.away === 'melbourne') { drawCitySky(c, camX, camY, t, zoom); return; }
  if (Game.away === 'africa') { drawSavannaSky(c, camX, camY, t, zoom); return; }
  if (Game.away === 'antarctica') { drawPolarSky(c, camX, camY, t, zoom); return; }
  const pil = Game.away === 'pilbara';
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, pil ? '#4fb3f0' : '#6cc6ff'); g.addColorStop(1, pil ? '#ffe3bf' : '#d4f1ff');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const surfY = (SURF * TS - camY) * zoom;   // screen y of normal ground level
  const off = surfY - 440;          // shift scenery with vertical camera
  Game.sunAt = { x: 170, y: 130 + off * 0.1 };
  drawSun(c, 170, 130 + off * 0.1, t, Eggs.sunCool);
  Asteroid.drawSky(c, t);
  for (let i = 0; i < (pil ? 2 : 6); i++) {
    const x = ((i * 260 + 40 - camX * 0.08 - t * 6) % (W + 300) + W + 300) % (W + 300) - 150;
    drawCloud(c, x, 70 + (i * 37 % 90) + off * 0.15, 0.8 + (i % 3) * 0.2);
  }
  if (pil) {
    // Flat-topped red ranges of the Pilbara.
    drawHills(c, camX, 0.15, 340 + off * 0.3, 30, '#d9a07a', 1.3);
    drawHills(c, camX, 0.3, 390 + off * 0.5, 22, '#c66a3f', 0.2);
    drawHills(c, camX, 0.5, 425 + off * 0.7, 14, '#b4532e', 2.1);
    return;
  }
  // Hill colours change with the place: green jungle, red-grey volcano, orange desert, white snow.
  const pal = Wild.palette((camX + W / 2) / TS);
  Wild.drawFar(c, camX, off, t);
  drawHills(c, camX, 0.15, 330 + off * 0.3, 40, pal[0], 1.3);
  drawHills(c, camX, 0.3, 380 + off * 0.5, 35, pal[1], 0.2);
  drawHills(c, camX, 0.5, 420 + off * 0.7, 25, pal[2], 2.1);
}

// Background train track. Drawn behind tiles, so mountains become tunnels.
const TRACK_Y = SURF * TS;
function drawTrack(c, camX, camY) {
  if (Game.away) { if (Game.away === 'pilbara') drawOreTrack(c, camX, camY); if (Game.away === 'melbourne') drawTramLine(c, camX, camY); return; }
  const y = TRACK_Y - camY;
  if (y < -40 || y > Game.viewH + 300) return;
  const x0 = Math.floor(camX / 24) * 24;
  // Bridge pylons over the sea, and a wooden trestle over the canyon.
  for (let tx = SEA_X0 - 2; tx <= SEA_X1 + 2; tx += 6) {
    const px = tx * TS - camX;
    if (px < -60 || px > Game.viewW + 60) continue;
    c.fillStyle = '#9aa0aa'; c.fillRect(px - 10, y, 20, 12 * TS);
    c.fillStyle = 'rgba(43,34,51,0.6)'; c.fillRect(px - 10, y, 3, 12 * TS); c.fillRect(px + 7, y, 3, 12 * TS);
  }
  const t0 = WILD.CANYON[0] * TS - camX, t1 = WILD.CANYON[1] * TS - camX;
  if (t1 > -60 && t0 < Game.viewW + 60) {
    c.strokeStyle = '#8a5a2b'; c.lineWidth = 6;
    for (let px = t0; px <= t1 + 1; px += (t1 - t0) / 3) { c.beginPath(); c.moveTo(px, y); c.lineTo(px, y + 12 * TS); c.stroke(); }
    c.lineWidth = 4;
    for (let k = 0; k < 6; k++) { const yy = y + k * 2 * TS; c.beginPath(); c.moveTo(t0, yy); c.lineTo(t1, yy + 2 * TS); c.moveTo(t1, yy); c.lineTo(t0, yy + 2 * TS); c.stroke(); }
  }
  c.fillStyle = '#7a4a24';
  for (let x = x0; x < camX + Game.viewW + 24; x += 24) c.fillRect(x - camX, y - 6, 14, 6);
  c.fillStyle = '#5b6170'; c.fillRect(0, y - 11, Game.viewW, 5);
}

const PILBARA_PROPS = new Set(['donga', 'windsock', 'pilsign', 'detonator', 'opf', 'loadout', 'termite', 'dumper', 'ship']);
function drawProps(c, camX, camY) {
  for (const p of World.props) {
    const sx = p.x * TS - camX;
    if (p.type === 'sign') {
      const sy = p.y * TS - camY;
      if (sx < -100 || sx > Game.viewW + 100) continue;
      const icon = { fire: '🚒', hospital: '🏥', police: '🚓', barn: '🐄', site: '🚧', airport: '✈️', garage: '🏁' }[p.kind] || '⭐';
      const col = { fire: '#e8262b', hospital: '#ffffff', police: '#3b5bdb', barn: '#c0392b', site: '#ffd43b', airport: '#a5d8ff', garage: '#fff' }[p.kind];
      if (p.kind === 'site') { limb(c, [sx, sy, sx, sy - 70], 6, '#777'); }
      rbox(c, sx - 34, sy - (p.kind === 'site' ? 110 : 64), 68, 52, 12, col, 4);
      c.font = `34px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(icon, sx, sy - (p.kind === 'site' ? 83 : 37));
    } else if (p.type === 'station') {
      const sy = TRACK_Y - camY;
      if (sx < -150 || sx > Game.viewW + 150) continue;
      limb(c, [sx - 60, sy - 12, sx - 60, sy - 110], 6, '#777');
      limb(c, [sx + 60, sy - 12, sx + 60, sy - 110], 6, '#777');
      poly(c, [sx - 80, sy - 110, sx + 80, sy - 110, sx + 64, sy - 132, sx - 64, sy - 132], '#ff922b', 4);
      rbox(c, sx - 26, sy - 104, 52, 34, 8, '#fff', 3);
      c.font = `24px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('🚂', sx, sy - 86);
    } else if (p.type === 'bin') {
      const sy = p.y * TS - camY;
      if (sx < -60 || sx > W + 60) continue;
      rbox(c, sx - 14, sy - 40, 28, 40, 4, '#2f9e44', 3);
      rbox(c, sx - 17, sy - 46, 34, 8, 3, '#2b8a3e', 3);
      if (p.full) {
        ell(c, sx - 6, sy - 48, 7, 5, '#ffd43b', 2); ell(c, sx + 6, sy - 50, 6, 5, '#f783ac', 2);
        const fx = Math.sin(Game.t * 7) * 10, fy = Math.cos(Game.t * 9) * 6;
        ell(c, sx + fx, sy - 70 + fy, 3, 3, OUT, 0);
      }
    } else if (p.type === 'chest') {
      const sy = p.y * TS - camY;
      if (sx < -60 || sx > W + 60) continue;
      rbox(c, sx - 22, sy - 26, 44, 26, 4, '#c98a4b', 3);
      if (p.open) { poly(c, [sx - 22, sy - 26, sx + 22, sy - 26, sx + 26, sy - 46, sx - 18, sy - 44], '#a86d35', 3); }
      else { rbox(c, sx - 24, sy - 36, 48, 14, 7, '#a86d35', 3); ell(c, sx, sy - 24, 5, 5, '#ffd43b', 2);
        if (Math.floor(Game.t * 2) % 3 === 0) drawStar(c, sx + 18, sy - 40, 6, Game.t, '#fff', 0); }
    } else if (p.type === 'flag') {
      const sy = p.y * TS - camY;
      if (sx < -80 || sx > Game.viewW + 80) continue;
      limb(c, [sx, sy, sx, sy - 120], 4, '#dee2e6');
      const wave = Math.sin(Game.t * 3) * 4;
      poly(c, [sx + 2, sy - 118, sx + 70, sy - 112 + wave, sx + 70, sy - 72 + wave, sx + 2, sy - 78], '#ff6b6b', 3);
      drawDinoSeated(c, sx + 34, sy - 76 + wave, 0.32, Player.type, { t: Game.t });
    } else if (p.type === 'nessie') {
      const sy = p.y * TS - camY;
      if (sx < -200 || sx > Game.viewW + 200) continue;
      const rise = p.rise || 0, surfY = SEA_LEVEL * TS - camY;
      const hy = lerp(sy - 70, surfY - 70, rise), hx = sx + 70;
      ell(c, sx - 10, sy - 26, 70, 30, '#38d9a9', 4);
      for (const fx of [-50, 30]) ell(c, sx + fx, sy - 6, 18, 9, '#20c997', 3);
      c.beginPath(); c.moveTo(sx - 75, sy - 20); c.quadraticCurveTo(sx - 120, sy - 10, sx - 130, sy - 34); c.lineWidth = 16; c.strokeStyle = '#38d9a9'; c.lineCap = 'round'; c.stroke();
      limb(c, [sx + 40, sy - 40, hx - 10, (sy - 40 + hy) / 2, hx, hy + 20], 18, '#38d9a9');
      ell(c, hx + 10, hy, 26, 18, '#38d9a9', 4);
      for (let i = 0; i < 3; i++) ell(c, sx - 40 + i * 25, sy - 52 + Math.abs(i - 1) * 4, 7, 6, '#ffd43b', 2);
      drawEye(c, hx + 16, hy - 6, 6, rise < 0.2 || (Game.t % 4) < 0.15);
      if (rise > 0.5) {
        c.beginPath(); c.arc(hx + 22, hy + 4, 7, 0.2, Math.PI - 0.5); c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
        limb(c, [sx + 30, sy - 30, sx + 50 + Math.sin(Game.t * 6) * 14, sy - 80], 8, '#20c997');   // waving flipper
      } else if (Math.floor(Game.t * 0.7) % 2 === 0) {
        c.font = `22px ${FONT}`; c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillText('z', hx + 30, hy - 30 - (Game.t * 20) % 20);
      }
    } else if (p.type === 'chess') {
      // Table with a chess board and a dino deep in thought.
      const sy = p.y * TS - camY;
      if (sx < -150 || sx > Game.viewW + 150) continue;
      limb(c, [sx - 30, sy - 40, sx - 30, sy], 5, '#8a5a2b'); limb(c, [sx + 30, sy - 40, sx + 30, sy], 5, '#8a5a2b');
      rbox(c, sx - 44, sy - 46, 88, 8, 3, '#a0662e', 3);
      for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f1d9b5' : '#b58863'; c.fillRect(sx - 24 + i * 6, sy - 50, 6, 4); }
      for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#fff8e7' : '#4a3426'; c.fillRect(sx - 22 + i * 10, sy - 58, 4, 8); }
      rbox(c, sx + 50, sy - 22, 26, 6, 2, '#8a5a2b', 2); limb(c, [sx + 63, sy - 16, sx + 63, sy], 4, '#8a5a2b');
      drawDinoSeated(c, sx + 62, sy - 28, 0.55, Chess.opp, { t: Game.t, flip: true });
      if (Math.floor(Game.t / 3) % 2 === 0) bubble(c, sx + 50, sy - 90, '♟️', Game.t);
    } else if (p.type === 'ramp') {
      if (sx < -200 || sx > Game.viewW + 200) continue;
      Ramps.draw(c, p, sx, (p.y || SURF) * TS - camY);
    } else if (SPEEDWAY_PROPS.has(p.type)) {
      if (sx < -600 || sx > Game.viewW + 600) continue;
      drawSpeedwayProp(c, p, sx, p.y * TS - camY);
    } else if (p.type === 'label') {
      if (sx < -200 || sx > Game.viewW + 200) continue;
      Reading.draw(c, p, sx, p.y * TS - camY);
    } else if (PIRATE_PROPS.has(p.type)) {
      if (sx < -300 || sx > Game.viewW + 300) continue;
      drawPirateProp(c, p, sx, p.y * TS - camY);
    } else if (MELBOURNE_PROPS.has(p.type)) {
      if (sx < -800 || sx > Game.viewW + 800) continue;
      drawMelbProp(c, p, sx, p.y * TS - camY);
    } else if (PILBARA_PROPS.has(p.type)) {
      if (sx < -700 || sx > Game.viewW + 700) continue;
      drawPilbaraProp(c, p, sx, p.y * TS - camY);
    } else if (AIRPORT_PROPS.has(p.type)) {
      if (sx < -500 || sx > Game.viewW + 500) continue;
      drawAirportProp(c, p, sx, p.y * TS - camY);
    } else if (AFRICA_PROPS.has(p.type)) {
      if (sx < -300 || sx > Game.viewW + 300) continue;
      drawAfricaProp(c, p, sx, p.y * TS - camY);
    } else if (ANTARCTICA_PROPS.has(p.type)) {
      if (sx < -300 || sx > Game.viewW + 300) continue;
      drawAntarcticaProp(c, p, sx, p.y * TS - camY);
    } else if (WILD_PROPS.has(p.type)) {
      if (sx < -300 || sx > Game.viewW + 300) continue;
      Wild.drawProp(c, p, sx, p.y * TS - camY);
    } else if (p.type === 'tower') {
      const sy = p.y * TS - camY;
      if (sx < -200 || sx > Game.viewW + 300) continue;
      c.strokeStyle = '#e8262b'; c.lineWidth = 6;
      rbox(c, sx - 20, sy - 380, 40, 380, 4, null, 4);
      c.strokeStyle = '#e8262b'; c.lineWidth = 5;
      for (let i = 0; i < 9; i++) {
        c.beginPath(); c.moveTo(sx - 18, sy - i * 42); c.lineTo(sx + 18, sy - i * 42 - 42); c.stroke();
        c.beginPath(); c.moveTo(sx + 18, sy - i * 42); c.lineTo(sx - 18, sy - i * 42 - 42); c.stroke();
      }
      rbox(c, sx - 30, sy - 396, 60, 18, 6, '#ffd43b', 4);
    }
  }
}

const Game = {
  mode: 'title', t: 0, stars: 0, worldReady: false,
  cam: { x: 0, y: 0 },
  drove: {},   // vehicles driven at least once (first drive earns a star)
  away: null,   // 'moon', 'pilbara', 'pirate', 'melbourne', 'africa' or 'antarctica' while on a trip
  get onMoon() { return this.away === 'moon'; },
  moonVisits: 0,
  found: {},   // vehicles found out in the world (the whistle can call them)
  saveExtra() { return { drove: this.drove, found: this.found, moonVisits: this.moonVisits, eggs: Eggs.save(), doom: Asteroid.save(), drag: DragRace.best }; },
  loadExtra(e) {
    this.drove = (e && e.drove) || {}; this.found = (e && e.found) || {};
    for (const k in this.drove) if (FINDS[k]) this.found[k] = true;   // older saves: driven means found
    this.moonVisits = (e && e.moonVisits) || 0; Eggs.load(e && e.eggs); Asteroid.load(e && e.doom); DragRace.best = (e && e.drag) || 0;
  },
  zoom: 1,
  get viewW() { return W / this.zoom; },
  get viewH() { return H / this.zoom; },
  modes: {},

  init() {
    resize();
    UI.init();
    Install.init();
    this.modes = { title: Title, pick: Picker };
    const save = Save.read();
    if (save && save.v === Save.V) this.loadWorld(save);   // older saves are for a smaller world: start fresh
    else this.newWorld();
    this.setMode('title');
    requestAnimationFrame(ts => this.loop(ts));
  },
  newWorld() {
    Volcano.reset();
    World.generate((Math.random() * 1e9) | 0);
    Render.clear();
    this.stars = 0;
    Player.init(Player.type || 'rex', 12 * TS + TS / 2, World.surfaceAt(12) * TS - 0.01);
    Vehicles.spawnDefaults();
    Fish.reset(); Fire.cells.clear(); Pickups.generate(World.seed);
    NPCs.spawnDefaults();
    Jobs.reset();
    Swarm.reset();
    this.worldReady = true;
    this.snapCamera();
  },
  // New world but keep stars and unlocks (title screen hold button).
  resetWorld() {
    Away.abandon();
    Asteroid.reset();
    const stars = this.stars;
    if (Player.vehicle) { Player.vehicle.driver = null; Player.vehicle = null; }
    this.overlay = null;
    this.newWorld();
    this.stars = stars;
    Vehicles.spawnMissing();
    if (this.mode === 'play') this.configurePlay();
    Save.write();
    Hud.celebrate('New world!');
    Sound.say('A brand new world!');
  },
  resetHold: null,
  updateResetHold(dt) {
    if (Input.pressed.reset) { this.resetHold = 0; this.resetKey = true; }
    if (this.resetHold !== null && this.resetKey && !Input.held.reset) this.resetHold = null;
    const btn = document.getElementById('btn-reset');
    if (this.resetHold === null) { btn.style.setProperty('--p', 0); return; }
    const before = this.resetHold;
    this.resetHold += dt;
    if (Math.floor(this.resetHold * 4) !== Math.floor(before * 4)) Sound.tone(300 + this.resetHold * 200, 0.08, 'triangle', 0.08);
    btn.style.setProperty('--p', Math.min(1, this.resetHold / 2));
    if (this.resetHold >= 2) { this.resetHold = null; btn.style.setProperty('--p', 0); this.resetWorld(); }
  },
  loadWorld(s) {
    World.generate(s.seed);
    World.applyDiff(s.diff || []);
    Volcano.coolSaved();   // any lava in the save has set hard
    Render.clear();
    this.stars = s.stars || 0;
    const p = s.player || {};
    // Never squashed against the edge, never left hanging in the sky: you start on the ground below where you were.
    const px = clamp(p.x || 12 * TS, 8 * TS, (WORLD_W - 8) * TS), ptx = Math.floor(px / TS);
    let ty = World.groundBelow(ptx, clamp(Math.floor(((p.y || SURF * TS) - 1) / TS), 0, WORLD_H - 3));
    while (ty > 2 && (World.solid(ptx, ty - 1) || World.solid(ptx, ty - 2))) ty--;   // and never buried
    Player.init(DINO_TYPES[p.type] ? p.type : 'rex', px, ty * TS - 0.01);
    if (s.vehicles) Vehicles.load(s.vehicles); else Vehicles.spawnDefaults();
    Fish.reset(); Fire.cells.clear(); Pickups.generate(World.seed);
    NPCs.spawnDefaults();
    Jobs.reset();
    if (this.loadExtra) this.loadExtra(s.extra);
    this.worldReady = true;
    this.snapCamera();
  },
  setMode(m) {
    this.mode = m;
    if (m === 'title' && this.updatePending) { this.applyUpdate(); return; }
    Install.showButton(m === 'title');
    if (m === 'play') this.configurePlay();
    else this.modes[m].enter();
  },
  startPlay(type) {
    if (Player.vehicle && Player.vehicle.exit) Player.vehicle.exit(true);
    Player.type = type;
    // Each dino has its own size: resize the body and make sure it isn't left inside the ground.
    const box = dinoBox(type);
    Player.body.w = box.w; Player.body.h = box.h; liftOut(Player.body);
    this.setMode('play');
    this.snapCamera();
    Save.write();
    if (!this.hinted) {
      this.hinted = true;
      setTimeout(() => Sound.say('Walk with the arrows. Press the yellow button to dig. Press the horn to call a vehicle!'), 1800);
    }
  },
  configurePlay() {
    const v = Player.vehicle;
    if (v && v.def.passenger) UI.configure({ dirs: 'none', action: null, roar: false, reset: true, info: false, enter: false, whistle: false, palette: false });
    else if (v) UI.configure({ dirs: v.dirs || 'lr', action: v.icon, roar: true, roarIcon: '📢', reset: true, info: false, enter: true, whistle: false, palette: !!v.builds });
    else UI.configure({ dirs: DINO_TYPES[Player.type].flies ? 'all' : 'all', action: '⛏️', roar: true, lick: true, attack: ATTACK_ICON[DINO_TYPES[Player.type].attack], enter: false, whistle: !this.away, palette: true, reset: true });
    if (!v) { if (Player.block >= buildBlocks().length) Player.block = 0; UI.buildPalette(buildBlocks(), Player.block, i => { Player.block = i; UI.markPalette(i); Sound.click(); }); }
    if (v && v.builds) { if (Player.block >= BUILD_BLOCKS.length) Player.block = 0; } if (v && v.builds) UI.buildPalette(BUILD_BLOCKS, Player.block, i => { Player.block = i; UI.markPalette(i); Sound.click(); });
    if (!v) UI.setEnter(false); else UI.setEnter(!v.def.passenger, '🚪');
    Player.actIcon = '';
  },
  home() {
    if (this.mode === 'play') { if (this.overlay) { if (this.overlay.close) this.overlay.close(); else this.overlay = null; return; } Save.write(); this.setMode('pick'); }
    else if (this.mode === 'pick') this.setMode('title');
  },
  toggleMute() {
    Sound.muted = !Sound.muted;
    document.getElementById('btn-mute').textContent = Sound.muted ? '🔇' : '🔊';
  },
  addStars(n) {
    const before = this.stars;
    this.stars += n;
    Hud.starBump = 1;
    if (!this.away && newlyParked(before, this.stars)) Vehicles.spawnMissing();   // something new turns up somewhere, quietly
    for (const k of Object.keys(UNLOCKS)) {
      const def = VEHICLE_DEFS[k];
      if (def && !def.find && def.unlock > before && def.unlock <= this.stars) {
        setTimeout(() => {
          if (!this.away) Vehicles.spawnMissing();   // it turns up at its parking spot
          Hud.celebrate('New: ' + def.name + '!');
          Sound.say(PARKED_AT[k] ? `You earned the ${def.name}! It's parked ${PARKED_AT[k]}.` : `You earned the ${def.name}! Press the whistle to call it.`);
        }, 2600);
      }
    }
  },
  popupStar(wx, wy) { Hud.popups.push({ id: 'star', sx: (wx - this.cam.x) * this.zoom, sy: (wy - this.cam.y) * this.zoom, t: 0 }); Hud.starBump = 1; },
  popup(id, wx, wy) { Hud.popups.push({ id, sx: (wx - this.cam.x) * this.zoom, sy: (wy - this.cam.y) * this.zoom, t: 0 }); },
  celebrate(text, say) { Hud.celebrate(text); Sound.say(say || text); },
  bodies() {
    const list = Player.vehicle ? [] : [Player.body];
    for (const v of Vehicles.list) list.push(v.body);
    for (const n of NPCs.list) if (!n.vehicle && !n.ride) list.push(n.body);
    return list;
  },

  tap(x, y) {
    if (this.mode !== 'play') { this.modes[this.mode].tap(x, y); return; }
    if (this.overlay && this.overlay.tap(x, y)) return;
    if (Jobs.tap(x, y)) return;
    if (this.away === 'pilbara' && Mine.tap(x, y)) return;
    if (this.away === 'pirate' && Pirate.tap(x, y)) return;
    if (this.away === 'melbourne' && Melbourne.tap(x, y)) return;
    if (!this.onMoon && this.sunAt && dist(x, y, this.sunAt.x, this.sunAt.y) < 55) { Eggs.tapSun(); return; }
    const wx = x / this.zoom + this.cam.x, wy = y / this.zoom + this.cam.y;
    if (Reading.tapWorld(wx, wy)) return;
    if (this.away === 'pilbara' && Mine.tapWorld(wx, wy)) return;
    if (this.away === 'pirate' && Pirate.tapWorld(wx, wy)) return;
    if (this.away === 'melbourne' && Melbourne.tapWorld(wx, wy)) return;
    if (Wildlife.list.length && Wildlife.tapWorld(wx, wy)) return;
    if (Jobs.tapWorld(wx, wy)) return;
    if (!Player.vehicle && !this.away) {
      const table = World.props.find(t => t.type === 'chess' && Math.abs(t.x * TS - wx) < 90 && wy > t.y * TS - 120 && wy < t.y * TS + 10);
      if (table && Math.abs(table.x * TS - Player.body.x) < 260) { Chess.open(); return; }
    }
    if (!Player.vehicle) {
      const pb = Player.body;
      const dino = NPCs.list.find(n => !n.vehicle && !n.ride && Math.abs(n.body.x - wx) < 30 && wy > n.body.y - n.body.h - 20 && wy < n.body.y + 6);
      if (dino && Math.abs(dino.body.x - pb.x) < 110 && Math.abs(dino.body.y - pb.y) < 80) {
        Player.facing = dino.body.x < pb.x ? -1 : 1; Player.attack(); return;
      }
      const v = Vehicles.at(wx, wy);
      if (v && (!v.driver || Vehicles.takeable(v)) && dist(v.body.x, v.body.y, Player.body.x, Player.body.y) < 220) { Vehicles.enter(Player, v); return; }
    }
    Player.tapTile(Math.floor(wx / TS), Math.floor(wy / TS));
  },

  snapCamera() { this.updateCamera(1, true); },
  updateCamera(dt, snap) {
    const v = Player.vehicle;
    const look = v ? v.look || 140 : 90;
    const facing = v ? v.facing : Player.facing;
    // Zoom out when flying high, so the ground stays in view.
    let target = 1, ground = null;
    const flying = v ? (v.kind === 'plane' && v.s.flying) || v.kind === 'helicopter' || v.kind === 'ufo'
      : DINO_TYPES[Player.type].flies && !Player.body.onGround;
    if (flying) {
      const y = v ? v.body.y : Player.body.y;
      ground = World.groundBelow(Math.floor(Player.cx / TS), Math.max(0, Math.floor(y / TS))) * TS;
      target = clamp(H * 0.45 / (ground - y + 60), 0.4, 1);
    }
    this.zoom = snap ? target : lerp(this.zoom, target, Math.min(1, dt * 1.5));
    const tx = Player.cx + facing * look - this.viewW / 2;
    let ty = Player.cy - this.viewH * 0.6 + (v && v.camY ? v.camY : 0);
    // Flying: keep the ground near the bottom of the screen, flyer still in view.
    if (ground !== null) ty = Math.min(ground - this.viewH * 0.8, Player.cy - this.viewH * 0.3);
    const k = snap ? 1 : Math.min(1, dt * 4);
    this.cam.x = clamp(lerp(this.cam.x, tx, k), 0, Math.max(0, (World.limitW || WORLD_W) * TS - this.viewW));
    this.cam.y = clamp(lerp(this.cam.y, ty, k), -400, WORLD_H * TS - this.viewH);
  },

  loop(ts) {
    const dt = Math.min(0.05, (ts - (this.last || ts)) / 1000);
    this.last = ts;
    this.t += dt;
    if (!portraitPhone.matches) this.update(dt);   // paused while the rotate prompt shows
    ctx.setTransform(viewK, 0, 0, viewK, 0, 0);
    this.draw(ctx);
    Input.endFrame();
    requestAnimationFrame(t => this.loop(t));
  },
  update(dt) {
    if (Input.pressed.mute) this.toggleMute();
    if (Input.pressed.home) this.home();
    Hud.update(dt);
    if (this.mode !== 'play') { this.modes[this.mode].update(dt); return; }
    this.updateResetHold(dt);
    Asteroid.update(dt);
    if (this.overlay) { this.overlay.update(dt); }
    else {
      Player.update(dt);
      Vehicles.update(dt);
    }
    NPCs.update(dt);
    Swarm.update(dt);
    Reading.update(dt);
    if (!this.overlay && !this.away) Jobs.update(dt);
    if (!this.overlay) DragRace.update(dt);
    if (this.away === 'pilbara') Mine.update(dt);
    if (this.away === 'pirate') Pirate.update(dt);
    if (this.away === 'melbourne') Melbourne.update(dt);
    if (this.away === 'africa' && !this.overlay) Africa.update(dt);
    if (this.away === 'antarctica' && !this.overlay) Antarctica.update(dt);
    Fire.update(dt);
    Fish.update(dt);
    Falling.update(dt);
    Pickups.update(dt);
    Eggs.update(dt);
    for (const p of World.props) if (p.type === 'bin' && !p.full && (p.refill -= dt) <= 0) p.full = true;
    Sim.update(dt, this.cam.x, this.cam.y);
    if (!this.away) { Volcano.update(dt); Wild.update(dt); }
    SeaTargets.update(dt);
    Fx.update(dt);
    this.updateCamera(dt);
    Save.update(dt);
  },
  draw(c) {
    if (this.mode !== 'play') { this.modes[this.mode].draw(c); Hud.draw(c); return; }
    const cx = Math.round(this.cam.x), cy = Math.round(this.cam.y);
    drawBackdrop(c, cx, cy, this.t, this.zoom);
    c.save();
    const shake = this.away === 'pilbara' ? Mine.shake : this.away ? 0 : Volcano.shake;
    if (shake > 0) c.translate(rand(-1, 1) * shake * 14, rand(-1, 1) * shake * 10);
    c.scale(this.zoom, this.zoom);   // world layer; zooms out when flying high
    drawTrack(c, cx, cy);
    c.save(); c.translate(-cx, -cy); Vehicles.drawBack(c); c.restore();
    Render.draw(c, cx, cy, this.viewW, this.viewH);
    drawProps(c, cx, cy);
    c.translate(-cx, -cy);
    Fish.draw(c);
    Pickups.draw(c);
    Fire.draw(c);
    Falling.draw(c);
    NPCs.draw(c);
    Wildlife.draw(c);
    Vehicles.draw(c);
    Eggs.drawPet(c);
    Player.draw(c);
    if (!this.away) Jobs.drawWorld(c);
    if (this.away === 'pilbara') Mine.drawWorld(c);
    if (this.away === 'pirate') Pirate.drawWorld(c);
    if (this.away === 'antarctica') Antarctica.drawWorld(c);
    if (!this.away) { Volcano.drawWorld(c); Wild.drawWorld(c); }
    Fx.draw(c);
    Pow.draw(c);
    this.drawDigHint(c);
    c.restore();
    // Underground gloom.
    const depth = (cy + this.viewH / 2) / TS - SURF - 6;
    // (eases off near the hot rock at the bottom, so its glow shows)
    const hotGlow = this.away ? 0 : clamp(((cy + this.viewH / 2) / TS - (WORLD_H - 20)) / 10, 0, 0.7);
    if (depth > 0) { c.fillStyle = `rgba(10,5,20,${Math.min(0.35, depth * 0.03) * (1 - hotGlow)})`; c.fillRect(0, 0, W, H); }
    if (!this.away) Jobs.drawHud(c);
    if (this.away === 'pilbara') Mine.drawHud(c);
    if (this.away === 'pirate') Pirate.drawHud(c);
    DragRace.drawHud(c);
    Asteroid.drawHud(c);
    Swarm.drawHud(c);
    Reading.drawHud(c);
    if (Wildlife.list.length) Wildlife.drawHud(c);
    if (this.overlay) this.overlay.draw(c);
    Hud.draw(c);
  },
  // A new version finished downloading. Show it straight away only if nobody has started playing;
  // otherwise wait for the next trip to the title screen (or the next launch), so a game is never cut off.
  updatePending: false,
  onUpdate() {
    this.updatePending = true;
    if (this.mode === 'title') this.applyUpdate();
  },
  applyUpdate() {
    if (this.reloading) return;
    this.reloading = true;
    Save.write();
    location.reload();
  },
  drawDigHint(c) {
    if (Player.vehicle || !Input.held.action) return;
    const tgt = Player.digTarget();
    if (!tgt) return;
    const x = tgt[0] * TS, y = tgt[1] * TS;
    c.lineWidth = 3; c.strokeStyle = '#fff'; c.strokeRect(x + 1, y + 1, TS - 2, TS - 2);
    const need = digTime(World.get(tgt[0], tgt[1]));
    const k = clamp(Player.digT / need, 0, 1);
    c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath();
    c.moveTo(x + 16, y + 4); c.lineTo(x + 16 - 10 * k, y + 16); c.lineTo(x + 18, y + 20 + 8 * k); c.stroke();
  },
};

Game.init();

// Offline play: cache the whole game (needs http/https; skipped when opened as a local file).
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  // When an update arrives, reload once to show it, but only at the title screen (see Game.onUpdate).
  const hadWorker = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadWorker) Game.onUpdate(); });
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  // Ask how many game files are saved; the title screen shows "Ready offline" once all are.
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data && e.data.type === 'offline-status') Game.offlineReady = e.data.have >= e.data.total;
  });
  const askOffline = () => {
    if (Game.offlineReady) return;
    navigator.serviceWorker.ready.then(reg => reg.active && reg.active.postMessage('offline-status')).catch(() => {});
    setTimeout(askOffline, 3000);
  };
  setTimeout(askOffline, 1500);
}
