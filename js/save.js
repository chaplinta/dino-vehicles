// Auto-save to localStorage: world seed + changed tiles + player + stars + vehicles.
const SAVE_KEY = 'dinoVehicles.save.v1';
const Save = {
  V: 3,   // 3: the wild end of the world (jungle, volcano, desert, snow)
  timer: 0,
  exists() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } },
  wipe() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} },
  read() {
    try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  },
  write() {
    if (!Game.worldReady || Game.away) return;   // trips away aren't saved; Earth's save stays as it was
    const data = {
      v: this.V, seed: World.seed, diff: World.serializeDiff(), stars: Game.stars,
      player: this.playerSpot(),
      vehicles: typeof Vehicles !== 'undefined' ? Vehicles.serialize() : null,
      extra: Game.saveExtra ? Game.saveExtra() : null,
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* storage full or blocked */ }
  },
  // Where to save you: aboard the jet or rocket mid-journey, you're saved on the ground beside its home spot.
  playerSpot() {
    const v = Player.vehicle, home = v && (v.kind === 'jet' || v.kind === 'rocket') && v.s.state !== 'idle' ? Vehicles.homeSpot(v.kind) : null;
    if (home) { const x = home.x - home.f * 6 * TS, tx = Math.floor(x / TS); return { type: Player.type, x, y: World.groundBelow(tx, World.genSurf[tx] - 4) * TS - 0.01 }; }
    return { type: Player.type, x: Player.cx, y: v ? v.body.y : Player.body.y };
  },
  update(dt) {
    this.timer += dt;
    if (this.timer > 10) { this.timer = 0; this.write(); }
  },
};
addEventListener('visibilitychange', () => { if (document.hidden) Save.write(); });
addEventListener('pagehide', () => Save.write());
