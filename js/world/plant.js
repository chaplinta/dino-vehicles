// The processing plant at the Pilbara mine: a mini-game inside the crusher house.
// 1. CRUSH: tap the big rock in the jaws until it breaks.
// 2. SCREEN: little rocks fall through the shaking screen; tap big ones to send them back to the crusher.
// 3. MAGNET: hold the magnet button when shiny iron ore reaches the drum; grey waste rock falls away.
//    Don't hold it too long or it gets too hot and cuts out.
const PLANT_FACT = 'Some iron ore is magnetic! Big magnet drums pull the iron out from the waste rock.';

const Plant = {
  open() {
    if (Game.away !== 'pilbara') return;
    const n = Math.min(10, Mine.feed);
    this.fromFeed = n > 0;
    if (n > 0) Mine.feed -= n;
    Object.assign(this, {
      left: n > 0 ? n : 8, jaws: null, back: [], pieces: [], parts: [],
      ore: 0, waste: 0, missed: 0, big: 0, heat: 0, hot: 0, chompT: 0, shake: 0,
      tips: {}, done: false, doneT: 0, t: 0, humT: 0,
    });
    Game.overlay = this;
    UI.configure({ dirs: 'none', action: '🧲', roar: false, home: true });
    Sound.say(this.fromFeed ? 'Welcome to the processing plant! Let\'s make some iron ore.' : 'The hopper is empty, so here are some rocks from the ore pad. Let\'s make some iron ore!');
  },
  // Leaving part way: rocks not started yet go back in the hopper, and the ore made so far goes on the stockpile.
  close() {
    if (!this.done) {
      if (this.fromFeed) Mine.feed += this.left + (this.jaws && !this.jaws.re ? 1 : 0);
      Mine.stock += Math.ceil(this.ore / 2);
    }
    Game.overlay = null;
    Game.configurePlay();
  },

  // Where everything is, across the screen.
  geo() {
    const cx = W * 0.16;
    return {
      hop: { x: cx - 40, y: 190 },
      jaws: { x: cx, y: 300 }, out: { x: cx, y: 452 }, foot: { x: cx + 110, y: 452 },
      s0: { x: W * 0.37, y: 236 }, s1: { x: W * 0.58, y: 300 },
      big: { x: W * 0.625, y: 352, w: 80 },
      f0: { x: W * 0.36, y: 440 }, f1: { x: W * 0.72, y: 440 },
      drum: { x: W * 0.72, y: 440, r: 34 },
      oreBin: { x: W * 0.64, y: 500, w: 90 }, wasteBin: { x: Math.min(W * 0.83, W - 210), y: 500, w: 90 },
      therm: { x: W * 0.72 + 64, y: 330 },
    };
  },
  say(key, text) { if (!this.tips[key]) { this.tips[key] = true; Sound.say(text); } },
  magnetOn() { return Input.held.action && this.hot <= 0; },

  update(dt) {
    this.t += dt;
    const g = this.geo();
    this.chompT = Math.max(0, this.chompT - dt);
    this.shake = Math.max(0, this.shake - dt);
    if (this.done) { this.doneT += dt; this.updateParts(dt); return; }
    // The magnet warms up while it's on and cools when it's off. Too hot and it cuts out for a moment.
    if (this.hot > 0) { this.hot -= dt; this.heat = Math.max(0, this.heat - dt / 2); }
    else if (Input.held.action) {
      this.heat += dt / 2;
      this.humT -= dt; if (this.humT <= 0) { this.humT = 0.25; Sound.tone(110, 0.25, 'sawtooth', 0.025); }
      if (this.heat >= 1) {
        this.heat = 1; this.hot = 2;
        Sound.noise(0.8, 0.2, 'highpass', 2000);
        for (let i = 0; i < 12; i++) this.puff(g.drum.x + rand(-20, 20), g.drum.y - 30, 'rgba(240,240,240,0.8)', rand(-40, 40), rand(-120, -60), 10);
        Sound.say('Too hot! Let the magnet cool down.');
      }
    } else this.heat = Math.max(0, this.heat - dt / 3);
    // A new big rock drops into the jaws once they're empty and the belt is clear.
    if (!this.jaws) {
      if (this.back.length) { this.jaws = { hp: 1, re: true, ore: this.back.shift().ore, t: 0 }; }
      else if (this.left > 0 && !this.pieces.some(p => p.st === 'b1')) { this.left--; this.jaws = { hp: 3, t: 0 }; }
    }
    if (this.jaws) {
      this.jaws.t += dt;
      if (this.jaws.t > 0.5) this.say('crush', 'Tap the big rock to crush it!');
    }
    for (const p of this.pieces) this.move(p, dt, g);
    this.pieces = this.pieces.filter(p => !p.gone);
    this.updateParts(dt);
    if (!this.left && !this.jaws && !this.back.length && !this.pieces.length) this.finish();
  },
  move(p, dt, g) {
    const along = (a, b, u) => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) });
    if (p.st === 'b1') {   // up the belt from the crusher to the screen
      p.u += dt / 1.6;
      if (p.u >= 1) { p.st = 'deck'; p.u = 0; this.say('screen', 'The shaking screen lets little rocks fall through. Tap the big ones to send them back!'); }
      else {   // along under the crusher, then up the incline
        const u = Math.max(0, p.u), q = u < 0.35 ? along(g.out, g.foot, u / 0.35) : along(g.foot, g.s0, (u - 0.35) / 0.65);
        p.x = q.x; p.y = q.y - 12;
      }
    }
    if (p.st === 'deck') {   // shaking down the screen
      p.u += dt / 3;
      const q = along(g.s0, g.s1, Math.min(1, p.u));
      p.x = q.x; p.y = q.y - (p.big ? 16 : 10) + Math.sin(this.t * 40 + p.seed) * 2;
      if (!p.big && p.u >= p.drop) { p.st = 'fall'; p.vx = 0; p.vy = 40; p.to = 'fines'; }
      else if (p.big && p.u >= 1) { p.st = 'fall'; p.vx = 90; p.vy = -40; p.to = 'big'; }
    } else if (p.st === 'fall') {
      p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.to === 'fines' && p.y >= g.f0.y - 10) { p.st = 'fines'; p.u = (p.x - g.f0.x) / (g.f1.x - g.f0.x); p.y = g.f0.y - 10; }
      else if (p.to === 'big' && p.y >= g.big.y) {
        p.gone = true; this.big++;
        Sound.bonk();
        Sound.say(this.big === 1 ? 'Oops, too big! Tap the big ones to send them back to the crusher.' : 'Too big!');
      } else if ((p.to === 'ore' && p.y >= g.oreBin.y - 20) || (p.to === 'waste' && p.y >= g.wasteBin.y - 20)) {
        p.gone = true;
        if (p.to === 'ore') { this.ore++; Sound.collect(); for (let i = 0; i < 6; i++) this.puff(p.x, p.y, '#ffd43b', rand(-90, 90), rand(-160, -60), 4); }
        else { this.waste++; if (p.ore) this.missed++; Sound.noise(0.15, 0.1, 'lowpass', 500); }
      }
    } else if (p.st === 'fines') {   // along the fines belt to the magnet drum
      p.u += dt / 2.5;
      if (p.u > 0.3) this.say('magnet', 'Hold the magnet button when shiny iron ore comes. The magnet grabs the iron and the grey rock falls away.');
      if (p.u >= 1) {
        if (p.ore && this.magnetOn()) { p.st = 'drum'; p.a = -Math.PI / 2; Sound.tone(880, 0.1, 'triangle', 0.08); }
        else { p.st = 'fall'; p.vx = 170; p.vy = -80; p.to = 'waste'; p.x = g.f1.x; p.y = g.f1.y - g.drum.r - 6; }
      } else { p.x = lerp(g.f0.x, g.f1.x, p.u); p.y = g.f0.y - g.drum.r - 6; }
    } else if (p.st === 'drum') {   // stuck to the magnet, round the drum and drop off behind into the ore bin
      p.a += dt * 3.5;
      const R = g.drum.r + 8;
      p.x = g.drum.x + Math.cos(p.a) * R; p.y = g.drum.y + Math.sin(p.a) * R;
      if (p.a > Math.PI * 0.75) { p.st = 'fall'; p.vx = -60; p.vy = 30; p.to = 'ore'; }
    } else if (p.st === 'back') {   // tapped: flies back to the crusher
      p.u += dt / 0.8;
      const a = p.from, b = g.jaws;
      p.x = lerp(a.x, b.x, p.u); p.y = lerp(a.y, b.y, p.u) - Math.sin(p.u * Math.PI) * 120;
      if (p.u >= 1) { p.gone = true; this.back.push(p); }
    }
  },
  // Break the rock in the jaws into pieces on the belt.
  crush() {
    const j = this.jaws;
    if (!j || j.t < 0.4) return;
    j.hp--; this.chompT = 0.25; this.shake = 0.2;
    Sound.noise(0.3, 0.3, 'lowpass', 220);
    const g = this.geo();
    for (let i = 0; i < 6; i++) this.puff(g.jaws.x + rand(-30, 30), g.jaws.y + rand(-10, 30), pick(['#7a2e22', '#5a2a22', '#e9c4a6']), rand(-150, 150), rand(-220, -60), 5);
    if (j.hp > 0) return;
    const n = j.re ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const big = !j.re && Math.random() < 1 / 3;
      this.pieces.push({ st: 'b1', u: -i * 0.22, ore: j.re ? (i === 0 ? j.ore : Math.random() < 0.65) : Math.random() < 0.65, big, seed: Math.floor(Math.random() * 50), drop: rand(0.2, 0.8), x: g.out.x, y: g.out.y });
    }
    this.jaws = null;
    Sound.tone(300, 0.2, 'square', 0.06, 120);
  },
  finish() {
    if (this.done) return;
    this.done = true; this.doneT = 0;
    const stars = Math.max(1, Math.round(this.ore / 3));
    Game.addStars(stars);
    Mine.stock += Math.ceil(this.ore / 2);
    this.perfect = this.missed === 0 && this.big === 0 && this.ore > 0;
    if (this.perfect) { Game.addStars(3); Hud.celebrate('Plant Boss!'); Sound.fanfare(); }
    else Sound.collect();
    Sound.say(`You made ${this.ore} iron ore! ` + PLANT_FACT);
    this.stars = stars + (this.perfect ? 3 : 0);
  },

  tap(x, y) {
    if (x > W - 90 && y > 90 && y < 170) { this.close(); return true; }   // ✖
    if (this.done) { if (this.doneT > 0.8) this.close(); return true; }
    const g = this.geo();
    // Big rocks on the screen: back to the crusher.
    const p = this.pieces.find(p => p.big && (p.st === 'deck' || p.st === 'b1') && dist(x, y, p.x, p.y) < 40);
    if (p) { p.st = 'back'; p.u = 0; p.from = { x: p.x, y: p.y }; Sound.tone(500, 0.15, 'triangle', 0.08, 800); return true; }
    // The crusher.
    if (Math.abs(x - g.jaws.x) < 120 && y > 200 && y < 440) { this.crush(); return true; }
    return true;
  },

  puff(x, y, col, vx, vy, r) { this.parts.push({ x, y, vx, vy, life: 0.8, r, col }); },
  updateParts(dt) {
    for (const q of this.parts) { q.life -= dt; q.vy += 500 * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
    this.parts = this.parts.filter(q => q.life > 0);
  },

  draw(c) {
    const g = this.geo(), t = this.t;
    // Inside the plant: blue steel walls and girders.
    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#3b5b7a'); bg.addColorStop(1, '#22384f');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 10;
    for (let x = 40; x < W; x += 160) { c.beginPath(); c.moveTo(x, 90); c.lineTo(x, H); c.stroke(); }
    c.fillStyle = '#c4532a'; c.fillRect(0, H - 22, W, 22);
    c.save();
    if (this.shake > 0) c.translate(rand(-4, 4), rand(-4, 4));
    // Hopper with the rocks still to come.
    poly(c, [g.hop.x - 70, g.hop.y - 40, g.hop.x + 70, g.hop.y - 40, g.hop.x + 34, g.hop.y + 30, g.hop.x - 10, g.hop.y + 30], '#868e96', 4);
    for (let i = 0; i < Math.min(6, this.left); i++) drawBoulder(c, g.hop.x - 44 + (i % 4) * 28, g.hop.y - 44 - Math.floor(i / 4) * 16, 14, i + 2);
    c.font = `800 18px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
    c.fillText(`${this.left} left`, g.hop.x, g.hop.y - 4);
    // The jaw crusher.
    const jx = g.jaws.x, jy = g.jaws.y, ch = this.chompT > 0 ? 14 : 0;
    rbox(c, jx - 90, jy - 70, 180, 200, 8, '#4dabf7', 4);
    rbox(c, jx - 76, jy - 60, 152, 170, 6, '#1c2b3a', 3);
    poly(c, [jx - 70, jy - 56, jx - 36, jy - 56, jx - 8, jy + 104, jx - 28, jy + 110], '#adb5bd', 3);
    poly(c, [jx + 70 - ch, jy - 56, jx + 36 - ch, jy - 56, jx + 8, jy + 104, jx + 28, jy + 110], '#adb5bd', 3);
    c.save(); c.translate(jx - 82, jy - 40); c.rotate(t * (this.jaws ? 4 : 1)); ell(c, 0, 0, 26, 26, '#495057', 4);
    for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 4); limb(c, [-20, 0, 20, 0], 4, '#adb5bd', 0); } c.restore();
    if (this.jaws) {
      const j = this.jaws, drop = Math.min(1, j.t / 0.4);
      const y = lerp(g.hop.y + 30, jy, drop) + (this.chompT > 0 ? 6 : 0);
      drawBoulder(c, jx, y, j.re ? 18 : 30, 5 + j.hp, j.hp < (j.re ? 1 : 3), j.re ? !j.ore : false);
      if (drop >= 1 && Math.floor(t * 2) % 2 === 0) bubble(c, jx, jy - 80, '👆', t);
    }
    bigText(c, 'CRUSH', jx - 40, jy + 200, 26, '#ffd43b');
    // Belt from under the crusher up to the screen.
    limb(c, [g.out.x - 20, g.out.y, g.foot.x, g.foot.y], 12, '#343a40'); limb(c, [g.foot.x, g.foot.y, g.s0.x, g.s0.y], 12, '#343a40');
    // The screen: a tilted deck with holes, shaking.
    const sh = Math.sin(t * 40) * 2;
    c.save(); c.translate(0, sh);
    limb(c, [g.s0.x, g.s0.y, g.s1.x, g.s1.y], 16, '#ced4da');
    for (let k = 0.1; k < 0.95; k += 0.08) { const x = lerp(g.s0.x, g.s1.x, k), y = lerp(g.s0.y, g.s1.y, k); ell(c, x, y, 4, 3, '#212529', 0); }
    c.restore();
    limb(c, [g.s0.x + 20, g.s0.y, g.s0.x + 20, g.f0.y - 20], 6, '#495057'); limb(c, [g.s1.x - 20, g.s1.y, g.s1.x - 20, g.f0.y - 20], 6, '#495057');
    bigText(c, 'SCREEN', (g.s0.x + g.s1.x) / 2, g.s0.y - 50, 26, '#ffd43b');
    // Too-big bin.
    rbox(c, g.big.x - g.big.w / 2, g.big.y, g.big.w, 46, 6, '#495057', 4);
    c.font = `800 14px ${FONT}`; c.fillStyle = '#fff'; c.fillText(`TOO BIG ${this.big}`, g.big.x, g.big.y + 24);
    // Fines belt and the magnet drum at its end.
    limb(c, [g.f0.x, g.f0.y - g.drum.r + 2, g.f1.x, g.f1.y - g.drum.r + 2], 8, '#343a40');
    limb(c, [g.f0.x, g.f0.y + g.drum.r - 2, g.f1.x, g.f1.y + g.drum.r - 2], 8, '#343a40');
    ell(c, g.f0.x, g.f0.y, g.drum.r - 6, g.drum.r - 6, '#495057', 3);
    const on = this.magnetOn();
    if (on) { c.fillStyle = 'rgba(116,192,252,0.35)'; c.beginPath(); c.arc(g.drum.x, g.drum.y, g.drum.r + 22 + Math.sin(t * 20) * 3, 0, TAU); c.fill(); }
    c.save(); c.translate(g.drum.x, g.drum.y); c.rotate(t * 2);
    ell(c, 0, 0, g.drum.r, g.drum.r, on ? '#4dabf7' : this.hot > 0 ? '#ff8787' : '#868e96', 4);
    for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); limb(c, [0, 0, g.drum.r - 6, 0], 4, '#212529', 0); }
    c.restore();
    c.font = `26px ${FONT}`; c.fillStyle = OUT; c.fillText('🧲', g.drum.x, g.drum.y + 1);
    bigText(c, 'MAGNET', g.drum.x, g.drum.y - 120, 26, '#ffd43b');
    // Thermometer.
    const th = g.therm;
    rbox(c, th.x - 9, th.y, 18, 80, 9, '#f8f9fa', 3);
    const hh = 70 * this.heat;
    c.fillStyle = this.heat > 0.75 ? '#e03131' : this.heat > 0.4 ? '#ff922b' : '#40c057';
    c.fillRect(th.x - 5, th.y + 75 - hh, 10, hh);
    ell(c, th.x, th.y + 86, 12, 12, c.fillStyle, 3);
    if (this.hot > 0) bigText(c, 'TOO HOT!', th.x, th.y - 20, 20, '#ff6b6b');
    // Bins.
    for (const [b, label, n, col] of [[g.oreBin, 'ORE', this.ore, '#7a2e22'], [g.wasteBin, 'WASTE', this.waste, '#868e96']]) {
      rbox(c, b.x - b.w / 2, b.y - 16, b.w, 36, 6, '#495057', 4);
      const hh = Math.min(30, n * 2.5);
      if (n) { c.beginPath(); c.moveTo(b.x - b.w / 2 + 6, b.y - 16); c.quadraticCurveTo(b.x, b.y - 16 - hh * 2, b.x + b.w / 2 - 6, b.y - 16); c.closePath(); fillStroke(c, col, 3); }
      c.font = `800 15px ${FONT}`; c.fillStyle = '#fff'; c.fillText(`${label} ${n}`, b.x, b.y + 4);
    }
    // The rocks themselves.
    for (const p of this.pieces) {
      const r = p.big ? 17 : 10;
      drawBoulder(c, p.x, p.y, r, p.seed + 1, false, !p.ore);
      if (p.big && (p.st === 'deck' || p.st === 'b1')) { c.strokeStyle = 'rgba(255,212,59,' + (0.6 + Math.sin(t * 8) * 0.4) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, r + 9, 0, TAU); c.stroke(); }
      if (p.ore && (Math.floor(t * 3 + p.seed) % 3 === 0)) {   // twinkle
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(p.x + 4, p.y - r - 8); c.lineTo(p.x + 6, p.y - r - 2); c.lineTo(p.x + 12, p.y - r); c.lineTo(p.x + 6, p.y - r + 2); c.lineTo(p.x + 4, p.y - r + 8); c.lineTo(p.x + 2, p.y - r + 2); c.lineTo(p.x - 4, p.y - r); c.lineTo(p.x + 2, p.y - r - 2); c.closePath(); c.fill();
      }
    }
    for (const q of this.parts) { c.globalAlpha = Math.min(1, q.life * 2); ell(c, q.x, q.y, q.r, q.r, q.col, 0); }
    c.globalAlpha = 1;
    c.restore();
    // Stage banner: crush, screen, magnet.
    const stage = this.pieces.some(p => p.st === 'fines' || p.st === 'drum') ? 2 : this.pieces.some(p => p.st === 'deck' || p.st === 'b1' || p.st === 'back') ? 1 : 0;
    const bx = W / 2 - 150;
    rbox(c, bx, 88, 300, 50, 22, 'rgba(255,255,255,0.85)', 3);
    ['🔨', '〰️', '🧲'].forEach((icon, i) => {
      const x = bx + 50 + i * 100;
      if (i === stage && !this.done) ell(c, x, 113, 22, 22, '#ffd43b', 3);
      c.font = `24px ${FONT}`; c.fillStyle = OUT; c.fillText(icon, x, 114);
      if (i < 2) { c.font = `800 20px ${FONT}`; c.fillText('→', x + 50, 113); }
    });
    // Close button.
    ell(c, W - 50, 130, 30, 30, '#ffe3e3', 4);
    c.font = `28px ${FONT}`; c.fillStyle = OUT; c.fillText('✖', W - 50, 131);
    // Summary.
    if (this.done) {
      rbox(c, W / 2 - 220, 170, 440, 220, 24, '#fff9db', 5);
      bigText(c, this.perfect ? 'Plant Boss!' : 'Load done!', W / 2, 215, 40, '#f08c00');
      c.font = `800 26px ${FONT}`; c.fillStyle = OUT; c.fillText(`You made ${this.ore} iron ore!`, W / 2, 270);
      c.font = `30px ${FONT}`; c.fillText('⭐'.repeat(Math.min(8, this.stars)), W / 2, 315);
      if (this.doneT > 0.8) { c.font = `800 18px ${FONT}`; c.fillStyle = '#868e96'; c.fillText('tap to go back', W / 2, 360); }
    }
  },
};
