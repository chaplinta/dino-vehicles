// Fly in, fly out: the FIFO jet to the Pilbara, and the mine's machines once you get there.

// ---------- FIFO jet ----------
defVehicle('jet', {
  // A big airliner flown by its own pilot: hop aboard and it takes you there.
  name: 'FIFO jet', iconScale: 0.24, iconX: 0, say: 'The FIFO jet!', icon: '🛫', w: 330, h: 118, speed: 0, unlock: 0, look: 260, camY: -60, passenger: true,
  init(v) { Object.assign(v.s, { state: 'idle', t: 0, pitch: 0, gear: 1 }); },
  reset(v) { v.s.state = 'idle'; v.s.pitch = 0; v.s.gear = 1; },
  canExit(v) { return v.s.state === 'idle'; },
  onEnter(v) {
    if (v.driver !== Player) return;
    if (!Game.away) { JetPick.open(v); return; }   // at home: pick where to fly first
    v.s.dest = 'home';
    this.board(v);
  },
  board(v) {
    v.s.state = 'board'; v.s.t = 0;
    const where = { home: 'Flying home.', pilbara: 'Next stop, the Pilbara.', melbourne: 'Next stop, Melbourne.', africa: 'Next stop, Africa.', antarctica: 'Next stop, Antarctica.' }[v.s.dest];
    setTimeout(() => Sound.say('All aboard! ' + where), 1600);
  },
  // Glide down onto column tx from the side the jet faces away from.
  landAt(v, tx) {
    const x1 = tx * TS + 16, edge = 4 * TS, far = ((World.limitW || WORLD_W) - 4) * TS;
    if (x1 - v.facing * 1300 < edge || x1 - v.facing * 1300 > far) v.facing = -v.facing;   // come in from the side with room
    Object.assign(v.s, { state: 'land', t: 0, pitch: 0.12, gear: 1, land: { x0: clamp(x1 - v.facing * 1300, edge, far), y0: (SURF - 18) * TS, x1, y1: World.surfaceAt(tx) * TS - 0.01 } });
    v.body.x = v.s.land.x0; v.body.y = v.s.land.y0; v.body.vx = v.facing * 300; v.body.vy = 0;
  },
  move(v, dt, inp, dir) {
    const b = v.body, s = v.s;
    s.t += dt;
    if (s.state === 'idle' || s.state === 'board') {
      b.vx = 0;
      moveBody(b, dt, { step: 1 });
      s.pitch = lerp(s.pitch, 0, dt * 4);
      // Doors shut, engines spool up, off we go.
      if (s.state === 'board' && s.t > 3.5) {
        // Turn to face the open side for take-off, never toward a nearby wall.
        const ahead = v.facing > 0 ? (World.limitW || WORLD_W) * TS - b.x : b.x;
        if (ahead < 60 * TS) v.facing = -v.facing;
        s.state = 'roll'; s.t = 0; Sound.noise(2.5, 0.3, 'lowpass', 700, 0, 1800);
      }
    } else if (s.state === 'roll') {
      // Take-off run: engines roar, wheels spin, the nose lifts.
      b.vx += v.facing * 650 * dt;
      b.x = clamp(b.x + b.vx * dt, 4 * TS, ((World.limitW || WORLD_W) - 4) * TS);   // never off the end of the world
      v.wheel += b.vx * dt / 12;
      if (s.t > 0.6) s.pitch = lerp(s.pitch, -0.25, dt * 4);
      if (s.t > 0.8) { s.state = 'climb'; s.t = 0; Sound.say('Wheels up!'); }
    } else if (s.state === 'climb') {
      // A steep climb, so it's high in the sky long before it could reach a wall.
      b.vx = v.facing * Math.min(560, Math.abs(b.vx) + 300 * dt);
      b.vy = Math.max(-950, b.vy - 1900 * dt);
      b.x = clamp(b.x + b.vx * dt, 4 * TS, ((World.limitW || WORLD_W) - 4) * TS);
      b.y += b.vy * dt;
      s.pitch = lerp(s.pitch, -0.45, dt * 3);
      s.gear = Math.max(0, s.gear - dt * 1.5);
      if (b.y < -700) { s.state = 'away'; Flight.start(v); }
    } else if (s.state === 'land') {
      const L = s.land, k = Math.min(1, s.t / 4);
      b.x = lerp(L.x0, L.x1, 1 - (1 - k) * (1 - k));
      b.y = L.y1 - (L.y1 - L.y0) * Math.pow(1 - k, 1.6);
      s.pitch = lerp(s.pitch, k > 0.8 ? 0 : -0.08, dt * 3);
      v.wheel += 300 * dt / 12;
      if (k >= 1) {
        s.state = 'idle'; b.vx = 0; b.vy = 0; s.pitch = 0;
        Sound.land(); Sound.noise(0.6, 0.1, 'lowpass', 600);
        if (v.driver === Player) Vehicles.exit(Player);   // everybody off
        if (Game.away === 'pilbara') Pilbara.landed();
        else if (Game.away === 'melbourne') Melbourne.landed();
        else if (Game.away === 'africa') Africa.landed();
        else if (Game.away === 'antarctica') Antarctica.landed();
        else Game.celebrate('Home!', 'Home again! That was a long swing. Time to rest.');
      }
    }
    if (s.state !== 'idle' && s.state !== 'away' && Math.random() < 0.5) {
      Fx.add({ x: b.x - v.facing * 30, y: b.y - 22, vx: -v.facing * rand(60, 140), vy: rand(-10, 10), life: 0.8, r: 7, color: 'rgba(230,230,240,0.6)', shape: 'grow' });
    }
  },
  draw(c, v) {
    const s = v.s;
    c.save(); c.scale(1.6, 1.6); c.translate(0, -40); c.rotate(s.pitch || 0); c.translate(0, 40);
    // Gear first, so it tucks up under the body.
    const g = s.gear === undefined ? 1 : s.gear;
    if (g > 0.05) {
      for (const gx of [-36, 64]) {
        limb(c, [gx, -26, gx, -26 + 16 * g], 4, '#868e96', 2);
        drawWheel(c, gx, -8 - 16 * (1 - g) + 0, 9 * Math.max(0.5, g), v.wheel, '#adb5bd');
      }
    }
    poly(c, [-104, -48, -126, -112, -100, -112, -70, -52], '#1971c2', 4);            // tail fin
    poly(c, [-110, -46, -132, -40, -110, -34], '#1971c2', 3);                           // tail plane
    c.beginPath(); c.moveTo(-108, -60); c.lineTo(80, -62); c.quadraticCurveTo(116, -58, 112, -40);
    c.quadraticCurveTo(108, -26, 80, -24); c.lineTo(-90, -24); c.quadraticCurveTo(-112, -30, -108, -60); c.closePath();
    fillStroke(c, '#f8f9fa');
    c.fillStyle = '#1971c2'; c.fillRect(-100, -38, 180, 5);
    // Passenger windows: you in the front one, other FIFO dinos in hi-vis behind.
    for (let i = 0; i < 7; i++) {
      const wx = -84 + i * 22;
      if (i === 6 && v.driver && !(s.state === 'board' && s.t < 1.6)) {
        c.save(); ell(c, wx, -48, 8, 9, '#bdf3ff', 0); c.beginPath(); c.ellipse(wx, -48, 8, 9, 0, 0, TAU); c.clip(); v.drawDriver(c, wx - 1, -36, 0.17); c.restore();
        ell(c, wx, -48, 8, 9, null, 2.5);
        continue;
      }
      ell(c, wx, -48, 7, 8, '#bdf3ff', 2.5);
      if (i % 2 === 0) { ell(c, wx, -46, 4, 4, ['#5ccf4a', '#ff9f40', '#6f8dff'][i / 2], 0); c.fillStyle = '#ff7a1a'; c.fillRect(wx - 4, -43, 8, 3); }
    }
    // Cockpit with the pilot.
    c.save(); rrPath(c, 74, -60, 30, 20, 8); c.clip(); c.fillStyle = '#bdf3ff'; c.fillRect(74, -60, 30, 20);
    drawDinoSeated(c, 86, -36, 0.3, 'raptor', { t: v.t || 0, hivis: false }); rbox(c, 88, -66, 16, 5, 2, '#1c4e80', 1.5);
    c.restore();
    rrPath(c, 74, -60, 30, 20, 8); fillStroke(c, null, 3);
    // Wing and engine.
    poly(c, [-20, -34, 40, -34, 10, -4, -30, -6], '#adb5bd', 4);
    rbox(c, 0, -26, 40, 16, 8, '#495057', 3);
    ell(c, 38, -18, 4, 7, '#212529', 0);
    // Parked: the front door is open and the airstair truck is pulled up to it.
    if ((s.state === 'idle' || s.state === 'board') && g > 0.9) {
      rbox(c, 58, -58, 12, 26, 3, '#495057', 2);   // open door
      drawAirstairs(c);
      if (s.state === 'board' && s.t < 1.6 && v.driver) {
        // Walking up the stairs to get on.
        const k = s.t / 1.6;
        drawDino(c, lerp(116, 66, k), lerp(-4, -32, k), 0.13, v.driver.type || 'rex', { t: v.t, walk: v.t * 12, flip: true });
      }
    }
    c.restore();
  },
});

// The flight overlay: a map of Western Australia with the jet flying between Perth and the Pilbara.
const AUS = [[113.6, -22], [114.2, -21.8], [116.7, -20.6], [118.6, -20.3], [121, -19.5], [122.2, -18], [123.6, -16.5], [125.5, -14.5], [127.5, -14], [129, -14.9],
  [130.3, -12.4], [132.5, -11.5], [135.5, -12.2], [136.8, -12.3], [135.9, -13.8], [135.5, -15], [137.7, -16.2], [139.3, -17.4], [140.8, -17.4], [141.6, -15], [141.6, -12.6],
  [142.5, -10.7], [143.5, -14], [145.3, -15], [145.9, -17], [146.3, -19], [148.9, -20.5], [150.5, -22.5], [153.1, -25.5], [153.6, -28.6], [153.1, -31], [152, -32.8],
  [150.9, -34.4], [150, -37.5], [148.2, -37.8], [146.4, -39], [144.9, -37.9], [143.5, -38.8], [141.6, -38.3], [140, -37.6], [139.6, -36.5], [138.1, -34.2], [137.8, -33.2],
  [136.2, -34.6], [135.9, -34.8], [134.2, -32.7], [131.2, -31.5], [128.9, -31.7], [126, -32.3], [124, -33], [123.6, -33.9], [121.9, -33.8], [119.9, -34], [117.9, -35.1],
  [116.6, -35], [115.1, -34.3], [115.7, -33.3], [115.7, -31.9], [115, -30], [114.9, -29], [114, -27.5], [113.4, -26.3], [113.6, -24.5]];
const TAS = [[144.6, -40.7], [148.3, -40.9], [148, -43.2], [146, -43.6], [144.7, -41.5]];
const PERTH = [115.86, -31.95], PILBARA = [119.2, -22.3], MELBOURNE = [144.96, -37.81];

const Flight = {
  jet: null,
  start(jet) {
    this.jet = jet;
    this.t = 0;
    this.from = Game.away;   // null (home), 'pilbara' or 'melbourne'
    this.dest = Game.away ? 'home' : (jet.s.dest && jet.s.dest !== 'home' ? jet.s.dest : 'pilbara');
    this.toPilbara = this.dest === 'pilbara';
    Game.overlay = this;
    UI.configure({ dirs: 'none', action: null, roar: false, home: false });
    Sound.say({
      pilbara: 'Fly in, fly out! Miners fly from Perth up to the Pilbara. They work for two weeks, then fly home again.',
      melbourne: 'Off to Melbourne, all the way across Australia! Melbourne has the biggest tram network in the world.',
      africa: 'Off to Africa! Africa has the biggest land animals in the world: elephants!',
      antarctica: 'Off to Antarctica! It is the coldest place on Earth. Penguins live there!',
    }[this.dest] || 'Flying home to Perth.');
  },
  update(dt) {
    this.t += dt;
    if (this.t > 10) this.finish();
  },
  tap() { if (this.t > 2) this.finish(); return true; },
  close() { this.finish(); },
  finish() {
    if (Game.overlay !== this) return;
    Game.overlay = null;
    if (this.dest === 'pilbara') Pilbara.enter(this.jet);
    else if (this.dest === 'melbourne') Melbourne.enter(this.jet);
    else if (this.dest === 'africa') Africa.enter(this.jet);
    else if (this.dest === 'antarctica') Antarctica.enter(this.jet);
    else if (this.from === 'melbourne') Melbourne.leave(this.jet);
    else if (this.from === 'africa') Africa.leave(this.jet);
    else if (this.from === 'antarctica') Antarctica.leave(this.jet);
    else Pilbara.leave(this.jet);
  },
  draw(c) {
    if (this.dest === 'africa' || this.dest === 'antarctica' || this.from === 'africa' || this.from === 'antarctica') { this.drawWorldMap(c); return; }
    c.fillStyle = '#4dabf7'; c.fillRect(0, 0, W, H);
    // Gentle waves.
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 3;
    for (let i = 0; i < 14; i++) { const y = (i * 47 + this.t * 10) % H; c.beginPath(); c.moveTo((i * 97) % W, y); c.quadraticCurveTo((i * 97) % W + 20, y - 8, (i * 97) % W + 40, y); c.stroke(); }
    // The Pilbara trip shows WA up close; Melbourne needs the whole country.
    const melb = this.dest === 'melbourne' || this.from === 'melbourne';
    const k = melb ? Math.min(W / 46, H / 38) : Math.min(W / 50, H / 30) * 1.25;
    const [clo, cla] = melb ? [134, 27] : [124, 25];
    const map = ([lo, la]) => [W / 2 + (lo - clo) * k, H / 2 + (-la - cla) * k];
    const shape = (pts, fill) => { c.beginPath(); pts.forEach((p, i) => { const [x, y] = map(p); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); fillStroke(c, fill, 4); };
    shape(AUS, '#f4c27a'); shape(TAS, '#f4c27a');
    // The Pilbara's red country.
    const [px, py] = map(PILBARA);
    ell(c, px, py, 70 * k / 22.5, 44 * k / 22.5, '#d9653b', 0);
    const lab = (txt, [x, y], dy) => { c.font = `800 20px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = OUT; c.fillText(txt, x, y + dy); };
    const pe = map(PERTH);
    ell(c, pe[0], pe[1], 7, 7, '#e8262b', 3); lab('Perth', pe, 22);
    ell(c, px, py, 7, 7, '#e8262b', 3); lab('Pilbara', [px, py], -24);
    const me = map(MELBOURNE);
    if (melb) { ell(c, me[0], me[1], 7, 7, '#e8262b', 3); lab('Melbourne', me, 22); }
    // Dotted path and the jet along it.
    const there = melb ? me : [px, py];
    const [a, b] = this.dest === 'home' ? [there, pe] : [pe, there];
    c.setLineDash([8, 10]); c.strokeStyle = '#fff'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo((a[0] + b[0]) / 2 - 90, (a[1] + b[1]) / 2, b[0], b[1]); c.stroke(); c.setLineDash([]);
    const u = Math.min(1, this.t / 9), mx = (a[0] + b[0]) / 2 - 90, my = (a[1] + b[1]) / 2;
    const x = (1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * mx + u * u * b[0];
    const y = (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * my + u * u * b[1];
    const dx = 2 * (1 - u) * (mx - a[0]) + 2 * u * (b[0] - mx), dy = 2 * (1 - u) * (my - a[1]) + 2 * u * (b[1] - my);
    c.save(); c.translate(x, y); c.rotate(Math.atan2(dy, dx)); c.scale(0.26, 0.26);
    if (Math.atan2(dy, dx) > Math.PI / 2 || Math.atan2(dy, dx) < -Math.PI / 2) c.scale(1, -1);
    VEHICLE_DEFS.jet.draw(c, { s: { pitch: 0, gear: 0 }, wheel: 0, t: this.t, driver: Player, drawDriver: Vehicle.prototype.drawDriver });
    c.restore();
    bigText(c, { pilbara: 'Off to the mine!', melbourne: 'Off to Melbourne!' }[this.dest] || 'Going home!', W / 2, 60, 40, '#fff');
    if (this.t > 2) bigText(c, 'tap to land', W / 2, H - 40, 24, 'rgba(255,255,255,0.85)');
  },
  // Far trips need a bigger map: Australia, Africa and Antarctica, with the jet flying between.
  drawWorldMap(c) {
    c.fillStyle = '#339af0'; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 3;
    for (let i = 0; i < 14; i++) { const y = (i * 47 + this.t * 10) % H; c.beginPath(); c.moveTo((i * 97) % W, y); c.quadraticCurveTo((i * 97) % W + 20, y - 8, (i * 97) % W + 40, y); c.stroke(); }
    // To Africa: a flat map. To Antarctica: looking down on the South Pole, Australia at the top, so the whole
    // continent shows its real shape (the Peninsula, the Weddell and Ross Seas).
    const polar = !(this.dest === 'africa' || this.from === 'africa');
    const k = polar ? Math.min(H / 112, W / 120) : Math.min(W / 190, H / 130), cy = H * 0.68;
    const map = polar
      ? ([lo, la]) => { const r = (90 + la) * k, a = (lo - 115) * Math.PI / 180; return [W / 2 + r * Math.sin(a), cy - r * Math.cos(a)]; }
      : ([lo, la]) => [W / 2 + (lo - 72) * k, H / 2 + (-la - 22) * k];
    const shape = (pts, fill) => { c.beginPath(); pts.forEach((p, i) => { const [x, y] = map(p); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); fillStroke(c, fill, 4); };
    shape(AUS, '#f4c27a'); shape(TAS, '#f4c27a');
    if (polar) shape(ANTARCTICA_MAP, '#f8f9fa'); else shape(AFRICA_MAP, '#94d82d');
    const lab = (txt, [x, y], dy) => { c.font = `800 20px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = OUT; c.fillText(txt, x, y + dy); };
    const pe = map(PERTH), there = map(this.dest === 'africa' || this.from === 'africa' ? SERENGETI : ANTARCTIC_BASE);
    ell(c, pe[0], pe[1], 7, 7, '#e8262b', 3); lab('Perth', pe, 22);
    ell(c, there[0], there[1], 7, 7, '#e8262b', 3); lab(this.dest === 'africa' || this.from === 'africa' ? 'Africa' : 'Antarctica', there, -24);
    const [a, b] = this.dest === 'home' ? [there, pe] : [pe, there];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - 60;
    c.setLineDash([8, 10]); c.strokeStyle = '#fff'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(mx, my, b[0], b[1]); c.stroke(); c.setLineDash([]);
    const u = Math.min(1, this.t / 9);
    const x = (1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * mx + u * u * b[0], y = (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * my + u * u * b[1];
    const dx = 2 * (1 - u) * (mx - a[0]) + 2 * u * (b[0] - mx), dy = 2 * (1 - u) * (my - a[1]) + 2 * u * (b[1] - my), ang = Math.atan2(dy, dx);
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(0.24, 0.24);
    if (ang > Math.PI / 2 || ang < -Math.PI / 2) c.scale(1, -1);
    VEHICLE_DEFS.jet.draw(c, { s: { pitch: 0, gear: 0 }, wheel: 0, t: this.t, driver: Player, drawDriver: Vehicle.prototype.drawDriver });
    c.restore();
    bigText(c, { africa: 'Off to Africa!', antarctica: 'Off to Antarctica!' }[this.dest] || 'Going home!', W / 2, 60, 40, '#fff');
    if (this.t > 2) bigText(c, 'tap to land', W / 2, H - 40, 24, 'rgba(255,255,255,0.85)');
  },
};
// Rough outline of Africa, and where the jet lands there and in Antarctica (longitude, latitude).
const AFRICA_MAP = [[-17, 15], [-16, 21], [-10, 30], [-5, 36], [10, 37], [20, 32], [32, 31], [35, 22], [43, 12], [51, 12], [42, -2], [40, -15], [35, -25], [27, -34], [18, -34], [12, -17], [9, -1], [-8, 5], [-17, 15]];
// Antarctica's coast (ice shelves included), longitude and latitude, from the Peninsula round to the Ross Sea.
const ANTARCTICA_MAP = [
  [-57, -63.2], [-58, -64.5], [-61, -67], [-62, -70], [-61, -73], [-60, -75.5],   // the Peninsula's east side
  [-55, -77.5], [-45, -78.6], [-36, -78], [-30, -76.5], [-24, -74.8], [-16, -72.8],   // the Weddell Sea, Filchner front, Coats Land
  [-10, -71.2], [-4, -70.4], [3, -70.1], [10, -70.2], [16, -69.9], [22, -70.3], [28, -69.8],   // Queen Maud Land
  [33, -69.3], [37, -69.5], [40, -68.6], [44, -67.9], [48, -67], [51, -66.4], [55, -66.4],   // Lützow-Holm Bay, Enderby Land
  [59, -67.3], [63, -67.6], [67, -67.8], [69.5, -68.9], [71, -69.8], [73.5, -69.9], [75, -69.2],   // Mawson, the Amery Ice Shelf
  [77, -69.4], [80, -67.8], [84, -66.9], [88, -66.6], [92, -66.4], [95, -65.6], [99, -64.9],   // Davis, the Shackleton Ice Shelf
  [102, -65.2], [104, -66], [107, -66.5], [110.5, -66.2], [114, -66.6], [118, -66.9], [122, -66.6],   // Casey
  [127, -66.3], [132, -66.1], [136, -66.2], [140, -66.7], [144, -67.2], [148, -68.1],   // Dumont d'Urville
  [152, -68.6], [156, -69.2], [160, -69.9], [164, -70.8], [168, -71], [170.3, -71.3],   // Oates Land to Cape Adare
  [170.5, -72.4], [169, -73.6], [166, -74.5], [164, -75.8], [163, -76.9], [165, -77.7], [167, -77.9],   // Victoria Land to McMurdo
  [172, -77.9], [178, -78.2], [185, -78.6], [192, -78.4], [198, -78.4], [202, -77.8],   // the Ross Ice Shelf front
  [205, -77], [210, -76.2], [215, -75.6], [220, -75], [226, -74.2], [232, -73.8], [238, -74],   // Marie Byrd Land
  [244, -74.6], [250, -74.8], [256, -75], [260, -73.2], [264, -72.4], [268, -72.6], [274, -73.2],   // Pine Island Bay, Thurston Island
  [280, -73.3], [285, -72.8], [288, -71.2], [290, -69.4], [292, -67.6], [294, -66.2], [296, -65], [299, -63.6],   // the Bellingshausen Sea, the Peninsula's west side
];
const SERENGETI = [35, -2.5], ANTARCTIC_BASE = [110.5, -66.4];

// The mobile stairs up to a jet's front door: a little truck with a sloping staircase and a handrail.
function drawAirstairs(c) {
  rbox(c, 96, -16, 44, 12, 3, '#f8f9fa', 2);   // truck bed
  rbox(c, 126, -28, 16, 14, 3, '#ffd43b', 2);   // cab
  rbox(c, 130, -26, 9, 6, 2, '#bdf3ff', 1);
  drawWheel(c, 104, -4, 5, 0, '#adb5bd'); drawWheel(c, 132, -4, 5, 0, '#adb5bd');
  poly(c, [66, -32, 74, -32, 122, -12, 112, -12], '#dee2e6', 2);   // the staircase
  c.strokeStyle = '#868e96'; c.lineWidth = 1.5;
  for (let i = 1; i < 6; i++) { const k = i / 6; c.beginPath(); c.moveTo(lerp(70, 117, k) - 4, lerp(-32, -12, k)); c.lineTo(lerp(70, 117, k) + 4, lerp(-32, -12, k)); c.stroke(); }
  c.strokeStyle = '#ffd43b'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(70, -44); c.lineTo(118, -24); c.stroke();   // handrail
  limb(c, [70, -44, 70, -32], 2, '#ffd43b', 0); limb(c, [118, -24, 118, -12], 2, '#ffd43b', 0);
}

// Airports: a terminal building (with a look for each place), a control tower, and runway markings.
const AIRPORT_PROPS = new Set(['terminal', 'tower2', 'runway']);
function drawAirportProp(c, p, sx, sy) {
  const t = Game.t;
  if (p.type === 'runway') {
    const w = (p.x1 - p.x) * TS;
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let x = 40; x < w - 20; x += 64) c.fillRect(sx + x, sy + 12, 34, 5);   // dashed centre line
    for (let i = 0; i < 4; i++) c.fillRect(sx + 4, sy + 4 + i * 6, 22, 3);   // threshold stripes
    return;
  }
  if (p.type === 'tower2') {
    rbox(c, sx - 12, sy - 210, 24, 210, 4, '#ced4da', 3);
    for (let y = sy - 190; y < sy - 10; y += 30) { c.fillStyle = '#adb5bd'; c.fillRect(sx - 10, y, 20, 4); }
    rbox(c, sx - 34, sy - 250, 68, 40, 8, '#bdf3ff', 3);
    for (let i = 1; i < 4; i++) limb(c, [sx - 34 + i * 17, sy - 250, sx - 34 + i * 17, sy - 210], 2, '#495057', 0);
    rbox(c, sx - 40, sy - 258, 80, 10, 4, '#495057', 3);
    const r = Math.sin(t * 3);
    limb(c, [sx, sy - 258, sx, sy - 274], 3, '#868e96');
    ell(c, sx, sy - 278, 4 + Math.abs(r) * 14, 5, '#f8f9fa', 2);   // turning radar
    ell(c, sx + 26, sy - 262, 3, 3, Math.floor(t * 2) % 2 ? '#ff6b6b' : '#c92a2a', 0);
    return;
  }
  // The terminal.
  const w = p.w * TS, x0 = sx - w / 2, style = p.style;
  if (style === 'africa') {
    rbox(c, x0, sy - 90, w, 90, 4, '#c69c6d', 3);   // wooden walls
    for (let x = x0 + 12; x < x0 + w; x += 16) limb(c, [x, sy - 88, x, sy - 2], 1.5, 'rgba(90,60,30,0.35)', 0);
    poly(c, [x0 - 24, sy - 86, sx, sy - 170, x0 + w + 24, sy - 86], '#d4a24c', 3);   // thatched roof
    c.strokeStyle = 'rgba(120,80,20,0.5)'; c.lineWidth = 2;
    for (let i = 1; i < 10; i++) { const k = i / 10; c.beginPath(); c.moveTo(lerp(x0 - 24, sx, k), lerp(sy - 86, sy - 170, k)); c.lineTo(lerp(x0 - 24, x0 + w + 24, k), sy - 86); c.stroke(); }
    rbox(c, x0 - 14, sy - 10, w + 28, 10, 2, '#8a5a2b', 2);   // deck
  } else if (style === 'melbourne') {
    rbox(c, x0, sy - 100, w, 100, 6, '#a5d8ff', 3);   // glass walls
    for (let x = x0 + 18; x < x0 + w; x += 22) limb(c, [x, sy - 98, x, sy - 2], 2, '#4dabf7', 0);
    c.beginPath(); c.moveTo(x0 - 16, sy - 96); c.quadraticCurveTo(sx, sy - 150, x0 + w + 16, sy - 96); c.closePath(); fillStroke(c, '#f8f9fa', 3);   // curved roof
  } else if (style === 'antarctica') {
    for (const dx of [-0.35, 0, 0.35]) limb(c, [sx + dx * w, sy, sx + dx * w, sy - 24], 6, '#495057');   // on stilts
    rbox(c, x0, sy - 110, w, 86, 8, '#e03131', 3);
    c.beginPath(); c.moveTo(x0 - 6, sy - 106); c.quadraticCurveTo(sx, sy - 160, x0 + w + 6, sy - 106); c.closePath(); fillStroke(c, '#f1f3f5', 3);   // rounded hangar roof
  } else {   // Pilbara: corrugated iron in red-dust colours
    rbox(c, x0, sy - 86, w, 86, 3, '#e3b18c', 3);
    for (let x = x0 + 6; x < x0 + w; x += 8) limb(c, [x, sy - 84, x, sy - 2], 1.5, 'rgba(140,70,40,0.35)', 0);
    poly(c, [x0 - 14, sy - 84, x0 + w + 14, sy - 96, x0 + w + 14, sy - 84], '#adb5bd', 3);
  }
  // Doors, windows, a sign to read and a little flag.
  const top = style === 'antarctica' ? sy - 110 : style === 'melbourne' ? sy - 100 : sy - 90;
  rbox(c, sx - 16, (style === 'antarctica' ? sy - 24 : sy) - 50, 32, 50, 4, '#495057', 3);
  if (style !== 'melbourne') for (const dx of [-w * 0.32, w * 0.32]) rbox(c, sx + dx - 16, top + 22, 32, 24, 4, '#bdf3ff', 3);
  rbox(c, sx - 52, top - 64, 104, 34, 8, '#fff', 3);
  bigText(c, p.word, sx, top - 46, 24, OUT);
  limb(c, [x0 + w - 10, top, x0 + w - 10, top - 70], 3, '#868e96');
  const wv = Math.sin(t * 4) * 3;
  poly(c, [x0 + w - 8, top - 70, x0 + w + 22, top - 66 + wv, x0 + w + 22, top - 50 + wv, x0 + w - 8, top - 54], p.flag || '#1c7ed6', 2);
}

// Boarding the jet at home: two big pictures to pick where to fly.
const JetPick = {
  jet: null, sel: 0, t: 0,
  DESTS: [{ key: 'pilbara', icon: '⛏️', word: 'MINE', col: '#d9653b' }, { key: 'melbourne', icon: '🚋', word: 'CITY', col: '#2b8a3e' },
    { key: 'africa', icon: '🦁', word: 'AFRICA', col: '#f59f00' }, { key: 'antarctica', icon: '🐧', word: 'ICE', col: '#74c0fc' }],
  open(jet) { this.jet = jet; this.t = 0; this.sel = 0; this.ui = false; Game.overlay = this; },
  cells() { const n = this.DESTS.length, w = 210, gap = 18, x0 = W / 2 - (n * w + (n - 1) * gap) / 2; return this.DESTS.map((d, i) => ({ d, x: x0 + i * (w + gap), y: H / 2 - 120, w, h: 240 })); },
  update(dt) {
    this.t += dt;
    if (!this.ui) { this.ui = true; UI.configure({ dirs: 'lr', action: '✅', roar: false, home: true, enter: false, whistle: false, palette: false }); }
    const n = this.DESTS.length;
    if (Input.pressed.left || Input.pressed.right) { this.sel = (this.sel + (Input.pressed.right ? 1 : n - 1)) % n; Sound.click(); }
    if ((Input.pressed.action || Input.pressed.enter) && this.t > 0.2) this.pick(this.DESTS[this.sel].key);
  },
  tap(x, y) {
    const cell = this.cells().find(c => x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h);
    if (cell) this.pick(cell.d.key);
    return true;
  },
  pick(key) {
    Game.overlay = null;
    this.jet.s.dest = key;
    VEHICLE_DEFS.jet.board(this.jet);
    Game.configurePlay();
    Sound.collect();
  },
  // Changed your mind: get off the plane.
  close() { Game.overlay = null; if (Player.vehicle === this.jet) Vehicles.exit(Player); Game.configurePlay(); },
  draw(c) {
    c.fillStyle = 'rgba(20,30,50,0.7)'; c.fillRect(0, 0, W, H);
    bigText(c, '✈️ Where to?', W / 2, 70, 40, '#fff');
    this.cells().forEach((cell, i) => {
      const on = i === this.sel, bob = on ? Math.sin(this.t * 5) * 4 : 0;
      rbox(c, cell.x, cell.y + bob, cell.w, cell.h, 24, on ? '#fff3bf' : '#fff', on ? 7 : 4);
      rbox(c, cell.x + 16, cell.y + 16 + bob, cell.w - 32, 140, 18, cell.d.col, 3);
      c.font = `84px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(cell.d.icon, cell.x + cell.w / 2, cell.y + 88 + bob);
      bigText(c, cell.d.word, cell.x + cell.w / 2, cell.y + 200 + bob, cell.d.word.length > 4 ? 36 : 44, '#ffd43b');
    });
  },
};

// ---------- Blast hole drill ----------
defVehicle('blastrig', {
  name: 'Blast hole drill', iconScale: 0.45, say: 'Blast hole drill!', icon: '🛠️', w: 96, h: 70, speed: 150, unlock: 0, noSave: true, exhaust: [-30, -64],
  init(v) { Object.assign(v.s, { drill: 0, held: false, sayT: 0 }); },
  col(v) { return Math.floor(v.frontX(14) / TS); },
  act(v, dt, inp) {
    const s = v.s;
    s.sayT -= dt;
    if (!inp.action) { s.held = false; s.drill = Math.max(0, s.drill - dt * 2); }
    else if (!s.held && Math.abs(v.body.vx) < 30 && v.body.onGround) {
      const tx = this.col(v), ty = World.groundBelow(tx, v.feetRow() - 2);
      const id = World.get(tx, ty);
      const inPit = Game.away === 'pilbara' && tx >= PIL.PIT[0] && tx < PIL.PIT[1];
      if (!inPit || !(id === T.IRONORE || id === T.WASTE || id === T.REDDIRT)) {
        if (s.sayT <= 0) { s.sayT = 3; Sound.bonk(); Sound.say('Drive down into the pit and drill the dark red rock.'); }
        s.held = true;
      } else {
        s.drill += dt;
        if (Math.random() < 0.4) Sound.noise(0.05, 0.08, 'bandpass', 1100);
        if (Math.random() < 0.5) Fx.add({ x: tx * TS + 16 + rand(-12, 12), y: ty * TS, vx: rand(-80, 80), vy: rand(-140, -60), life: 0.6, r: 6, color: pick(['#c4532a', '#7a2e22', '#e9c4a6']), shape: 'grow' });
        if (s.drill >= 1.6) { s.drill = 0; s.held = true; Mine.addHole(tx, ty); }
      }
    }
    s.slow = s.drill > 0 ? 0 : 1;
    s.spin = (s.spin || 0) + (s.drill > 0 ? dt * 20 : 0);
  },
  draw(c, v) {
    const s = v.s;
    drawTracks(c, -46, 42, 0, 22, v.wheel);
    rbox(c, -44, -50, 66, 30, 8, '#fab005');
    drawStack(c, -30, -48, 14);
    cabWindow(c, v, -38, -86, 36, 36, 9, [-18, -50, 0.46]);
    rbox(c, -42, -92, 44, 9, 4, '#fab005');
    // Tall mast at the front with the drill rod going down into the hole.
    rbox(c, 26, -170, 18, 152, 4, '#fab005');
    c.strokeStyle = '#e67700'; c.lineWidth = 2;
    for (let y = -166; y < -26; y += 14) { c.beginPath(); c.moveTo(28, y); c.lineTo(42, y + 12); c.stroke(); }
    const d = (s.drill || 0) / 1.6;
    rbox(c, 31, -170 + d * 130, 8, 50 + d * 50, 2, '#9aa0aa', 2);
    rbox(c, 24, -176 + d * 130, 22, 12, 3, '#495057', 3);   // rotary head slides down the mast
    if (d > 0) { c.save(); c.translate(35, 2 + d * 30); c.rotate(s.spin || 0); poly(c, [-8, 0, 8, 0, 0, 12], '#c9cdd4', 2); c.restore(); }
  },
});

// ---------- Haul truck and the dump truck's shared tipping ----------
function truckTip(v, dt, inp) {
  const s = v.s;
  if (inp.actionP && !s.tipping) {
    if (s.load > 0) { s.tipping = true; Sound.tone(150, 0.6, 'sawtooth', 0.06, 90); }
    else { Sound.bonk(); }
  }
  if (s.tipping) {
    s.tip = Math.min(1, s.tip + dt * 1.6);
    if (s.tip >= 1 && s.load > 0) {
      if (typeof Mine !== 'undefined' && Mine.hopperNear(v)) Mine.toHopper(s.ore || 0, v);
      else if (typeof Mine !== 'undefined' && Mine.stockNear(v)) Mine.toStock(s.ore || 0, v);
      else {
        const back = Math.floor((v.body.x - v.facing * (v.body.w / 2 + 6)) / TS);
        const cols = [back, back - v.facing, back - 2 * v.facing];
        const row = v.feetRow() - 6;
        const dirt = Game.away === 'pilbara' ? T.REDDIRT : T.DIRT;
        let k = 0, ore = s.ore || 0;
        while (s.load > 0 && k < 40) { dropTileInColumn(cols[k % 3], ore > 0 ? T.BROKENORE : dirt, row); ore--; s.load--; k++; }
        Sound.dig(); Sound.place();
        Fx.burst(v.body.x - v.facing * v.body.w * 0.6, v.body.y - 20, 14, { speed: 160, up: 50, g: 500, life: 0.7, r: 6, color: ['#a0662e', '#8a5524'], shape: 'rect' });
      }
      s.load = 0; s.ore = 0;
    }
    if (s.load === 0 && s.tip >= 1) s.tipping = false;
  } else s.tip = Math.max(0, s.tip - dt * 1.2);
  s.slow = s.tip > 0 ? 0.3 : 1;
}

defVehicle('haultruck', {
  name: 'Haul truck', iconScale: 0.36, say: 'Giant haul truck!', icon: '⤵️', w: 170, h: 110, speed: 210, accel: 2, unlock: 0, noSave: true,
  hauls: true, cap: 18, exhaust: [10, -128], look: 200, color: '#fab005', trim: '#e67700',
  init(v) { Object.assign(v.s, { load: 0, ore: 0, tip: 0, tipping: false }); },
  act(v, dt, inp) { truckTip(v, dt, inp); },
  draw(c, v) {
    const s = v.s, col = this.color, trim = this.trim;
    rbox(c, -82, -52, 164, 20, 6, '#495057', 4);
    // Huge tray, hinged at the back.
    c.save(); c.translate(-84, -50); c.rotate(-(s.tip || 0) * 0.75);
    poly(c, [0, 0, 112, 0, 124, -48, 112, -58, -6, -58], col, 4);
    const fill = Math.min(1, (s.load || 0) / this.cap);
    if (fill > 0 && s.ore) {   // a heap of big rocks
      const n = 2 + Math.round(fill * 5);
      for (let i = 0; i < n; i++) drawBoulder(c, 14 + (i * 37) % 90, -60 - (i > 3 ? 14 : 0) - (i % 2) * 6, 11 + (i % 3) * 3, i + 1);
    } else if (fill > 0) ell(c, 58, -58, 54 * Math.max(0.5, fill), 18 * fill + 4, '#c4532a', 3);
    c.fillStyle = trim; c.fillRect(10, -40, 96, 5); c.fillRect(10, -22, 96, 5);
    c.restore();
    drawRam(c, 10, -50, 10 - Math.sin((s.tip || 0) * 0.75) * 60, -56 - (s.tip || 0) * 50);
    // Cab perched up top with a ladder: real ones are as tall as a house.
    rbox(c, 34, -96, 54, 46, 6, col);
    cabWindow(c, v, 48, -126, 34, 30, 6, [58, -96, 0.42]);
    rbox(c, 30, -132, 62, 8, 3, col, 3);
    for (let i = 0; i < 4; i++) limb(c, [82, -48 + i * -12, 92, -48 + i * -12], 2, '#343a40', 0);
    limb(c, [82, -96, 82, -48], 2, '#343a40', 0); limb(c, [92, -96, 92, -48], 2, '#343a40', 0);
    drawStack(c, 10, -96, 22);
    drawHeadlight(c, 86, -70);
    // Tyres taller than a dino.
    drawWheel(c, -50, -24, 26, v.wheel, col); drawWheel(c, 54, -24, 26, v.wheel, col);
  },
});

// The Mine Boss reward: a golden haul truck to drive at home.
defVehicle('goldtruck', Object.assign({}, VEHICLE_DEFS.haultruck, {
  name: 'Golden haul truck', say: 'The golden haul truck!', noSave: false, special: 'Fill a ship at the Pilbara mine',
  color: '#ffd43b', trim: '#f08c00',
}));

// ---------- Explosives truck ----------
// Park over a drilled hole and hold the button: the hose pumps explosives down into it.
defVehicle('chargetruck', {
  name: 'Explosives truck', iconScale: 0.45, say: 'Explosives truck!', icon: '🧨', w: 120, h: 70, speed: 200, unlock: 0, noSave: true, exhaust: [30, -76],
  init(v) { Object.assign(v.s, { fill: 0, hose: 0, held: false }); },
  act(v, dt, inp) {
    const s = v.s;
    const hole = Game.away === 'pilbara' ? Mine.holeNear(v.frontX(20)) : null;
    if (!inp.action) { s.held = false; s.fill = 0; }
    else if (!s.held) {
      if (!hole || Math.abs(v.body.vx) > 30) { if (inp.actionP) Sound.bonk(); s.held = true; }
      else {
        s.fill += dt;
        if (Math.random() < 0.3) Sound.noise(0.06, 0.06, 'bandpass', 600);
        if (s.fill >= 1.2) { s.fill = 0; s.held = true; Mine.charge(hole); }
      }
    }
    s.hose = lerp(s.hose, s.fill > 0 ? 1 : 0, Math.min(1, dt * 6));
    s.slow = s.fill > 0 ? 0 : 1;
  },
  draw(c, v) {
    const s = v.s;
    rbox(c, -60, -30, 120, 14, 5, '#495057', 4);
    // Tank with warning stripes, cab at the front.
    rbox(c, -58, -74, 76, 46, 10, '#f8f9fa');
    c.fillStyle = '#e64980'; c.fillRect(-56, -60, 72, 8); c.fillRect(-56, -44, 72, 4);
    rbox(c, -16, -92, 22, 10, 3, '#e64980', 3);
    rbox(c, 22, -70, 38, 42, 7, '#e64980');
    cabWindow(c, v, 28, -66, 26, 22, 6, [34, -36, 0.38]);
    drawHeadlight(c, 58, -40);
    // Hose reel, and the hose down into the hole while filling.
    ell(c, -40, -40, 9, 9, '#343a40', 3);
    if (s.hose > 0.05) { c.strokeStyle = '#343a40'; c.lineWidth = 5; c.beginPath(); c.moveTo(60, -36); c.quadraticCurveTo(84, -30, 84, -30 + s.hose * 40); c.stroke(); }
    drawWheel(c, -36, -12, 14, v.wheel); drawWheel(c, 36, -12, 14, v.wheel);
  },
});

// ---------- Ore train ----------
defVehicle('oretrain', {
  name: 'Ore train', iconScale: 0.3, iconX: 50, say: 'The ore train!', icon: '⤵️', w: 130, h: 86, mover: 'rail', speed: 320, horn: 'boat', unlock: 0, back: true, look: 260, noSave: true,
  init(v) { v.s.ore = [0, 0, 0]; },
  canExit() { return true; },
  move(v, dt, inp, dir) {
    const b = v.body;
    b.vx = lerp(b.vx, dir * this.speed, Math.min(1, dt * (dir ? 0.7 : 1.4)));
    if (dir) v.facing = dir;
    const lo = (PIL.TRACK[0] + 6) * TS, hi = (PIL.TRACK[1] - 4) * TS;
    b.x = clamp(b.x + b.vx * dt, lo, hi);
    if (b.x === lo || b.x === hi) b.vx = 0;
    b.y = TRACK_Y - 6;
    v.wheel += b.vx * dt / 14;
    if (Math.abs(b.vx) > 40 && Math.random() < 0.15) Fx.add({ x: b.x + v.facing * 20, y: b.y - 92, vx: -b.vx * 0.2, vy: rand(-40, -20), life: 1, r: 6, color: 'rgba(90,90,100,0.4)', shape: 'grow' });
  },
  act(v, dt, inp) {
    if (inp.actionP && Game.away === 'pilbara') Mine.trainDump(v);   // tip the wagons (the horn is on 📢)
    Mine.updateTrain(v, dt);
  },
  draw(c, v) {
    const s = v.s;
    for (let k = 1; k <= 3; k++) {
      const ox = -k * 124;
      const tipped = s.tipShow > 0 && s.tipWagon === k - 1;
      c.save(); c.translate(ox, -46); if (tipped) c.rotate(Math.sin(s.tipShow * Math.PI) * 0.9);
      poly(c, [-54, -36, 54, -36, 46, 22, -46, 22], '#c92a2a', 4);
      c.fillStyle = '#a61e1e'; for (let i = 0; i < 4; i++) c.fillRect(-44 + i * 24, -28, 4, 46);
      const f = (s.ore ? s.ore[k - 1] : 0) / Mine.CAP;
      if (f > 0 && !tipped) ell(c, 0, -36, 50 * Math.max(0.4, f), 6 + 16 * f, '#7a2e22', 3);
      c.restore();
      drawWheel(c, ox - 34, -12, 12, v.wheel); drawWheel(c, ox + 34, -12, 12, v.wheel);
      limb(c, [ox + 54, -26, ox + 70, -26], 4, '#555');
    }
    // Big diesel locomotive.
    rbox(c, -64, -84, 128, 64, 6, '#ff922b');
    c.fillStyle = '#1c4e80'; c.fillRect(-60, -48, 120, 10);
    cabWindow(c, v, 20, -80, 36, 26, 5, [36, -46, 0.4]);
    rbox(c, -50, -100, 50, 16, 4, '#495057', 3);
    drawHeadlight(c, 62, -66);
    for (const wx of [-42, -16, 18, 44]) drawWheel(c, wx, -14, 12, v.wheel, '#ffd43b');
  },
});

// ---------- Ship loader ----------
const LOADER_BOOM = 19 * TS;
defVehicle('shiploader', {
  name: 'Ship loader', iconScale: 0.3, say: 'Ship loader!', icon: '⬇️', w: 90, h: 80, speed: 110, unlock: 0, look: 380, noSave: true, horn: 'boat',
  init(v) { v.s.sayT = 0; v.s.pour = 0; },
  tipX(v) { return v.body.x + LOADER_BOOM; },
  move(v, dt, inp, dir) {
    const b = v.body;
    b.vx = lerp(b.vx, dir * this.speed, Math.min(1, dt * 3));
    v.facing = 1;
    b.x = clamp(b.x + b.vx * dt, (PIL.WHARF[0] + 2) * TS + 16, (PIL.WHARF[1] - 1) * TS + 16);
    b.y = SURF * TS - 0.01;
    v.wheel += b.vx * dt / 10;
  },
  act(v, dt, inp) {
    const s = v.s;
    s.sayT -= dt;
    s.pour = 0;
    if (!inp.action) return;
    const i = Mine.holdUnder(this.tipX(v));
    if (Mine.ship.state !== 'berth') return;
    if (Mine.port <= 0) { if (s.sayT <= 0) { s.sayT = 4; Sound.bonk(); Sound.say('No ore at the port yet. Bring it on the train!'); } return; }
    if (i < 0) { if (s.sayT <= 0) { s.sayT = 3; Sound.say('Move along until the chute is over a hatch on the ship.'); } return; }
    if (Mine.pour(i, dt)) s.pour = 1;
  },
  draw(c, v) {
    const s = v.s;
    // Rail-mounted gantry with a long boom out over the ship.
    for (const lx of [-36, 36]) { limb(c, [lx, -8, lx * 0.5, -150], 8, '#ffd43b'); drawWheel(c, lx, -8, 9, v.wheel); }
    rbox(c, -44, -190, 88, 44, 6, '#ffd43b');
    cabWindow(c, v, -30, -184, 34, 30, 6, [-16, -154, 0.4]);
    const L = LOADER_BOOM;
    limb(c, [20, -170, L, -150], 12, '#ffd43b');
    c.strokeStyle = '#e8a400'; c.lineWidth = 2;
    for (let x = 40; x < L - 10; x += 26) { c.beginPath(); c.moveTo(x, -175 + (x / L) * 20); c.lineTo(x + 13, -160 + (x / L) * 20); c.stroke(); }
    limb(c, [0, -190, 0, -230, L * 0.6, -160], 3, '#495057', 0);   // stay cable
    // Chute at the end of the boom.
    rbox(c, L - 12, -150, 24, 40, 4, '#495057', 3);
    if (s.pour) for (let i = 0; i < 4; i++) ell(c, L + rand(-6, 6), -100 + ((Game.t * 260 + i * 22) % 80), 6, 5, '#7a2e22', 2);
  },
});
