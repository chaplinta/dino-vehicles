// The Pilbara: an iron ore mine in the red outback of Western Australia. The dino flies in on
// the FIFO jet, puts on hi-vis, then drills, blasts, digs, hauls, trains it to port and loads a ship.
const PIL = {
  W: 344,                   // open columns; past that is a wall
  STRIP: [2, 33],           // camp airstrip
  PIT: [40, 124],           // open pit (ramps down 40-64, floor 64-100, ramps up 100-124)
  FLOOR: SURF + 12,         // pit floor row
  DET: 129,                 // blast detonator (safe, outside the pit)
  HOPPER: 136,              // haul trucks tip in here
  OPF: 143,                 // ore processing facility: crusher and screens
  STOCK: 152,               // stockpile after the crusher
  LOADOUT: 166,             // train loads under here
  TRACK: [156, 300],        // ore railway
  DUMPER: 290,              // car dumper at the port
  PORTSTOCK: 296,           // port stockpile
  WHARF: [298, 312],
  SHIP: 327,                // ship's middle
  HOLDS: [320, 325, 330],   // ship's holds
};

function pitDepth(x) {
  const [a, b] = PIL.PIT;
  if (x < a || x >= b) return 0;
  if (x < a + 24) return Math.floor((x - a) / 2);
  if (x >= b - 24) return Math.floor((b - x) / 2);
  return 12;
}

function generatePilbara(world, seed) {
  const rng = mulberry32(seed + 311);
  const Wt = world.w, Ht = world.h, surf = world.surf;
  world.props = [];
  for (let x = 0; x < Wt; x++) {
    let h = SURF + pitDepth(x);
    if (x >= PIL.WHARF[1]) h = SURF + 11;   // sea floor
    surf[x] = h;
    for (let y = 0; y < Ht; y++) {
      let id = T.AIR;
      if (x === 0 || x >= PIL.W || y >= Ht - 2) id = T.BEDROCK;
      else if (x >= PIL.WHARF[1] && y >= SEA_LEVEL && y < h) id = T.WATER;
      else if (y >= h) {
        const ore = x >= 48 && x < 116 && y >= SURF + 5 && y < SURF + 24;
        if (ore) id = T.IRONORE;
        else if (y < h + 4 && y < SURF + 5) id = T.REDDIRT;
        else id = T.WASTE;
        if (x >= PIL.WHARF[1] && y < h + 2) id = T.SAND;
      }
      world.t[y * Wt + x] = id;
    }
  }
  const put = (x, y, id) => { world.t[y * Wt + x] = id; };
  // Airstrip, haul road surface and wharf.
  for (let x = PIL.STRIP[0]; x < PIL.STRIP[1]; x++) put(x, SURF, T.ROAD);
  for (let x = PIL.WHARF[0]; x < PIL.WHARF[1]; x++) { put(x, SURF, T.CONCRETE); put(x, SURF + 1, T.CONCRETE); }
  // Spinifex dotted over the plains (not on roads, the pit or the railway yards).
  for (let x = 2; x < PIL.WHARF[0] - 2; x++) {
    const free = (x > PIL.STRIP[1] && x < PIL.PIT[0] - 1) || (x > 176 && x < 284 && x % 3 !== 0);
    if (free && rng() < 0.35) put(x, SURF - 1, T.SPINIFEX);
  }
  world.genSurf = Int16Array.from(surf);
  for (const [x, text] of [[30, 'MINE'], [42, 'ROCK'], [125, 'BANG'], [132, 'DUMP'], [174, 'ORE'], [286, 'TIP'], [300, 'SHIP']]) addLabel(world, x, text);
  const P = world.props;
  P.push({ type: 'donga', x: 35.5, y: SURF }, { type: 'windsock', x: 32, y: SURF });
  // The airport: a terminal, a control tower and the runway, well clear of the wall.
  P.push({ type: 'terminal', x: 7.5, y: SURF, w: 9, style: 'pilbara', word: 'FIFO', flag: '#e8590c' }, { type: 'tower2', x: 14.5, y: SURF }, { type: 'runway', x: 16, x1: 31, y: SURF });

  P.push({ type: 'pilsign', x: 37, y: SURF });
  P.push({ type: 'detonator', x: PIL.DET + 0.5, y: SURF });
  P.push({ type: 'opf', x: PIL.HOPPER, y: SURF });
  P.push({ type: 'loadout', x: PIL.LOADOUT, y: SURF });
  for (const tx of [196, 231, 268]) P.push({ type: 'termite', x: tx + 0.5, y: SURF, h: 50 + rng() * 40 });
  P.push({ type: 'dumper', x: PIL.DUMPER, y: SURF });
  P.push({ type: 'ship', x: PIL.SHIP, y: SEA_LEVEL });
}

// Ore railway along the ground from the mine to the port.
function drawOreTrack(c, camX, camY) {
  const y = TRACK_Y - camY;
  if (y < -40 || y > Game.viewH + 300) return;
  const xa = Math.max(camX, PIL.TRACK[0] * TS), xb = Math.min(camX + Game.viewW, PIL.TRACK[1] * TS);
  if (xb <= xa) return;
  c.fillStyle = '#5b3a24';
  for (let x = Math.floor(xa / 24) * 24; x < xb; x += 24) c.fillRect(x - camX, y - 6, 14, 6);
  c.fillStyle = '#5b6170'; c.fillRect(xa - camX, y - 11, xb - xa, 5);
}

const Pilbara = {
  visits: 0,
  enter(jet) {
    Away.go('pilbara', generatePilbara, { limitW: PIL.W });
    Mine.reset();
    Vehicles.list = [jet];
    const sp = (kind, tx, f) => { const v = Vehicles.spawnAtGround(kind, tx, f); return v; };
    sp('blastrig', 46, 1);
    sp('chargetruck', 30, 1);
    sp('digger', 60, 1);
    sp('haultruck', 104, -1);
    const tr = Vehicles.spawn('oretrain', (PIL.LOADOUT + 4) * TS, TRACK_Y - 6, 1);
    tr.facing = -1;
    sp('shiploader', 304, 1);
    // Miners about the place, all in hi-vis.
    NPCs.list = [];
    const g = tx => World.groundBelow(tx, World.genSurf[tx] - 3) * TS - 0.01;
    for (const [tx, type] of [[20, 'tri'], [60, 'iguano'], [126, 'stego'], [150, 'raptor'], [220, 'carno'], [294, 'ankylo']]) NPCs.add({ x: tx * TS + 16, y: g(tx), type, range: 4 * TS });
    NPCs.worker('ute', 36, 'tri', routeScript([36, 150]));   // site ute along the plain
    // Land on the camp strip.
    jet.facing = 1;
    VEHICLE_DEFS.jet.landAt(jet, 24);
    Game.overlay = null;
    Game.snapCamera();
    Game.configurePlay();
  },
  landed() {
    this.visits++;
    Game.celebrate('The Pilbara!', this.visits === 1
      ? 'Welcome to the Pilbara! Put on your hi-vis and hard hat. Time to mine some iron ore!'
      : 'Back on site in the Pilbara!');
    if (this.visits === 1) { Game.addStars(3); Game.popupStar(Player.cx, Player.cy - 120); }
    setTimeout(() => { if (Game.away === 'pilbara') Mine.sayStep(true); }, 5200);
  },
  leave(jet) {
    Away.home();
    Vehicles.spawnMissing();   // a Mine Boss's golden truck turns up at home
    if (jet) {
      if (!Vehicles.list.includes(jet)) Vehicles.list.push(jet);
      Vehicles.list = Vehicles.list.filter(v => v === jet || v.kind !== 'jet');
      jet.facing = -1;
      VEHICLE_DEFS.jet.landAt(jet, 86);
    }
    Game.overlay = null;
    Game.snapCamera();
    Game.configurePlay();
  },
};

// ---------- The mine: what's been done and what to do next ----------
const MINE_STEPS = [
  { key: 'drill', icon: '🛠️', say: 'Step one: drive the drill rig into the pit and hold the button to drill blast holes in the rock.' },
  { key: 'charge', icon: '🧨', say: 'Next: drive the explosives truck to each hole and hold the button to fill it with explosives.' },
  { key: 'blast', icon: '💥', say: 'Step two: go to the red blast button and set off the blast!' },
  { key: 'dig', icon: '🦖', say: 'Step three: use the digger to scoop up the broken ore and load the big haul truck.' },
  { key: 'haul', icon: '🚚', say: 'Step four: drive the haul truck up out of the pit and tip the big rocks into the crusher.' },
  { key: 'crush', icon: '⚙️', say: 'Step five: watch the crusher smash the big rocks into little rocks, or go into the plant and run it yourself!' },
  { key: 'train', icon: '🚂', say: 'Step six: drive the ore train under the loader to fill it, then take it to the port.' },
  { key: 'ship', icon: '🚢', say: 'Step seven: use the ship loader to pour the ore into the ship!' },
];
const MINE_FACTS = {
  drill: 'Blast hole drills make deep holes. Then the holes are filled with explosives.',
  blast: 'Blasting breaks up the hard rock so the diggers can scoop it up.',
  dig: 'Real mining diggers can lift as much as four cars in one scoop!',
  crush: 'A jaw crusher squeezes big rocks between two steel jaws until they break into little ones.',
  haul: 'Real haul trucks are as tall as a house. Their tyres are taller than a grown up!',
  train: 'Pilbara ore trains are the longest in the world. Some are over two kilometres long!',
  ship: 'The ship takes the iron ore across the sea, where it is made into steel.',
};

const Mine = {
  stock: 0, port: 0, holes: [], sticks: [], feed: 0, crushK: -1, broken: 0, step: 'drill', scanT: 0, blastT: -1, shake: 0,
  ship: { fill: [0, 0, 0], state: 'berth', t: 0, dx: 0 },
  CAP: 6,   // ore in each wagon and each ship hold
  reset() {
    this.stock = 0; this.port = 0; this.holes = []; this.sticks = []; this.feed = 0; this.crushK = -1; this.broken = 0; this.blastT = -1; this.shake = 0;
    this.ship = { fill: [0, 0, 0], state: 'berth', t: 0, dx: 0 };
    this.step = 'drill'; this.said = null; this.scanT = 0; this.crushT = 0;
  },
  vehicle(kind) { return Vehicles.list.find(v => v.kind === kind); },
  train() { return this.vehicle('oretrain'); },
  haulers() { return Vehicles.list.filter(v => v.def.hauls); },

  // Count broken ore lying around the pit (for "what next").
  scan() {
    let n = 0;
    for (let x = PIL.PIT[0] - 4; x < PIL.HOPPER + 4; x++) for (let y = SURF - 8; y < SURF + 30; y++) if (World.get(x, y) === T.BROKENORE) n++;
    this.broken = n;
  },
  currentStep() {
    const tr = this.train();
    if (this.ship.state !== 'berth') return 'ship';
    if (this.port > 0) return 'ship';
    if (this.feed > 0 || this.crushK >= 0) return 'crush';
    if (tr && tr.s.ore.some(o => o > 0)) return 'train';
    if (this.stock > 0) return 'train';
    if (this.haulers().some(h => h.s.ore > 0)) return 'haul';
    const dg = this.vehicle('digger');
    if (this.broken > 0 || (dg && dg.s.load.length)) return 'dig';
    if (this.holes.some(h => h.charged)) return 'blast';
    if (this.holes.length) return 'charge';
    return 'drill';
  },
  sayStep(force) {
    const st = MINE_STEPS.find(s => s.key === this.step);
    if (force || this.said !== this.step) { this.said = this.step; Sound.say(st.say); }
  },

  update(dt) {
    this.scanT -= dt;
    if (this.scanT <= 0) { this.scanT = 0.5; this.scan(); }
    const step = this.currentStep();
    if (step !== this.step) {
      this.step = step;
      setTimeout(() => { if (Game.away === 'pilbara' && this.step === step) this.sayStep(); }, 1800);
    }
    this.shake = Math.max(0, this.shake - dt);
    this.crushT = Math.max(0, (this.crushT || 0) - dt);
    this.updateCrusher(dt);
    if (this.blastT >= 0) this.updateBlast(dt);
    this.updateShip(dt);
    this.sticks = this.sticks.filter(s => World.get(s.x, s.y) === T.DYNAMITE);
    // Enter button at the blast button, or anywhere once you've laid dynamite: a 💥 plunger.
    if (!Player.vehicle && !Game.overlay && !Vehicles.nearest(Player.body.x, Player.body.y - 28, 120, v => !v.driver)) {
      const det = this.nearDetonator();
      if (det || (this.sticks.length && this.blastT < 0)) { UI.setEnter(true, '💥'); if (Input.pressed.enter) this.blast(); }
      else if (this.nearPlant()) { UI.setEnter(true, '⚙️'); if (Input.pressed.enter) Plant.open(); }
    }
  },
  nearPlant() { return Math.abs(Player.body.x - (PIL.OPF * TS + 16)) < 3 * TS && Math.abs(Player.body.y - SURF * TS) < 3 * TS; },
  nearDetonator() {
    return World.props.find(p => p.type === 'detonator' && Math.abs(p.x * TS - Player.body.x) < 110 && Math.abs(p.y * TS - Player.body.y) < 90);
  },

  // ---------- Drilling and blasting ----------
  addHole(tx, ty) {
    if (this.holes.some(h => Math.abs(h.x - tx) < 2)) { Sound.bonk(); Sound.say('There is already a hole here. Move along a bit!'); return false; }
    if (this.holes.length >= 6) { Sound.bonk(); Sound.say('That is plenty of holes. Time to blast!'); return false; }
    this.holes.push({ x: tx, y: ty, charged: false });
    Sound.collect();
    if (this.holes.length === 1) { Game.addStars(1); Game.popupStar(tx * TS, ty * TS - 60); Sound.say('A blast hole! ' + MINE_FACTS.drill + ' Drill some more, then blast!'); }
    else Sound.say(pick(['Another hole!', 'Good drilling!', 'Nice and deep!']));
    return true;
  },
  // Explosives truck pumps explosives into a hole.
  holeNear(x) { return this.holes.find(h => !h.charged && Math.abs(h.x * TS + 16 - x) < 2 * TS); },
  charge(h) {
    h.charged = true;
    Sound.collect();
    if (this.holes.filter(q => q.charged).length === 1) { Game.addStars(1); Game.popupStar(h.x * TS, h.y * TS - 60); }
    Pow.add(h.x * TS + 16, h.y * TS - 40, 'BANG');
  },
  // The dino lays a bundle of dynamite by hand, on the pit floor.
  layStick(tx, ty) {
    if (Game.away !== 'pilbara' || this.blastT >= 0) return false;
    const no = msg => { Sound.bonk(); if (!(this.noT > Game.t)) { this.noT = Game.t + 3; Sound.say(msg); } return true; };
    if (tx < 62 || tx > 102) return no('Put the dynamite on the pit floor!');
    if (!World.solid(tx, ty + 1)) return no('Put the dynamite on the ground.');
    if (this.sticks.length >= 8) return no('That is plenty of dynamite! Walk away and press the boom button.');
    if (!placeBlock(tx, ty, T.DYNAMITE)) return false;
    this.sticks.push({ x: tx, y: ty });
    if (!Game.found.dynamite) {
      Game.found.dynamite = true; Game.addStars(1); Game.popupStar(tx * TS, ty * TS - 60);
      Sound.say('Dynamite! Lay some more if you like, then walk away and press the boom button.');
    }
    return true;
  },
  blast() {
    if (this.blastT >= 0) return;
    const charged = this.holes.filter(h => h.charged);
    if (!charged.length && !this.sticks.length) {
      Sound.bonk();
      Sound.say(this.holes.length ? 'Fill the holes with explosives first! Use the explosives truck.' : 'Drill some blast holes in the pit first, or lay some dynamite!');
      return;
    }
    if (charged.some(h => Math.abs(h.x * TS + 16 - Player.cx) < 8 * TS) || this.sticks.some(s => Math.abs(s.x * TS + 16 - Player.cx) < 6 * TS)) {
      Sound.bonk(); Sound.say('Too close! Run away first!'); return;
    }
    this.blastT = 0; this.lastN = 5;
    Sound.say('Fire in the hole! Everyone clear!');
    for (const n of NPCs.list) if (Math.abs(n.body.x - PIL.PIT[0] * TS - 40 * TS) < 50 * TS) { n.scaredT = 4; n.fleeDir = Math.sign(n.body.x - (PIL.PIT[0] + 40) * TS) || 1; }
  },
  updateBlast(dt) {
    const before = this.blastT;
    this.blastT += dt;
    // Siren, then 3, 2, 1.
    if (Math.floor(before * 2) !== Math.floor(this.blastT * 2) && this.blastT < 2) Sound.tone(this.blastT % 1 < 0.5 ? 700 : 900, 0.4, 'square', 0.06);
    const n = 5 - Math.floor(this.blastT);
    if (this.blastT >= 2 && n !== this.lastN && n > 0) { this.lastN = n; Sound.say(String(n)); }
    if (this.blastT >= 5) { this.blastT = -1; this.boom(); }
  },
  boom() {
    const charges = [
      ...this.holes.filter(h => h.charged).map(h => ({ x: h.x, R: 4, D: 4 })),
      ...this.sticks.map(s => ({ x: s.x, R: 3, D: 3 })),
    ];
    for (const s of this.sticks) if (World.get(s.x, s.y) === T.DYNAMITE) World.set(s.x, s.y, T.AIR);
    const made = this.crater(charges);
    for (const ch of charges) {
      const px = ch.x * TS + 16, py = World.genSurf[ch.x] * TS;
      Fx.burst(px, py, 30, { speed: 420, up: 300, g: 700, life: 1.6, r: 12, color: ['#c4532a', '#8a3a2a', '#ffd8a8', '#ffa94d'], shape: 'grow' });
      Fx.burst(px, py, 14, { speed: 300, up: 520, g: 900, life: 1.6, r: 9, color: ['#5a2a22', '#7a2e22'], shape: 'rect' });
    }
    this.holes = this.holes.filter(h => !h.charged);   // empty holes stay for next time
    this.sticks = [];
    this.shake = 1.2;
    Sound.noise(1.6, 0.5, 'lowpass', 300); Sound.noise(0.5, 0.4, 'bandpass', 900);
    Game.addStars(2); Game.popupStar(Player.cx, Player.cy - 100);
    Hud.celebrate('BOOM!');
    this.scan();
    setTimeout(() => Sound.say(made ? 'Boom! ' + MINE_FACTS.blast + ' Now get the digger!' : 'Boom! Hmm, not much ore there. Drill on the dark red rock.'), 900);
  },

  // Blow a bowl-shaped hole in the ground at each charge. Where bowls overlap the deepest wins, so the
  // ground never drops more than one tile from one column to the next and trucks can always drive out.
  // The rock underneath and around cracks: iron ore there becomes loose broken ore for the digger.
  crater(charges) {
    const depth = new Map(), top = new Map();
    for (const ch of charges) for (let x = ch.x - ch.R; x <= ch.x + ch.R; x++) {   // the edge columns only crack
      const d = Math.max(0, ch.D - Math.floor(Math.abs(x - ch.x) * ch.D / ch.R));
      if (d >= (depth.get(x) || 0)) depth.set(x, d);
    }
    for (const x of depth.keys()) top.set(x, World.groundBelow(x, SURF - 12));
    let made = 0;
    for (const [x, d] of depth) {
      const s = top.get(x);
      if (World.get(x, s - 1) === T.SPINIFEX) World.set(x, s - 1, T.AIR);
      for (let y = s; y < s + d; y++) {
        const id = World.get(x, y);
        if (id === T.BEDROCK || id === T.CONCRETE || id === T.ROAD) break;
        World.set(x, y, T.AIR);
      }
      for (let y = s + d; y < s + d + 3; y++) {
        const id = World.get(x, y);
        if (id === T.IRONORE) { World.set(x, y, T.BROKENORE); made++; }
        else if (id === T.WASTE) World.set(x, y, T.REDDIRT);
      }
    }
    return made;
  },

  // ---------- Haul truck tips into the crusher ----------
  hopperNear(v) {
    const h = PIL.HOPPER * TS + 16;
    return Game.away === 'pilbara' && Math.abs(v.body.x - h) < v.body.w / 2 + 2 * TS && Math.abs(v.body.y - SURF * TS) < 3 * TS;
  },
  // Tip straight onto the stockpile by the train loader.
  stockNear(v) {
    return Game.away === 'pilbara' && Math.abs(v.body.x - (PIL.STOCK + 7) * TS) < 8 * TS && Math.abs(v.body.y - SURF * TS) < 3 * TS;
  },
  toStock(ore, v) {
    this.stock += ore;
    Sound.noise(1, 0.15, 'lowpass', 500);
    if (ore > 0) { Game.addStars(2); Game.popupStar(v.body.x, v.body.y - 140); Pow.add(v.body.x, v.body.y - 120, 'DUMP'); }
  },
  bucketAtHopper(x, y) { return Math.abs(x - (PIL.HOPPER * TS + 16)) < 3 * TS && Math.abs(y - SURF * TS) < 3 * TS; },
  // Big rocks tipped into the hopper wait their turn for the crusher.
  toHopper(ore, v) {
    this.feed += ore;
    Sound.noise(1.5, 0.15, 'bandpass', 400);
    if (ore > 0) {
      Game.addStars(2); Game.popupStar(v.body.x, v.body.y - 140);
      Sound.say('Big rocks into the crusher! Watch it smash them into little rocks. ' + MINE_FACTS.crush);
    } else Sound.say('That was just dirt! The crusher wants iron ore.');
  },
  // One big rock at a time rides up the feeder into the jaws and comes out as little rocks on the stockpile.
  CRUSH: 0.6,
  updateCrusher(dt) {
    if (Game.overlay === Plant) return;   // you're running the plant yourself
    if (this.crushK < 0) {
      if (this.feed <= 0) return;
      this.feed--; this.crushK = 0;
    }
    const before = this.crushK;
    this.crushK += dt / this.CRUSH;
    if (before < 0.5 && this.crushK >= 0.5) Sound.noise(0.25, 0.25, 'lowpass', 260);   // crunch
    if (this.crushK >= 1) {
      this.crushK = -1; this.stock++; this.crushT = 1.5;
      if (this.feed <= 0) { Sound.collect(); Sound.say('All crushed into little rocks! Now load the ore train.'); }
    }
  },

  // ---------- Train: loadout and car dumper ----------
  trainAt(tr, tx) { return Math.abs(tr.body.x - tx * TS) < 9 * TS && Math.abs(tr.body.vx) < 30; },
  updateTrain(tr, dt) {
    const s = tr.s;
    if (Game.away !== 'pilbara') return;
    s.pour = 0;
    if (this.trainAt(tr, PIL.LOADOUT) && this.stock > 0) {
      const i = s.ore.findIndex(o => o < this.CAP);
      if (i >= 0) {
        s.acc = (s.acc || 0) + dt * 5;
        while (s.acc >= 1 && this.stock > 0 && s.ore[i] < this.CAP) { s.acc -= 1; s.ore[i]++; this.stock--; }
        s.pour = 1;
        if (Math.random() < 0.2) Sound.noise(0.1, 0.05, 'bandpass', 500);
        if (this.stock === 0 || s.ore.every(o => o >= this.CAP)) {
          Sound.collect();
          Sound.say('The ore train is loaded! Drive it all the way to the port.');
        }
      }
    }
    if (s.dumping && this.trainAt(tr, PIL.DUMPER) && s.ore.some(o => o > 0)) {
      s.tipT = (s.tipT || 0) + dt;
      if (s.tipT > 1.2) {
        s.tipT = 0;
        const i = s.ore.findIndex(o => o > 0);
        this.port += s.ore[i]; s.ore[i] = 0; s.tipWagon = i; s.tipShow = 1;
        Sound.noise(0.8, 0.2, 'lowpass', 500);
        if (s.ore.every(o => o === 0)) {
          Game.addStars(2); Game.popupStar(tr.body.x, tr.body.y - 140);
          Sound.say('The car dumper flips each wagon upside down to empty it! Now use the ship loader.');
        }
      }
    } else { s.tipT = 0; if (!s.ore.some(o => o > 0) || !this.trainAt(tr, PIL.DUMPER)) s.dumping = false; }
    s.tipShow = Math.max(0, (s.tipShow || 0) - dt);
  },
  // The train's button: tip the wagons. At the car dumper the ore goes to the port; anywhere else it spills out.
  trainDump(tr) {
    const s = tr.s;
    if (!s.ore.some(o => o > 0)) { Sound.bonk(); return; }
    if (this.trainAt(tr, PIL.DUMPER)) { s.dumping = true; s.tipT = 1.2; Sound.tone(150, 0.5, 'sawtooth', 0.06, 90); return; }
    // Spill each wagon's ore beside the track.
    for (let k = 0; k < 3; k++) {
      const wx = tr.body.x - tr.facing * (k + 1) * 124, tx = Math.floor(wx / TS);
      for (let n = 0; n < s.ore[k]; n++) dropTileInColumn(tx + (n % 3) - 1, T.BROKENORE, SURF - 8);
      s.ore[k] = 0;
    }
    s.tipShow = 1; s.tipWagon = 0;
    Pow.add(tr.body.x, tr.body.y - 120, 'TIP');
    Sound.noise(0.8, 0.2, 'lowpass', 500);
  },

  // ---------- Ship ----------
  holdUnder(x) { return PIL.HOLDS.findIndex(h => Math.abs(x - (h * TS + 16)) < 2 * TS); },
  pour(i, dt) {
    if (this.ship.state !== 'berth' || this.port <= 0 || i < 0) return false;
    const f = this.ship.fill;
    if (f[i] >= this.CAP) return false;
    this.pourAcc = (this.pourAcc || 0) + dt * 4;
    while (this.pourAcc >= 1 && this.port > 0 && f[i] < this.CAP) { this.pourAcc -= 1; f[i]++; this.port--; }
    if (f[i] >= this.CAP) { Sound.collect(); if (!f.every(x => x >= this.CAP)) Sound.say('That hold is full! Move along to the next one.'); }
    if (f.every(x => x >= this.CAP)) this.sail();
    else if (this.port <= 0) Sound.say('All the ore is on the ship. Go and get some more!');
    return true;
  },
  sail() {
    this.ship.state = 'leave'; this.ship.t = 0;
    Sound.tone(110, 1.4, 'sawtooth', 0.1); Sound.tone(165, 1.4, 'sawtooth', 0.06);
    Game.addStars(10); Game.popupStar(PIL.SHIP * TS, SURF * TS - 200);
    Pickups.shower(PIL.SHIP * TS - 300, SURF * TS - 300, 6);
    Game.celebrate('Ship full!', 'The ship is full! ' + MINE_FACTS.ship + ' You are a real Pilbara miner!');
    if (!Game.found.goldtruck) {
      // Special reward for the first full ship: the Mine Boss medal and a golden haul truck back home.
      Game.found.goldtruck = true;
      setTimeout(() => {
        Game.addStars(20);
        Pickups.shower(Player.cx, Player.cy - 300, 10);
        Hud.celebrate('MINE BOSS! 🏅');
        Sound.fanfare();
      }, 3000);
    }
  },
  updateShip(dt) {
    const sh = this.ship;
    sh.t += dt;
    if (sh.state === 'leave') { sh.dx += dt * (60 + sh.t * 40); if (sh.t > 9) { sh.state = 'arrive'; sh.t = 0; sh.fill = [0, 0, 0]; sh.dx = 900; } }
    else if (sh.state === 'arrive') { sh.dx = Math.max(0, 900 - sh.t * 150); if (sh.dx === 0) { sh.state = 'berth'; Sound.tone(110, 0.8, 'sawtooth', 0.08); } }
  },

  // ---------- Guidance ----------
  target() {
    const pv = Player.vehicle, k = pv ? pv.kind : '';
    const at = (v, icon) => v ? { x: v.body.x, y: v.body.y - v.body.h - 30, icon } : null;
    switch (this.step) {
      case 'drill': return k === 'blastrig' ? { x: 84 * TS, y: (PIL.FLOOR - 2) * TS, icon: '🛠️' } : at(this.vehicle('blastrig'), '🛠️');
      case 'charge': {
        if (k !== 'chargetruck') return at(this.vehicle('chargetruck'), '🧨');
        const h = this.holes.find(q => !q.charged);
        return h ? { x: h.x * TS + 16, y: (h.y - 2) * TS, icon: '🧨' } : null;
      }
      case 'blast': return { x: PIL.DET * TS + 16, y: (SURF - 3) * TS, icon: '💥' };
      case 'dig': {
        const dg = this.vehicle('digger');
        if (k !== 'digger') return at(dg, '🦖');
        if (dg.s.load.length) return at(this.haulers()[0], '🚚');
        return { x: 84 * TS, y: (PIL.FLOOR - 3) * TS, icon: '⛏️' };
      }
      case 'crush': return { x: PIL.HOPPER * TS + 16, y: (SURF - 5) * TS, icon: '⚙️' };
      case 'haul': {
        const h = this.haulers().find(h => h.s.ore > 0);
        return pv && pv.def.hauls ? { x: PIL.HOPPER * TS + 16, y: (SURF - 4) * TS, icon: '⤵️' } : at(h, '🚚');
      }
      case 'train': {
        const tr = this.train();
        if (k !== 'oretrain') return at(tr, '🚂');
        return tr.s.ore.some(o => o > 0) && (this.stock === 0 || tr.s.ore.every(o => o >= this.CAP))
          ? { x: PIL.DUMPER * TS, y: (SURF - 5) * TS, icon: '⤵️' } : { x: PIL.LOADOUT * TS, y: (SURF - 7) * TS, icon: '⬇️' };
      }
      case 'ship': {
        if (this.ship.state !== 'berth') return null;
        if (k !== 'shiploader') return at(this.vehicle('shiploader'), '🏗️');
        const i = this.ship.fill.findIndex(f => f < this.CAP);
        return i >= 0 ? { x: PIL.HOLDS[i] * TS + 16, y: (SURF - 6) * TS, icon: '🚢' } : null;
      }
    }
    return null;
  },
  drawWorld(c) {
    // Blast holes: an empty one has an orange marker cone; a charged one a red cap and a wire to the blast button.
    for (const h of this.holes) {
      const x = h.x * TS + 16, y = h.y * TS;
      ell(c, x, y + 2, 9, 4, '#2b2233', 2);
      if (h.charged) {
        rbox(c, x - 7, y - 8, 14, 10, 3, '#e03131', 2);
        c.strokeStyle = '#fcc419'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 8); c.quadraticCurveTo(x + 30, y - 40, x + 60, y - 6); c.stroke();
      } else {
        poly(c, [x + 10, y, x + 22, y, x + 16, y - 18], '#ff922b', 2);
        c.fillStyle = '#fff'; c.fillRect(x + 13, y - 10, 6, 3);
      }
    }
    // Laid dynamite: the fuse fizzes.
    for (const s of this.sticks) {
      const x = s.x * TS + 26, y = s.y * TS + 4;
      if (Math.random() < 0.4) Fx.add({ x, y, vx: rand(-40, 40), vy: rand(-80, -20), life: 0.3, r: 2.5, color: pick(['#ffd43b', '#ff922b', '#fff']), shape: 'grow' });
      ell(c, x, y, 3 + Math.random() * 2, 3 + Math.random() * 2, '#ffe066', 0);
    }
    const g = this.target();
    if (g) {
      const b = Math.abs(Math.sin(Game.t * 4)) * 12;
      poly(c, [g.x - 16, g.y - 30 - b, g.x + 16, g.y - 30 - b, g.x, g.y - 8 - b], '#ffd43b', 4);
    }
  },
  drawHud(c) {
    // Steps across the top, the current one lit up.
    const cur = MINE_STEPS.findIndex(s => s.key === this.step);
    const x0 = 24, y = 112;
    rbox(c, x0 - 8, y - 26, MINE_STEPS.length * 48 + 10, 52, 22, 'rgba(255,255,255,0.75)', 3);
    MINE_STEPS.forEach((s, i) => {
      const x = x0 + 20 + i * 48;
      if (i === cur) ell(c, x, y, 22, 22, '#ffd43b', 3);
      c.globalAlpha = i === cur ? 1 : i < cur ? 0.55 : 0.35;
      c.font = `24px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = OUT;
      c.fillText(s.icon, x, y + 1);
      c.globalAlpha = 1;
    });
    this.stepsBox = { x: x0 - 8, y: y - 26, w: MINE_STEPS.length * 48 + 10, h: 52 };
    // Arrow at the screen edge when the next thing is off screen.
    const g = this.target();
    this.arrow = null;
    if (!g) return;
    const cam = Game.cam;
    const sx = (g.x - cam.x) * Game.zoom, sy = (g.y - cam.y) * Game.zoom;
    if (sx > 30 && sx < W - 30 && sy > 30 && sy < H - 30) return;
    const ax = clamp(sx, 70, W - 70), ay = clamp(sy, 170, H - 160);
    const ang = Math.atan2(sy - ay, sx - ax), bob = Math.sin(Game.t * 6) * 6;
    c.save(); c.translate(ax + Math.cos(ang) * bob, ay + Math.sin(ang) * bob);
    ell(c, 0, 0, 34, 34, '#fff', 4);
    c.save(); c.rotate(ang); poly(c, [36, 0, 22, -14, 22, 14], '#ff922b', 4); c.restore();
    c.font = `30px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = OUT;
    c.fillText(g.icon, 0, 2);
    c.restore();
    this.arrow = { x: ax, y: ay };
  },
  // Tapping the steps or the arrow says what to do again.
  tap(x, y) {
    const b = this.stepsBox;
    if ((b && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) || (this.arrow && dist(x, y, this.arrow.x, this.arrow.y) < 44)) { this.sayStep(true); return true; }
    return false;
  },
  tapWorld(wx, wy) {
    const det = World.props.find(p => p.type === 'detonator' && Math.abs(p.x * TS - wx) < 60 && wy > p.y * TS - 110 && wy < p.y * TS + 10);
    if (det && !Player.vehicle && Math.abs(det.x * TS - Player.body.x) < 260) { this.blast(); return true; }
    const px = PIL.OPF * TS + 16;
    if (!Player.vehicle && Math.abs(wx - px) < 80 && wy > SURF * TS - 200 && wy < SURF * TS && Math.abs(Player.body.x - px) < 8 * TS) { Plant.open(); return true; }
    return false;
  },
};

// A big angular lump of iron ore (or grey waste rock). cracked: about to break into little rocks.
function drawBoulder(c, x, y, r, seed, cracked, grey) {
  const pts = [];
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + seed, rr = r * (0.75 + tileHash(seed * 7 + i, seed) * 0.35); pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8); }
  poly(c, pts, grey ? '#868e96' : '#7a2e22', 2.5);
  poly(c, [pts[0], pts[1], pts[2], pts[3], x, y], grey ? '#a6adb4' : '#8a3a2a', 0);   // a lit face
  if (!grey) ell(c, x - r * 0.3, y - r * 0.2, r * 0.12, r * 0.1, '#b7b2c4', 0);   // shiny fleck
  if (cracked) { c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.moveTo(x - r * 0.6, y - r * 0.3); c.lineTo(x, y + r * 0.1); c.lineTo(x + r * 0.5, y - r * 0.4); c.moveTo(x, y + r * 0.1); c.lineTo(x + r * 0.1, y + r * 0.7); c.stroke(); }
}

// ---------- Pilbara scenery ----------
function drawPilbaraProp(c, p, sx, sy) {
  const t = Game.t;
  if (p.type === 'donga') {
    // Transportable site huts where FIFO workers sleep.
    rbox(c, sx - 80, sy - 70, 160, 62, 4, '#f1f3f5', 4);
    for (let i = 0; i < 3; i++) rbox(c, sx - 62 + i * 46, sy - 56, 26, 20, 3, '#bdf3ff', 3);
    rbox(c, sx - 84, sy - 78, 168, 10, 3, '#adb5bd', 3);
    rbox(c, sx - 70, sy - 8, 20, 8, 0, '#868e96', 2); rbox(c, sx + 50, sy - 8, 20, 8, 0, '#868e96', 2);
    rbox(c, sx + 60, sy - 98, 22, 20, 3, '#dee2e6', 3);   // air conditioner
  } else if (p.type === 'windsock') {
    limb(c, [sx, sy, sx, sy - 120], 4, '#adb5bd');
    const wv = Math.sin(t * 4) * 4;
    poly(c, [sx, sy - 120, sx + 60, sy - 112 + wv, sx + 60, sy - 102 + wv, sx, sy - 96], '#ff922b', 3);
    c.fillStyle = '#fff'; c.fillRect(sx + 18, sy - 115 + wv * 0.3, 10, 18); c.fillRect(sx + 40, sy - 112 + wv * 0.7, 8, 12);
  } else if (p.type === 'pilsign') {
    limb(c, [sx - 40, sy, sx - 40, sy - 60], 5, '#777'); limb(c, [sx + 40, sy, sx + 40, sy - 60], 5, '#777');
    rbox(c, sx - 66, sy - 120, 132, 64, 8, '#2b8a3e', 4);
    c.font = `800 18px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
    c.fillText('IRON ORE MINE', sx, sy - 100); c.fillText('⛑️ HI-VIS ON', sx, sy - 74);
  } else if (p.type === 'detonator') {
    const on = Mine.blastT >= 0;
    rbox(c, sx - 26, sy - 44, 52, 44, 6, '#ffd43b', 4);
    c.fillStyle = OUT; for (let i = 0; i < 4; i++) c.fillRect(sx - 22 + i * 12, sy - 40, 6, 4);
    ell(c, sx, sy - 22, 14, 14, on && Math.floor(t * 6) % 2 ? '#ffe066' : '#e8262b', 4);
    if (!on && Mine.holes.length && Math.floor(t / 1.5) % 2 === 0) bubble(c, sx, sy - 52, '💥', t);
    if (on) { const n = Math.max(1, 5 - Math.floor(Mine.blastT)); if (Mine.blastT >= 2) bigText(c, String(n), sx, sy - 110, 60, '#ff6b6b'); }
    limb(c, [sx - 26, sy - 6, sx - 120, sy - 4], 2, '#e8262b', 0);
  } else if (p.type === 'opf') {
    // The crushing plant: big rocks go into the hopper, ride the feeder up into the jaw crusher,
    // and come out as little rocks on a conveyor to the stockpile.
    const ox = (PIL.OPF - PIL.HOPPER) * TS, cx = sx + ox, k = Mine.crushK, busy = k >= 0 || Mine.crushT > 0;
    // Hopper on legs, with big rocks heaped in it.
    limb(c, [sx - 24, sy, sx - 14, sy - 40], 6, '#495057'); limb(c, [sx + 54, sy, sx + 44, sy - 40], 6, '#495057');
    poly(c, [sx - 44, sy - 96, sx + 74, sy - 96, sx + 44, sy - 36, sx - 14, sy - 36], '#868e96', 4);
    rbox(c, sx - 48, sy - 104, 126, 12, 3, '#ffd43b', 3);
    for (let i = 0; i < Math.min(7, Mine.feed); i++) drawBoulder(c, sx - 22 + (i * 23) % 78, sy - 96 - (i > 3 ? 14 : 0), 15 + (i % 3) * 3, i + 3);
    // Apron feeder: a steep belt from the bottom of the hopper up to the crusher's mouth.
    const f0 = [sx + 40, sy - 40], f1 = [cx - 50, sy - 176];
    limb(c, [f0[0], f0[1], f1[0], f1[1]], 14, '#343a40');
    for (let i = 0; i < 6; i++) { const q = ((i / 6) + Game.t * (busy ? 0.8 : 0)) % 1; ell(c, lerp(f0[0], f1[0], q), lerp(f0[1], f1[1], q) - 6, 3, 2, '#868e96', 0); }
    limb(c, [f0[0] + 10, sy, f0[0] + 10, f0[1]], 6, '#495057'); limb(c, [lerp(f0[0], f1[0], 0.6), sy, lerp(f0[0], f1[0], 0.6), lerp(f0[1], f1[1], 0.6)], 6, '#495057');
    // Crusher house: cut away so you can see the jaws.
    rbox(c, cx - 70, sy - 200, 150, 200, 6, '#4dabf7', 4);
    rbox(c, cx - 58, sy - 186, 92, 160, 6, '#1c2b3a', 3);
    rbox(c, cx - 66, sy - 236, 142, 34, 6, '#ffd43b', 4);
    if (Mine.feed > 0 && Math.floor(t / 1.5) % 2 === 0) bubble(c, cx - 90, sy - 250, '⚙️', t);   // come in and run it yourself
    c.font = `800 20px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = OUT; c.fillText('CRUSHER', cx + 5, sy - 218);
    // Jaws: the left one is fixed, the right one rocks back and forth, squeezing to a narrow gap at the bottom.
    const chomp = k >= 0.5 ? Math.sin(Game.t * 28) * 7 : busy ? Math.sin(Game.t * 10) * 3 : 0;
    poly(c, [cx - 54, sy - 182, cx - 30, sy - 182, cx - 10, sy - 40, cx - 26, sy - 34], '#adb5bd', 3);
    poly(c, [cx + 30 + chomp, sy - 182, cx + 6 + chomp * 0.4, sy - 182, cx + 2, sy - 40, cx + 18, sy - 34], '#adb5bd', 3);
    c.strokeStyle = '#495057'; c.lineWidth = 2;
    for (let y = sy - 170; y < sy - 50; y += 16) { c.beginPath(); c.moveTo(cx - 40 + (y - sy + 170) * 0.14, y); c.lineTo(cx - 30 + (y - sy + 170) * 0.14, y + 8); c.stroke(); }
    // The big rock being crushed: up the feeder, then squeezed down through the jaws, shrinking.
    if (k >= 0) {
      if (k < 0.5) { const q = k / 0.5; drawBoulder(c, lerp(f0[0], f1[0], q), lerp(f0[1], f1[1], q) - 18, 17, 9); }
      else {
        const q = (k - 0.5) / 0.5;
        drawBoulder(c, cx - 8, sy - 168 + q * 110, 17 * (1 - q * 0.7), 9, q > 0.3);
        if (Math.random() < 0.5) Fx.add({ x: cx - 8 + rand(-16, 16) + Game.cam.x, y: sy - 150 + q * 100 + Game.cam.y, vx: rand(-60, 60), vy: rand(-120, -40), life: 0.5, r: 4, color: pick(['#7a2e22', '#5a2a22', '#e9c4a6']), shape: 'rect' });
      }
    }
    // Flywheel on the side, spinning.
    c.save(); c.translate(cx + 56, sy - 150); c.rotate(Game.t * (busy ? 6 : 0.4));
    ell(c, 0, 0, 26, 26, '#495057', 4);
    for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 4); limb(c, [-20, 0, 20, 0], 4, '#adb5bd', 0); }
    ell(c, 0, 0, 6, 6, '#ffd43b', 2);
    c.restore();
    // Little rocks fall out of the bottom onto a conveyor up to the stockpile.
    const sx2 = (PIL.STOCK - PIL.HOPPER) * TS + sx, c0 = [cx + 8, sy - 22], c1 = [sx2, sy - 150];
    limb(c, [c0[0], c0[1], c1[0], c1[1]], 10, '#343a40');
    limb(c, [lerp(c0[0], c1[0], 0.5), sy, lerp(c0[0], c1[0], 0.5), lerp(c0[1], c1[1], 0.5)], 6, '#495057');
    if (busy) for (let i = 0; i < 14; i++) {
      const q = ((Game.t * 0.5 + i / 14) % 1);
      ell(c, lerp(c0[0], c1[0], q) + (i % 3) * 3, lerp(c0[1], c1[1], q) - 8 - (i % 2) * 3, 3.5, 3, i % 2 ? '#7a2e22' : '#5c4a58', 1);
    }
    // Stockpile of little rocks, growing with the ore waiting for the train.
    const h = Math.min(120, 16 + Mine.stock * 5);
    c.beginPath(); c.moveTo(sx2 - h * 1.1, sy); c.quadraticCurveTo(sx2, sy - h * 1.9, sx2 + h * 1.1, sy); c.closePath();
    fillStroke(c, Mine.stock ? '#7a2e22' : 'rgba(122,46,34,0.25)', 3);
    if (Mine.stock) {
      c.save(); c.clip();
      for (let i = 0; i < 70; i++) ell(c, sx2 + (tileHash(i, 3) - 0.5) * h * 2.2, sy - tileHash(i, 7) * h, 4, 3, i % 3 ? '#5a2a22' : '#9a4a3a', 0);
      c.restore();
    }
    if (busy && Math.random() < 0.3) Fx.add({ x: cx + rand(-20, 20) + Game.cam.x, y: sy - 40 + Game.cam.y, vx: rand(-20, 20), vy: rand(-60, -30), life: 1, r: 8, color: 'rgba(200,120,90,0.4)', shape: 'grow' });
  } else if (p.type === 'loadout') {
    const s = Mine.train();
    limb(c, [sx - 50, sy - 12, sx - 50, sy - 170], 8, '#868e96'); limb(c, [sx + 50, sy - 12, sx + 50, sy - 170], 8, '#868e96');
    poly(c, [sx - 60, sy - 210, sx + 60, sy - 210, sx + 20, sy - 150, sx - 20, sy - 150], '#ff922b', 4);
    rbox(c, sx - 14, sy - 152, 28, 26, 3, '#495057', 3);
    if (s && s.s.pour) for (let i = 0; i < 3; i++) ell(c, sx + rand(-8, 8), sy - 120 + ((t * 300 + i * 20) % 50), 6, 5, '#7a2e22', 2);
    limb(c, [(PIL.STOCK - PIL.LOADOUT) * TS + sx + 40, sy - 20, sx - 50, sy - 200], 8, '#343a40');   // conveyor from the stockpile
  } else if (p.type === 'termite') {
    const h = p.h;
    c.beginPath(); c.moveTo(sx - 24, sy); c.quadraticCurveTo(sx - 20, sy - h * 0.7, sx - 6, sy - h); c.quadraticCurveTo(sx + 4, sy - h - 10, sx + 10, sy - h * 0.8);
    c.quadraticCurveTo(sx + 22, sy - h * 0.4, sx + 26, sy); c.closePath(); fillStroke(c, '#d9773f', 3);
  } else if (p.type === 'dumper') {
    // Car dumper: a big rotating ring the wagons roll into.
    const tr = Mine.train(), tip = tr && tr.s.tipShow > 0 ? tr.s.tipShow : 0;
    rbox(c, sx - 70, sy - 170, 140, 170, 6, '#ced4da', 4);
    c.save(); c.translate(sx, sy - 70); c.rotate(tip * Math.PI);
    ell(c, 0, 0, 56, 56, null, 8);
    rbox(c, -40, -26, 80, 40, 4, '#ff922b', 3);
    c.restore();
    c.font = `800 16px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = OUT; c.fillText('CAR DUMPER', sx, sy - 150);
    // Port stockpile and conveyor to the ship loader.
    const px = (PIL.PORTSTOCK - PIL.DUMPER) * TS + sx;
    const h = Math.min(110, 12 + Mine.port * 5);
    c.beginPath(); c.moveTo(px - h * 1.1, sy); c.quadraticCurveTo(px, sy - h * 1.9, px + h * 1.1, sy); c.closePath(); fillStroke(c, Mine.port ? '#7a2e22' : 'rgba(122,46,34,0.25)', 3);
  } else if (p.type === 'ship') {
    const sh = Mine.ship, x = sx + sh.dx;
    const y = sy + Math.sin(t * 1.5) * 3 + 6;
    // Hull, deck house at the back, holds along the deck.
    const L = 250;
    c.beginPath(); c.moveTo(x - L, y - 60); c.lineTo(x + L, y - 60); c.lineTo(x + L - 30, y + 40); c.lineTo(x - L + 20, y + 40); c.closePath(); fillStroke(c, '#1c4e80', 5);
    c.fillStyle = '#c92a2a'; c.fillRect(x - L + 14, y + 14, 2 * L - 46, 22);
    c.fillStyle = '#fff'; c.font = `800 22px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DINO ORE', x - 40, y - 26);
    rbox(c, x + L - 90, y - 160, 70, 100, 6, '#f8f9fa', 4);
    for (let i = 0; i < 3; i++) rbox(c, x + L - 80 + i * 22, y - 146, 14, 12, 2, '#bdf3ff', 2);
    rbox(c, x + L - 70, y - 190, 26, 30, 4, '#ffd43b', 3);
    PIL.HOLDS.forEach((hx, i) => {
      const cx = (hx - PIL.SHIP) * TS + x + 16;
      rbox(c, cx - 30, y - 74, 60, 16, 3, '#495057', 3);
      const f = sh.fill[i] / Mine.CAP;
      if (f > 0) ell(c, cx, y - 74, 28 * Math.max(0.4, f), 6 + 14 * f, '#7a2e22', 3);
    });
  }
}
