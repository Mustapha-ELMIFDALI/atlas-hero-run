/* Atlas Hero Run — Wassim vs Rachid
 * Pseudo-3D three-lane endless runner on Canvas 2D. No build step, no dependencies.
 * World units are metres. z = distance ahead of Wassim, x = sideways, y = height.
 */
'use strict';
(function () {
  // ---------------------------------------------------------------- config
  const HERO = 'Wassim', DAD = 'Rachid';
  const LANE_W = 2.3, CAM_DIST = 5.2, NEAR = 0.45, FAR = 95;
  const HERO_H = 2.0, BEAST_H = 2.6;
  const JUMP_H = 1.5, SLIDE_T = 0.62;
  const START_SPEED = 13, MAX_SPEED = 33;
  const ZONE_LEN = 550;
  const POWER_T = { magnet: 10, shield: 12, dash: 4, double: 12 };

  const ASSETS = {
    cover: 'assets/cover/chase.jpg',
    hero_back: 'assets/hero/back.png', hero_front: 'assets/hero/front.png', hero_side: 'assets/hero/side.png',
    hero_slide: 'assets/hero/slide.png', hero_face_happy: 'assets/hero/face_happy.png',
    hero_face_smile: 'assets/hero/face_smile.png', hero_face_surprised: 'assets/hero/face_surprised.png',
    beast_back: 'assets/beast/back.png', beast_side: 'assets/beast/side.png', beast_front: 'assets/beast/front.png',
    beast_three_quarter: 'assets/beast/three_quarter.png', beast_face_angry: 'assets/beast/face_angry.png',
    beast_face_neutral: 'assets/beast/face_neutral.png',
    item_coin: 'assets/items/coin.png', item_magnet: 'assets/items/magnet.png', item_shield: 'assets/items/shield.png',
    item_lightning: 'assets/items/lightning.png', item_boost: 'assets/items/boost.png',
    obs_barrier: 'assets/obstacles/barrier.png', obs_crates: 'assets/obstacles/crates.png', obs_train: 'assets/obstacles/train.png',
    bg_city: 'assets/backgrounds/city.png', bg_market: 'assets/backgrounds/market.png', bg_gate: 'assets/backgrounds/gate.png',
    bg_atlas: 'assets/backgrounds/atlas.png', bg_night: 'assets/backgrounds/night.png',
  };
  for (let i = 1; i <= 5; i++) ASSETS['hero_run_' + i] = 'assets/hero/run_' + i + '.png';
  for (let i = 1; i <= 4; i++) ASSETS['hero_jump_' + i] = 'assets/hero/jump_' + i + '.png';

  const ZONES = [
    { key: 'city', name: 'Koutoubia Avenue', bg: 'bg_city', skyTop: '#2f7fd6', skyBot: '#cbe8ff', haze: '#f3dcc0',
      ground: '#e0aa6c', ground2: '#d49a5c', bed: '#8d6a50', props: ['palm', 'house', 'palm', 'house', 'lamp', 'palm'] },
    { key: 'market', name: 'Jemaa el-Fna Souk', bg: 'bg_market', skyTop: '#3a86d1', skyBot: '#ffe0b0', haze: '#f6d2a6',
      ground: '#d8a066', ground2: '#c98e55', bed: '#86634a', props: ['stall', 'stall', 'rug', 'pots', 'palm', 'stall'] },
    { key: 'gate', name: 'Bab Agnaou Gate', bg: 'bg_gate', skyTop: '#4a92dc', skyBot: '#ffd9a8', haze: '#f1c99a',
      ground: '#d39a60', ground2: '#c58a52', bed: '#7f5c44', props: ['wall', 'wall', 'palm', 'wall'], arches: true },
    { key: 'atlas', name: 'Atlas Foothills', bg: 'bg_atlas', skyTop: '#3d7fcf', skyBot: '#e4efff', haze: '#e8d6bd',
      ground: '#c98f58', ground2: '#ba804b', bed: '#7a5a43', props: ['kasbah', 'agave', 'rock', 'agave', 'palm'], bigMountains: true },
    { key: 'night', name: 'Lantern Night', bg: 'bg_night', skyTop: '#0b1540', skyBot: '#36407a', haze: '#2a2f5c',
      ground: '#6f5a63', ground2: '#64505a', bed: '#3c3036', props: ['palm', 'house', 'lamp', 'lamp', 'stall'], night: true },
  ];

  const DAD_LINES = ['Come back, habibi!', 'Bedtime, champ!', 'Tickle attack incoming!', 'Who ate my msemen?!', 'Hug time, Wassim!', 'Rawr! I see you!'];
  const CAUGHT_LINES = [
    `${DAD} wins a giant bear hug! Wassim is giggling too hard to run.`,
    `Tickle attack! ${DAD} says: "You're fast… but Baba is faster!"`,
    `Caught! Time to go home — Mama made tagine.`,
    `${DAD} scoops Wassim up like a sack of oranges. Ha!`,
    `"Gotcha, little hero!" Now Wassim owes ${DAD} a mint tea.`,
  ];

  // ---------------------------------------------------------------- utils
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const params = new URLSearchParams(location.search);
  const TEST = params.has('test');
  let rng = mulberry32(params.has('seed') ? +params.get('seed') : (Date.now() & 0xffffffff));
  const rand = (a = 0, b = 1) => a + (b - a) * rng();
  const pick = (arr) => arr[(rng() * arr.length) | 0];
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  function mix(c1, c2, t) {
    const a = hex(c1), b = hex(c2);
    return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
  }
  const reducedMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------------- storage
  const store = {
    data: { best: 0, bestCoins: 0, runs: 0, tutorialSeen: false, muted: false },
    load() { try { Object.assign(this.data, JSON.parse(localStorage.getItem('atlasHeroRun.v1') || '{}')); } catch (e) { /* storage blocked */ } },
    save() { try { localStorage.setItem('atlasHeroRun.v1', JSON.stringify(this.data)); } catch (e) { /* ignore */ } },
  };
  store.load();

  // ---------------------------------------------------------------- assets
  const IMG = {};
  const missing = [];
  function loadAssets(onProgress) {
    const keys = Object.keys(ASSETS);
    let done = 0;
    return Promise.all(keys.map((k) => new Promise((res) => {
      const img = new Image();
      const finish = (ok) => {
        IMG[k] = { img, ok, w: ok ? img.naturalWidth : 0, h: ok ? img.naturalHeight : 0 };
        if (!ok) { missing.push(k); console.warn('[AtlasHeroRun] missing asset, using fallback:', ASSETS[k]); }
        onProgress(++done / keys.length); res();
      };
      img.onload = () => finish(img.naturalWidth > 0);
      img.onerror = () => finish(false);
      img.src = ASSETS[k];
    })));
  }
  const FALLBACK_COL = { hero: '#d8302b', beast: '#2b2b33', item: '#ffcc33', obs: '#b9783f', bg: '#d99a5b', cover: '#c4572f' };
  function aspect(key, def) { const a = IMG[key]; return a && a.ok ? a.w / a.h : def; }
  // Draw sprite with its bottom-centre at (x, y). Falls back to a labelled shape if the PNG is missing.
  function sprite(c, key, x, y, w, h, opts) {
    const a = IMG[key];
    if (a && a.ok) {
      if (opts && opts.flip) { c.save(); c.translate(x, 0); c.scale(-1, 1); c.drawImage(a.img, -w / 2, y - h, w, h); c.restore(); }
      else c.drawImage(a.img, x - w / 2, y - h, w, h);
      return;
    }
    const col = FALLBACK_COL[key.split('_')[0]] || '#999';
    c.fillStyle = col;
    const r = Math.min(w, h) * 0.25;
    c.beginPath();
    if (c.roundRect) c.roundRect(x - w / 2, y - h, w, h, r); else c.rect(x - w / 2, y - h, w, h);
    c.fill();
    if (key.startsWith('item')) { c.fillStyle = '#fff8'; c.beginPath(); c.arc(x, y - h / 2, Math.min(w, h) * 0.3, 0, 7); c.fill(); }
    if (key.startsWith('hero') || key.startsWith('beast')) { c.fillStyle = '#f2c49b'; c.beginPath(); c.arc(x, y - h * 0.85, w * 0.28, 0, 7); c.fill(); }
  }

  // ---------------------------------------------------------------- audio (all synthesized)
  const Sound = {
    ctx: null, master: null, sfx: null, music: null, noiseBuf: null, timer: null, step: 0, nextT: 0, phrase: null,
    muted: store.data.muted,
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        const ctx = (this.ctx = new AC());
        this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.8; this.master.connect(ctx.destination);
        this.sfx = ctx.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
        this.music = ctx.createGain(); this.music.gain.value = 0.28; this.music.connect(this.master);
        const len = ctx.sampleRate; const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
      } catch (e) { this.ctx = null; }
    },
    setMuted(m) {
      this.muted = m; store.data.muted = m; store.save();
      if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02);
      document.querySelectorAll('.mute-ico').forEach((e) => (e.textContent = m ? '🔇' : '🔊'));
    },
    tone(f, dur, type = 'sine', vol = 0.2, to = null, delay = 0, bus = this.sfx) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
    },
    noise(dur, vol = 0.2, freq = 1200, type = 'bandpass', delay = 0, to = null, bus = this.sfx) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      s.buffer = this.noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t);
      if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + dur + 0.02);
    },
    coin() { this.tone(1318, 0.08, 'square', 0.07); this.tone(1976, 0.14, 'square', 0.06, null, 0.06); },
    jump() { this.tone(330, 0.22, 'triangle', 0.22, 760); this.noise(0.15, 0.06, 2000, 'highpass'); },
    slide() { this.noise(0.35, 0.18, 2500, 'bandpass', 0, 400); },
    lane() { this.noise(0.08, 0.06, 3000, 'highpass'); },
    bump() { this.tone(160, 0.3, 'sine', 0.4, 60); this.noise(0.2, 0.25, 600, 'lowpass'); this.tone(500, 0.12, 'square', 0.06, 250, 0.05); },
    power() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.15, null, i * 0.07)); },
    shieldPop() { this.tone(900, 0.25, 'sine', 0.2, 200); this.noise(0.25, 0.12, 4000, 'highpass'); },
    roar() { // a silly, not-scary "rawr"
      if (!this.ctx) return;
      this.tone(140, 0.55, 'sawtooth', 0.12, 90); this.tone(210, 0.5, 'square', 0.05, 120, 0.03);
      this.noise(0.45, 0.08, 500, 'bandpass', 0, 200);
    },
    caught() { [660, 520, 400, 300].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.2, f * 0.92, i * 0.13)); this.tone(880, 0.5, 'sine', 0.12, 1760, 0.6); },
    startMusic() {
      if (!this.ctx || this.timer) return;
      // Hijaz-flavoured melody over a maqsum darbuka rhythm.
      const scale = [293.66, 311.13, 369.99, 392, 440, 466.16, 523.25, 587.33];
      let idx = 4; this.phrase = [];
      for (let i = 0; i < 16; i++) { idx = clamp(idx + ((Math.random() * 5) | 0) - 2, 0, 7); this.phrase.push(Math.random() < 0.2 ? 0 : scale[idx]); }
      this.step = 0; this.nextT = this.ctx.currentTime + 0.05;
      const stepDur = 60 / 104 / 2;
      this.timer = setInterval(() => {
        if (!this.ctx) return;
        while (this.nextT < this.ctx.currentTime + 0.12) {
          const s = this.step % 8, delay = this.nextT - this.ctx.currentTime;
          if (s === 0 || s === 4) { this.tone(92, 0.22, 'sine', 0.5, 55, delay, this.music); this.tone(73.4, 0.5, 'triangle', 0.18, null, delay, this.music); }
          if (s === 1 || s === 3 || s === 6) this.noise(0.06, 0.16, 5000, 'highpass', delay, null, this.music);
          if (s === 7 && Math.random() < 0.5) this.noise(0.04, 0.1, 6000, 'highpass', delay, null, this.music);
          if (this.step % 2 === 0) {
            const f = this.phrase[(this.step / 2) % 16];
            if (f) { this.tone(f, 0.34, 'sawtooth', 0.05, f * 0.995, delay, this.music); this.tone(f * 2, 0.18, 'triangle', 0.03, null, delay, this.music); }
          }
          this.step++; this.nextT += stepDur;
        }
      }, 30);
    },
    stopMusic() { clearInterval(this.timer); this.timer = null; },
  };

  // ---------------------------------------------------------------- canvas & layout
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const L = { W: 0, H: 0, dpr: 1, s0: 1, F: 1, horizon: 0, feet: 0, camH: 3, cx: 0 };
  function resize() {
    L.dpr = Math.min(window.devicePixelRatio || 1, 2);
    L.W = window.innerWidth; L.H = window.innerHeight;
    canvas.width = Math.round(L.W * L.dpr); canvas.height = Math.round(L.H * L.dpr);
    const portrait = L.H > L.W;
    const laneSpacing = Math.min(L.W * (portrait ? 0.31 : 0.3), L.H * 0.34);
    L.s0 = laneSpacing / LANE_W;
    L.F = L.s0 * CAM_DIST;
    L.feet = L.H * (portrait ? 0.76 : 0.84);
    L.horizon = L.H * (portrait ? 0.4 : 0.36);
    L.camH = (L.feet - L.horizon) / L.s0;
    L.cx = L.W / 2;
    buildSkyline();
  }
  let camX = 0;
  // world -> screen. Returns null when behind the near plane.
  function proj(x, y, z) {
    const d = z + CAM_DIST;
    if (d < NEAR) return null;
    const s = L.F / d;
    return { x: L.cx + (x - camX) * s, y: L.horizon + (L.camH - y) * s, s };
  }

  // ---------------------------------------------------------------- game state
  const G = {
    state: 'loading', dist: 0, speed: START_SPEED, score: 0, coins: 0, time: 0, runTime: 0,
    objects: [], props: [], particles: [],
    nextRow: 0, lastSafe: [0, 1, 2], laneBlock: [0, 0, 0], nextPower: 0, nextProp: [0, 0], nextArch: 0,
    power: { magnet: 0, shield: 0, dash: 0, double: 0 },
    shake: 0, zone: -1, caughtT: 0, flash: 0, lineIdx: 0, autoSpawn: true, slowmo: 1,
  };
  const P = { lane: 1, from: 1, x: 0, y: 0, vy: 0, air: false, slide: 0, stumble: 0, invuln: 0, phase: 0, lean: 0, queued: null, queuedT: 0, dustT: 0 };
  const B = { gap: 1, x: -1, z: -3, y: 0, phase: 0, say: '', sayT: 0, pounce: 0 };

  const laneX = (l) => (l - 1) * LANE_W;
  function zoneAt(wz) { return ZONES[Math.floor(Math.max(0, wz) / ZONE_LEN) % ZONES.length]; }
  function difficulty() { return clamp(G.dist / 3000, 0, 1); }

  function resetRun() {
    G.dist = 0; G.speed = START_SPEED; G.score = 0; G.coins = 0; G.runTime = 0;
    G.objects = []; G.particles = []; G.props = [];
    G.nextRow = 60; G.lastSafe = [0, 1, 2]; G.laneBlock = [-1e9, -1e9, -1e9]; G.nextPower = 260; G.nextProp = [0, 0]; G.nextArch = 0;
    for (const k in G.power) G.power[k] = 0;
    G.shake = 0; G.zone = -1; G.caughtT = 0; G.flash = 0;
    Object.assign(P, { lane: 1, from: 1, x: 0, y: 0, vy: 0, air: false, slide: 0, stumble: 0, invuln: 0, phase: 0, lean: 0, queued: null });
    Object.assign(B, { gap: 0.3, x: -1, z: -2, y: 0, say: 'Come here, ' + HERO + '!', sayT: 2.2, pounce: 0 });
    camX = 0;
    spawnProps();
  }

  // ---------------------------------------------------------------- spawning
  const OBS = {
    crates: { key: 'obs_crates', w: 1.85, h: 1.3, len: 1.3, clearY: 1.15, action: 'jump' },
    barrier: { key: 'obs_barrier', w: 2.1, h: 1.95, len: 0.45, needSlide: true, action: 'slide' },
    train: { key: 'obs_train', w: 2.05, h: 2.75, len: 12, action: 'lane' },
  };
  function addObstacle(type, lane, wz, extra) {
    const o = Object.assign({ kind: 'obs', type, lane, x: laneX(lane), wz, hit: false, knock: 0, vz: 0 }, OBS[type], extra || {});
    G.objects.push(o);
    if (type === 'train') G.laneBlock[lane] = Math.max(G.laneBlock[lane], wz + o.len + (o.vz ? 0 : 0));
    return o;
  }
  function addCoin(lane, wz, y = 0.75) { G.objects.push({ kind: 'coin', lane, x: laneX(lane), wz, y, got: false, fly: 0 }); }
  function addPower(type, lane, wz) { G.objects.push({ kind: 'power', type, lane, x: laneX(lane), wz, y: 1.05, got: false }); }

  function makeRow() {
    const d = difficulty();
    const R = G.nextRow;
    const gapT = lerp(1.9, 1.05, d) + rand(0, 0.5); // seconds between rows
    const free = [0, 1, 2].filter((l) => G.laneBlock[l] < R - 3);
    if (free.length === 0) { G.nextRow = Math.min(...G.laneBlock) + 6; return; }
    // lanes reachable from last row's safe lanes in the time available
    const dt = (R - (G.prevRow || 0)) / G.speed;
    const reach = free.filter((l) => G.lastSafe.some((s) => Math.abs(s - l) <= (dt > 0.75 ? 2 : 1)));
    const safeCands = reach.length ? reach : free;
    const roll = rng();
    let safe = [];
    const blockedNow = [0, 1, 2].filter((l) => !free.includes(l));
    if (roll < 0.12 + 0.08 * (1 - d)) {
      // breather: coins only
      safe = free.slice();
    } else if (roll < 0.42) {
      // single obstacle
      const l = pick(free); const t = pickType(d, true);
      addObstacle(t, l, R);
      safe = free.filter((x) => x !== l || t !== 'train');
      if (t !== 'train') safe = free.slice();
      if (!safe.some((s) => safeCands.includes(s))) safe = free.filter((x) => x !== l);
    } else if (roll < 0.72 || free.length < 3) {
      // block all but one safe lane
      const s = pick(safeCands);
      for (const l of free) if (l !== s) addObstacle(pickType(d, true), l, R + (rng() < 0.3 ? rand(0, 3) : 0));
      safe = [s];
    } else if (roll < 0.86) {
      // full wall of jumpable/slidable obstacles (every lane passable with an action)
      const t = rng() < 0.5 ? 'crates' : 'barrier';
      for (const l of free) addObstacle(rng() < 0.75 ? t : (t === 'crates' ? 'barrier' : 'crates'), l, R);
      safe = free.slice();
    } else {
      // trains in two lanes, maybe one coming at you
      const s = pick(safeCands);
      const moving = d > 0.25 && rng() < 0.5;
      for (const l of free) {
        if (l === s) continue;
        const o = addObstacle('train', l, R + rand(0, 6), { len: rand(10, 18) });
        if (moving && l === free.find((x) => x !== s)) { o.vz = rand(5, 8); o.wz += 25; G.laneBlock[l] = o.wz + o.len + 60; }
      }
      safe = [s];
    }
    void blockedNow;
    // coins leading into the row along a safe lane (or arcing over crates)
    if (rng() < 0.75) {
      const cl = pick(safe.length ? safe : free);
      const ob = G.objects.find((o) => o.kind === 'obs' && o.lane === cl && Math.abs(o.wz - R) < 4 && o.type === 'crates');
      const n = 6;
      for (let i = 0; i < n; i++) {
        const wz = R - 14 + i * 2.6;
        if (G.laneBlock[cl] > wz - 1 && G.laneBlock[cl] < 1e8 && !ob) continue;
        let y = 0.75;
        if (ob) { const u = (wz - (R - 6)) / 9; y = u > 0 && u < 1 ? 0.75 + 1.6 * Math.sin(Math.PI * u) : 0.75; }
        addCoin(cl, wz, y);
      }
    }
    if (R > G.nextPower) {
      const pl = pick(safe.length ? safe : free);
      addPower(pick(['magnet', 'shield', 'dash', 'double', 'magnet', 'shield']), pl, R - 7);
      G.nextPower = R + rand(320, 520);
    }
    G.lastSafe = safe.length ? safe : free;
    G.prevRow = R;
    G.nextRow = R + Math.max(14, G.speed * gapT);
  }
  function pickType(d, allowTrain) {
    const r = rng();
    if (allowTrain && r < 0.18 + 0.22 * d) return 'train';
    return r < 0.62 ? 'crates' : 'barrier';
  }

  // roadside scenery
  function spawnProps() {
    const ahead = G.dist + FAR + 10;
    for (let side = 0; side < 2; side++) {
      while (G.nextProp[side] < ahead) {
        const wz = Math.max(G.nextProp[side], G.dist - 3);
        const z = zoneAt(wz);
        const type = pick(z.props);
        const sgn = side === 0 ? -1 : 1;
        const p = { kind: 'prop', type, side: sgn, wz, seed: rng(), night: !!z.night };
        const edge = LANE_W * 1.5 + 0.9;
        if (type === 'house' || type === 'wall' || type === 'kasbah') {
          p.len = type === 'wall' ? rand(10, 16) : rand(5, 9);
          p.depth = rand(3, 5); p.h = type === 'wall' ? rand(3.6, 4.4) : type === 'kasbah' ? rand(6, 8.5) : rand(3.5, 6.5);
          p.xi = sgn * (edge + rand(1.2, 2.6));
          p.col = pick(['#c96f4a', '#d6865a', '#b95f3d', '#cf7b52', '#e09a67']);
          G.nextProp[side] = wz + p.len + rand(0.5, 3);
        } else if (type === 'stall') {
          p.len = rand(3.5, 5); p.xi = sgn * (edge + 0.5);
          p.col = pick(['#d43c3c', '#2a7fd4', '#f4a83a', '#2a9d8f', '#8e44ad']);
          p.col2 = pick(['#fff4e2', '#ffd166']);
          G.nextProp[side] = wz + p.len + rand(0.6, 2.5);
        } else {
          p.xi = sgn * (edge + (type === 'lamp' ? 0.3 : rand(0.6, 3.5)));
          p.h = type === 'palm' ? rand(5.5, 8) : type === 'lamp' ? 3.2 : type === 'rug' ? 2.6 : 1;
          G.nextProp[side] = wz + (type === 'palm' ? rand(5, 11) : rand(4, 8));
        }
        G.props.push(p);
      }
    }
    // gates spanning the track
    while (G.nextArch < ahead) {
      const z = zoneAt(G.nextArch);
      if (z.arches && G.nextArch > 30) G.props.push({ kind: 'prop', type: 'arch', wz: G.nextArch, side: 0 });
      G.nextArch += z.arches ? rand(90, 140) : 60;
    }
  }

  // ---------------------------------------------------------------- input
  const actions = {
    left() { if (G.state !== 'playing') return; changeLane(-1); },
    right() { if (G.state !== 'playing') return; changeLane(1); },
    jump() { if (G.state !== 'playing') return; doJump(); },
    slide() { if (G.state !== 'playing') return; doSlide(); },
  };
  function changeLane(dir) {
    const t = clamp(P.lane + dir, 0, 2);
    if (t === P.lane) { G.shake = Math.max(G.shake, 0.08); return; }
    P.from = P.lane; P.lane = t; Sound.lane();
  }
  function gravity() { return 34 * Math.pow(G.speed / START_SPEED, 0.55); }
  function doJump() {
    if (P.air) { P.queued = 'jump'; P.queuedT = 0.18; return; }
    const g = gravity();
    P.slide = 0; P.air = true; P.vy = Math.sqrt(2 * g * JUMP_H); Sound.jump();
  }
  function doSlide() {
    if (P.air) { P.vy = Math.min(P.vy, -18); P.queued = 'slide'; P.queuedT = 0.5; return; } // fast-fall then slide
    if (P.slide <= 0) Sound.slide();
    P.slide = SLIDE_T;
  }
  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'slide', KeyS: 'slide',
  };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); togglePause(); return; }
    if (e.code === 'KeyM') { Sound.setMuted(!Sound.muted); return; }
    if (e.code === 'Enter' && (G.state === 'title' || G.state === 'over')) {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
      e.preventDefault(); startRun(); return;
    }
    const a = KEYMAP[e.code];
    if (a && G.state === 'playing') { e.preventDefault(); if (!e.repeat) actions[a](); }
  });
  // swipes on the play area
  let sw = null;
  canvas.addEventListener('pointerdown', (e) => { sw = { x: e.clientX, y: e.clientY, done: false, id: e.pointerId }; Sound.init(); });
  canvas.addEventListener('pointermove', (e) => {
    if (!sw || sw.done || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (Math.hypot(dx, dy) < 28) return;
    sw.done = true;
    if (Math.abs(dx) > Math.abs(dy)) actions[dx > 0 ? 'right' : 'left']();
    else actions[dy > 0 ? 'slide' : 'jump']();
  });
  const endSwipe = () => (sw = null);
  canvas.addEventListener('pointerup', endSwipe); canvas.addEventListener('pointercancel', endSwipe);
  document.querySelectorAll('.ctl').forEach((b) => {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); Sound.init(); b.classList.add('pressed'); actions[b.dataset.act](); });
    const up = () => b.classList.remove('pressed');
    b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up);
    b.addEventListener('click', (e) => { if (e.detail === 0) actions[b.dataset.act](); }); // keyboard activation
  });

  // ---------------------------------------------------------------- simulation
  function update(dt) {
    G.time += dt;
    if (G.state === 'playing') simulate(dt);
    else if (G.state === 'caught') caughtAnim(dt);
    else if (G.state === 'title' || G.state === 'tutorial' || G.state === 'over') attract(dt);
    updateParticles(dt);
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2);
  }
  function attract(dt) {
    G.speed = 8; G.dist += G.speed * dt; P.phase += dt * 9; camX = lerp(camX, Math.sin(G.time * 0.3) * 0.8, dt);
    spawnProps(); cullBehind();
    P.x = 0; P.y = 0;
  }
  function simulate(dt) {
    G.runTime += dt;
    const dashMul = G.power.dash > 0 ? 1.55 : 1;
    const stumbleMul = P.stumble > 0 ? 0.6 : 1;
    const base = Math.min(MAX_SPEED, START_SPEED + G.runTime * 0.16 + G.dist * 0.0018);
    G.speed = lerp(G.speed, base * dashMul * stumbleMul, 1 - Math.exp(-dt * 4));
    const dz = G.speed * dt;
    G.dist += dz;
    G.score += dz * (G.power.double > 0 ? 2 : 1);

    // power timers
    for (const k in G.power) if (G.power[k] > 0) { G.power[k] = Math.max(0, G.power[k] - dt); if (G.power[k] === 0 && k === 'dash') P.invuln = Math.max(P.invuln, 1); }

    // player motion
    const tx = laneX(P.lane);
    const prevX = P.x;
    const latSpeed = LANE_W / 0.15;
    P.x += clamp(tx - P.x, -latSpeed * dt, latSpeed * dt);
    P.lean = lerp(P.lean, (P.x - prevX) / dt / latSpeed, 1 - Math.exp(-dt * 14));
    if (P.air) {
      P.vy -= gravity() * dt; P.y += P.vy * dt;
      if (P.y <= 0) {
        P.y = 0; P.vy = 0; P.air = false; burstDust(6);
        if (P.queued === 'jump' && P.queuedT > 0) doJump();
        else if (P.queued === 'slide' && P.queuedT > 0) { Sound.slide(); P.slide = SLIDE_T; }
        P.queued = null;
      }
    }
    if (P.queuedT > 0) P.queuedT -= dt;
    if (P.slide > 0) P.slide = Math.max(0, P.slide - dt);
    if (P.stumble > 0) P.stumble = Math.max(0, P.stumble - dt);
    if (P.invuln > 0) P.invuln = Math.max(0, P.invuln - dt);
    P.phase += dt * (8 + G.speed * 0.35);
    camX = lerp(camX, P.x * 0.55, 1 - Math.exp(-dt * 6));

    if (!P.air) { P.dustT -= dt; if (P.dustT <= 0) { P.dustT = 0.06; dust(); } }

    // dad
    B.gap = Math.min(1, B.gap + dt * 0.062);
    B.phase += dt * 10;
    if (B.sayT > 0) B.sayT -= dt;

    // spawn & move world
    if (G.autoSpawn) while (G.nextRow < G.dist + FAR) makeRow();
    spawnProps();
    for (const o of G.objects) if (o.vz) o.wz -= o.vz * dt;
    collide(dt);
    cullBehind();

    // zones
    const zi = Math.floor(G.dist / ZONE_LEN) % ZONES.length;
    if (zi !== G.zone) { G.zone = zi; showPostcard(ZONES[zi]); }
  }
  function cullBehind() {
    const lim = G.dist - CAM_DIST - 2;
    G.objects = G.objects.filter((o) => o.wz + (o.len || 0) > lim && !(o.got && o.fly > 1));
    G.props = G.props.filter((p) => p.wz + (p.len || 0) > lim);
  }
  function collide(dt) {
    const px = P.x, py = P.y;
    for (const o of G.objects) {
      const rz = o.wz - G.dist;
      if (o.kind === 'coin' || o.kind === 'power') {
        if (o.got) { o.fly += dt * 3.5; continue; }
        const magnet = o.kind === 'coin' && (G.power.magnet > 0 || G.power.dash > 0) && rz < 16 && rz > -1;
        if (magnet) { o.x = lerp(o.x, px, 1 - Math.exp(-dt * 10)); o.y = lerp(o.y, py + 0.9, 1 - Math.exp(-dt * 10)); o.wz = lerp(o.wz, G.dist, 1 - Math.exp(-dt * 9)); }
        if (Math.abs(rz) < 0.9 && Math.abs(o.x - px) < 1.0 && Math.abs(o.y - (py + 0.8)) < 1.3) collect(o);
        continue;
      }
      if (o.hit) { o.knock += dt; continue; }
      const len = o.len;
      if (!(rz < 0.35 && rz + len > -0.35)) continue;
      if (Math.abs(o.x - px) > o.w / 2 + 0.25) continue;
      // vertical clearance
      if (o.type === 'crates' && py > o.clearY) continue;
      if (o.type === 'barrier' && P.slide > 0 && !P.air) continue;
      // side bump while changing lanes into an obstacle: bounce back
      const sideBump = Math.abs(P.x - laneX(P.lane)) > 0.2 && o.lane === P.lane && rz < -0.1;
      hitObstacle(o, sideBump);
    }
  }
  function hitObstacle(o, sideBump) {
    if (G.power.dash > 0 || P.invuln > 0) {
      if (G.power.dash > 0) { o.hit = true; smash(o); }
      return;
    }
    if (G.power.shield > 0) {
      G.power.shield = 0; P.invuln = 1.2; o.hit = true; smash(o); Sound.shieldPop(); G.flash = 0.6; return;
    }
    o.hit = true; Sound.bump(); G.shake = reducedMotion ? 0.1 : 0.35;
    if (sideBump) { P.lane = P.from; }
    if (o.type === 'train' && !sideBump) { caught('train'); return; }
    if (B.gap < 0.55) { caught('stumble'); return; }
    P.stumble = 0.8; P.invuln = 0.9; B.gap = 0.16;
    dadSay(); Sound.roar();
    if (o.type === 'crates') smash(o);
  }
  function dadSay() { B.say = DAD_LINES[(G.lineIdx++) % DAD_LINES.length]; B.sayT = 1.8; }
  function collect(o) {
    o.got = true; o.fly = 0;
    if (o.kind === 'coin') {
      G.coins++; G.score += 10 * (G.power.double > 0 ? 2 : 1); Sound.coin(); sparkle(o.x, o.y, o.wz, '#ffd84d');
    } else {
      G.power[o.type] = POWER_T[o.type]; Sound.power(); sparkle(o.x, o.y, o.wz, '#7fd3ff', 18);
      if (o.type === 'dash') { B.gap = 1; }
    }
  }
  function caught(reason) {
    G.state = 'caught'; G.caughtT = 0; B.pounce = 0; B.say = reason === 'train' ? 'Oof! Gotcha!' : 'Gotcha, habibi!'; B.sayT = 3;
    Sound.caught(); Sound.stopMusic();
    hideHud();
  }
  function caughtAnim(dt) {
    G.caughtT += dt;
    G.speed = lerp(G.speed, 0, 1 - Math.exp(-dt * 5));
    G.dist += G.speed * dt;
    B.gap = Math.max(-0.25, B.gap - dt * 1.4);
    B.phase += dt * 8;
    B.pounce = clamp(G.caughtT / 0.8, 0, 1);
    P.y = Math.max(0, P.y - dt * 6); P.air = false; P.slide = 0;
    if (G.caughtT > 0.6 && Math.random() < 0.3) hearts();
    if (G.caughtT > 1.6) gameOver();
  }

  // ---------------------------------------------------------------- particles
  function dust() {
    if (G.particles.length > 260) return;
    G.particles.push({ t: 'dust', x: P.x + rand(-0.3, 0.3), y: 0.05, wz: G.dist - 0.2, vx: rand(-0.6, 0.6), vy: rand(0.3, 1.1), vz: rand(-0.4, 0.4), life: 0.5, max: 0.6, r: rand(0.1, 0.22) });
  }
  function burstDust(n) { for (let i = 0; i < n; i++) dust(); }
  function sparkle(x, y, wz, col, n = 8) {
    for (let i = 0; i < n; i++) G.particles.push({ t: 'spark', x, y, wz, vx: rand(-2.5, 2.5), vy: rand(-1, 3), vz: rand(-2, 2) + G.speed * 0.9, life: 0.5, max: 0.5, r: rand(0.06, 0.14), col });
  }
  function smash(o) {
    const col = o.type === 'crates' ? '#a8692f' : o.type === 'barrier' ? '#e8483c' : '#c62f2a';
    for (let i = 0; i < 14; i++) G.particles.push({ t: 'chunk', x: o.x + rand(-0.8, 0.8), y: rand(0.2, 1.2), wz: o.wz, vx: rand(-4, 4), vy: rand(2, 7), vz: rand(2, 10), life: 0.9, max: 0.9, r: rand(0.1, 0.25), col });
  }
  function hearts() {
    G.particles.push({ t: 'heart', x: P.x + rand(-0.8, 0.4), y: rand(1.2, 2.2), wz: G.dist - 0.6, vx: rand(-0.5, 0.5), vy: rand(1, 2), vz: 0, life: 1.2, max: 1.2, r: rand(0.18, 0.3) });
  }
  function updateParticles(dt) {
    for (const p of G.particles) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.wz += p.vz * dt;
      if (p.t === 'chunk') p.vy -= 18 * dt;
      if (p.t === 'dust') { p.vy *= 0.96; p.r += dt * 0.25; }
    }
    G.particles = G.particles.filter((p) => p.life > 0 && p.y > -0.5);
  }

  // ---------------------------------------------------------------- rendering
  let skyline = null;
  function buildSkyline() {
    const r = mulberry32(7);
    const pts = [], pts2 = [];
    for (let i = 0; i <= 40; i++) { pts.push(r()); pts2.push(r()); }
    skyline = { pts, pts2, stars: Array.from({ length: 80 }, () => [r(), r() * 0.9, r()]) };
  }
  function zoneBlend() {
    const zi = Math.floor(G.dist / ZONE_LEN);
    const into = G.dist - zi * ZONE_LEN;
    const a = ZONES[zi % ZONES.length], b = ZONES[(zi + 1) % ZONES.length];
    const t = clamp((into - (ZONE_LEN - 80)) / 80, 0, 1);
    return { a, b, t };
  }
  const zc = (zb, k) => (zb.t > 0 ? mix(zb.a[k], zb.b[k], zb.t) : zb.a[k]);

  function render() {
    const c = ctx;
    c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    if (G.shake > 0 && !reducedMotion) c.translate(rand(-1, 1) * G.shake * 14, rand(-1, 1) * G.shake * 10);
    const zb = zoneBlend();
    drawSky(c, zb);
    drawGround(c, zb);
    // painter's sort: far first
    const list = [];
    for (const p of G.props) list.push({ z: p.wz - G.dist + (p.type === 'arch' ? 0 : 0.01), o: p });
    for (const o of G.objects) list.push({ z: o.wz - G.dist, o });
    const showPlayer = G.state === 'playing' || G.state === 'caught' || G.state === 'paused';
    if (showPlayer) list.push({ z: 0, o: { kind: 'player' } });
    if (showPlayer && B.gap < 0.999) list.push({ z: beastZ(), o: { kind: 'beast' } });
    for (const p of G.particles) list.push({ z: p.wz - G.dist, o: p, part: true });
    list.sort((a, b) => b.z - a.z);
    const night = zb.t > 0.5 ? !!zb.b.night : !!zb.a.night;
    for (const it of list) {
      if (it.z > FAR) continue;
      const fog = clamp((it.z - 45) / (FAR - 45), 0, 1);
      c.globalAlpha = 1 - fog * 0.9;
      if (it.part) drawParticle(c, it.o, it.z);
      else if (it.o.kind === 'prop') drawProp(c, it.o, it.z, night);
      else if (it.o.kind === 'obs') drawObstacle(c, it.o, it.z, night);
      else if (it.o.kind === 'coin') drawCoin(c, it.o, it.z);
      else if (it.o.kind === 'power') drawPower(c, it.o, it.z);
      else if (it.o.kind === 'player') drawHero(c);
      else if (it.o.kind === 'beast') drawBeast(c);
    }
    c.globalAlpha = 1;
    drawSpeedLines(c);
    if (night) { // warm vignette at night
      const g = c.createRadialGradient(L.cx, L.feet, L.H * 0.2, L.cx, L.feet, L.H * 0.9);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(5,8,30,0.45)');
      c.fillStyle = g; c.fillRect(0, 0, L.W, L.H);
    }
    if (G.flash > 0) { c.fillStyle = `rgba(150,220,255,${G.flash * 0.35})`; c.fillRect(0, 0, L.W, L.H); }
    if (P.stumble > 0 && G.state === 'playing') { c.fillStyle = `rgba(255,80,40,${P.stumble * 0.18})`; c.fillRect(0, 0, L.W, L.H); }
  }

  function drawSky(c, zb) {
    const g = c.createLinearGradient(0, 0, 0, L.horizon);
    g.addColorStop(0, zc(zb, 'skyTop')); g.addColorStop(1, zc(zb, 'skyBot'));
    c.fillStyle = g; c.fillRect(0, 0, L.W, L.horizon + 2);
    const nightAmt = (zb.a.night ? 1 - zb.t : 0) + (zb.b.night ? zb.t : 0);
    if (nightAmt > 0.01) {
      c.globalAlpha = nightAmt;
      c.fillStyle = '#fff';
      for (const s of skyline.stars) { const tw = 0.6 + 0.4 * Math.sin(G.time * 2 + s[2] * 20); c.globalAlpha = nightAmt * tw; c.fillRect(s[0] * L.W, s[1] * L.horizon * 0.8, 1.6, 1.6); }
      c.globalAlpha = nightAmt;
      const mx = L.W * 0.78, my = L.horizon * 0.28, mr = Math.max(18, L.H * 0.035);
      const mg = c.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 3);
      mg.addColorStop(0, 'rgba(255,250,220,.5)'); mg.addColorStop(1, 'rgba(255,250,220,0)');
      c.fillStyle = mg; c.beginPath(); c.arc(mx, my, mr * 3, 0, 7); c.fill();
      c.fillStyle = '#fff8dc'; c.beginPath(); c.arc(mx, my, mr, 0, 7); c.fill();
      c.globalAlpha = 1;
    } else {
      // sun glow + a few clouds
      const sx = L.W * 0.2, sy = L.horizon * 0.3;
      const sg = c.createRadialGradient(sx, sy, 4, sx, sy, L.H * 0.18);
      sg.addColorStop(0, 'rgba(255,245,200,.85)'); sg.addColorStop(1, 'rgba(255,245,200,0)');
      c.fillStyle = sg; c.fillRect(0, 0, L.W, L.horizon);
      c.fillStyle = 'rgba(255,255,255,.75)';
      for (let i = 0; i < 4; i++) {
        const x = ((i * 0.31 + G.time * 0.004 + G.dist * 0.00015) % 1.2 - 0.1) * L.W, y = L.horizon * (0.15 + i * 0.12);
        const w = L.W * 0.12;
        c.beginPath(); c.ellipse(x, y, w, w * 0.22, 0, 0, 7); c.ellipse(x + w * 0.4, y - w * 0.1, w * 0.5, w * 0.25, 0, 0, 7); c.fill();
      }
    }
    // mountains (Atlas), snowy caps
    const big = (zb.a.bigMountains ? 1 - zb.t : 0) + (zb.b.bigMountains ? zb.t : 0);
    const mh = L.H * (0.09 + 0.08 * big);
    const par = -camX * 4;
    c.fillStyle = nightAmt > 0.5 ? '#2c3363' : mix('#8a9cc4', '#2c3363', nightAmt);
    const pts = skyline.pts, n = pts.length - 1, step = (L.W * 1.4) / n;
    const base = L.horizon + 1;
    c.beginPath(); c.moveTo(-L.W * 0.2 + par, base);
    const peaks = [];
    for (let i = 0; i <= n; i++) {
      const x = -L.W * 0.2 + par + i * step, y = base - mh * (0.35 + 0.65 * pts[i]);
      c.lineTo(x, y); peaks.push([x, y]);
    }
    c.lineTo(L.W * 1.2 + par, base); c.closePath(); c.fill();
    c.fillStyle = nightAmt > 0.5 ? '#9aa6d6' : '#ffffff';
    for (let i = 1; i < n; i++) {
      const [x, y] = peaks[i];
      if (pts[i] > 0.55 && pts[i] >= pts[i - 1] && pts[i] >= pts[i + 1]) {
        const cap = mh * 0.25;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - step * 0.45, y + cap); c.lineTo(x - step * 0.15, y + cap * 0.75); c.lineTo(x + step * 0.1, y + cap); c.lineTo(x + step * 0.45, y + cap); c.closePath(); c.fill();
      }
    }
    // city skyline silhouette: walls, domes and a minaret (Koutoubia-like)
    const silCol = nightAmt > 0.5 ? '#1d2147' : mix('#c98a62', '#1d2147', nightAmt);
    c.fillStyle = silCol;
    const p2 = skyline.pts2, sh = L.H * 0.05, par2 = -camX * 9;
    c.beginPath(); c.moveTo(-L.W * 0.3 + par2, base);
    for (let i = 0; i <= n; i++) {
      const x = -L.W * 0.3 + par2 + i * step * 1.15, y = base - sh * (0.3 + 0.7 * p2[i]);
      c.lineTo(x, y); c.lineTo(x + step * 0.7, y);
    }
    c.lineTo(L.W * 1.3, base); c.closePath(); c.fill();
    for (let i = 3; i < n; i += 7) { // domes
      const x = -L.W * 0.3 + par2 + i * step * 1.15, r = sh * 0.5;
      c.beginPath(); c.arc(x, base - sh * 0.8, r, Math.PI, 0); c.fill();
    }
    // minaret
    const mxx = L.W * 0.66 + par2 * 0.8, mw = Math.max(14, L.H * 0.028), mhh = L.H * 0.17;
    c.fillStyle = nightAmt > 0.5 ? '#2a2550' : mix('#d48f5e', '#2a2550', nightAmt);
    c.fillRect(mxx - mw / 2, base - mhh, mw, mhh);
    c.fillRect(mxx - mw * 0.6, base - mhh - mw * 0.12, mw * 1.2, mw * 0.18);
    c.fillRect(mxx - mw * 0.25, base - mhh - mw * 0.75, mw * 0.5, mw * 0.65);
    c.fillStyle = nightAmt > 0.5 ? '#ffd36e' : '#7a3a22';
    for (let k = 0; k < 3; k++) c.fillRect(mxx - mw * 0.15, base - mhh * (0.3 + k * 0.22), mw * 0.3, mw * 0.45);
    c.fillStyle = '#e8c35a'; c.beginPath(); c.arc(mxx, base - mhh - mw * 0.95, mw * 0.12, 0, 7); c.fill();
    // haze band at horizon
    const hz = c.createLinearGradient(0, L.horizon - L.H * 0.05, 0, L.horizon + 2);
    hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(1, zc(zb, 'haze'));
    c.fillStyle = hz; c.globalAlpha = 0.65; c.fillRect(0, L.horizon - L.H * 0.05, L.W, L.H * 0.05 + 2); c.globalAlpha = 1;
  }

  function quad(c, a, b, d, e) { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(d.x, d.y); c.lineTo(e.x, e.y); c.closePath(); }
  function drawGround(c, zb) {
    const zNear = -CAM_DIST + NEAR + 0.05;
    c.fillStyle = zc(zb, 'ground'); c.fillRect(0, L.horizon, L.W, L.H - L.horizon);
    // cross-bands for speed feel
    c.fillStyle = zc(zb, 'ground2');
    const band = 6, off = G.dist % (band * 2);
    for (let z = -off - CAM_DIST + 2; z < FAR; z += band * 2) {
      const z0 = Math.max(z, zNear), z1 = z + band;
      if (z1 <= zNear) continue;
      const a = proj(-60, 0, z0), b = proj(60, 0, z0), d = proj(60, 0, z1), e = proj(-60, 0, z1);
      if (a && d) { quad(c, a, b, d, e); c.fill(); }
    }
    // track bed
    const bw = LANE_W * 1.5 + 0.35;
    const n1 = proj(-bw, 0, zNear), n2 = proj(bw, 0, zNear), f1 = proj(-bw, 0, FAR), f2 = proj(bw, 0, FAR);
    c.fillStyle = zc(zb, 'bed'); quad(c, n1, n2, f2, f1); c.fill();
    // kerb stones
    for (const sx of [-1, 1]) {
      const k1 = proj(sx * bw, 0, zNear), k2 = proj(sx * (bw + 0.35), 0, zNear), k3 = proj(sx * (bw + 0.35), 0, FAR), k4 = proj(sx * bw, 0, FAR);
      c.fillStyle = '#f3e2c4'; quad(c, k1, k2, k3, k4); c.fill();
    }
    // sleepers
    const sp = 1.25, soff = G.dist % sp;
    c.fillStyle = '#6b4a33';
    for (let z = FAR - soff; z > zNear; z -= sp) {
      const z1 = z + 0.42;
      for (let l = 0; l < 3; l++) {
        const x = laneX(l);
        const a = proj(x - 0.95, 0, z), b = proj(x + 0.95, 0, z), d = proj(x + 0.95, 0, z1), e = proj(x - 0.95, 0, z1);
        if (!a || !d) continue;
        if (a.s < 3) { c.fillRect(a.x, d.y, b.x - a.x, Math.max(1, a.y - d.y)); continue; }
        quad(c, a, b, d, e); c.fill();
      }
    }
    // rails
    for (let l = 0; l < 3; l++) {
      for (const o of [-0.62, 0.62]) {
        const x = laneX(l) + o;
        const a = proj(x - 0.07, 0.12, zNear), b = proj(x + 0.07, 0.12, zNear), d = proj(x + 0.07, 0.12, FAR), e = proj(x - 0.07, 0.12, FAR);
        c.fillStyle = '#c9ccd6'; quad(c, a, b, d, e); c.fill();
        const a2 = proj(x - 0.07, 0, zNear), d2 = proj(x - 0.07, 0, FAR);
        c.strokeStyle = 'rgba(40,30,30,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(a2.x, a2.y); c.lineTo(d2.x, d2.y); c.stroke();
      }
    }
  }

  function shadow(c, x, z, w, y = 0) {
    const p = proj(x, 0, z); if (!p) return;
    const k = clamp(1 - y / 3, 0.25, 1);
    c.save(); c.globalAlpha *= 0.32 * k; c.fillStyle = '#000';
    c.beginPath(); c.ellipse(p.x, p.y, w * p.s * 0.5 * k, w * p.s * 0.14 * k, 0, 0, 7); c.fill(); c.restore();
  }

  function drawObstacle(c, o, z, night) {
    if (o.type === 'train') return drawTrain(c, o, z, night);
    if (z < -1.2) return; // passed: would balloon over the whole screen
    const p = proj(o.x, 0, z); if (!p) return;
    const h = o.h * p.s, w = h * aspect(o.key, o.w / o.h);
    if (o.hit && o.type === 'crates') return; // smashed into chunks
    shadow(c, o.x, z + o.len / 2, o.w * 1.1);
    if (o.hit && o.type === 'barrier') { // knocked over
      c.save(); c.translate(p.x, p.y); c.rotate(-Math.min(1.3, o.knock * 6)); sprite(c, o.key, 0, 0, w, h); c.restore(); return;
    }
    sprite(c, o.key, p.x, p.y + h * 0.03, w, h);
  }
  function drawTrain(c, o, z, night) {
    const z0 = Math.max(z, -CAM_DIST + NEAR + 0.1), z1 = z + o.len;
    if (z1 <= z0 + 0.05) return; // whole train is behind the camera
    const hw = o.w / 2, h = o.h * 0.92;
    const f = (x, y, zz) => proj(o.x + x, y, zz);
    const dark = '#8e1f1c';
    // side facing the camera
    const side = o.x < camX ? 1 : -1;
    if (Math.abs(o.x - camX) > hw * 0.6) {
      const sx = side * hw;
      const a = f(sx, 0, z0), b = f(sx, 0, z1), d = f(sx, h, z1), e = f(sx, h, z0);
      if (a && b) {
        c.fillStyle = dark; quad(c, a, b, d, e); c.fill();
        // window band + yellow stripe
        const w1 = f(sx, h * 0.55, z0), w2 = f(sx, h * 0.55, z1), w3 = f(sx, h * 0.82, z1), w4 = f(sx, h * 0.82, z0);
        c.fillStyle = night ? '#ffe08a' : '#a9d6f5'; quad(c, w1, w2, w3, w4); c.fill();
        const s1 = f(sx, h * 0.3, z0), s2 = f(sx, h * 0.3, z1), s3 = f(sx, h * 0.36, z1), s4 = f(sx, h * 0.36, z0);
        c.fillStyle = '#f4c542'; quad(c, s1, s2, s3, s4); c.fill();
        c.strokeStyle = dark; c.lineWidth = Math.max(1, (a.s || 1) * 0.06);
        for (let zz = z0 + 2.2; zz < z1 - 0.5; zz += 2.2) { const p1 = f(sx, h * 0.55, zz), p2 = f(sx, h * 0.82, zz); if (p1) { c.beginPath(); c.moveTo(p1.x, p1.y); c.lineTo(p2.x, p2.y); c.stroke(); } }
      }
    }
    // roof
    const r1 = f(-hw, h, z0), r2 = f(hw, h, z0), r3 = f(hw, h, z1), r4 = f(-hw, h, z1);
    if (r1) { c.fillStyle = '#9aa0ad'; quad(c, r1, r2, r3, r4); c.fill(); }
    // front face from the sprite
    if (z > -CAM_DIST + NEAR + 0.1) {
      const p = proj(o.x, 0, z); const hh = o.h * p.s, ww = hh * aspect(o.key, 1.34);
      shadow(c, o.x, z + 0.5, o.w * 1.2);
      sprite(c, o.key, p.x, p.y + hh * 0.02, Math.max(ww, o.w * 1.12 * p.s), hh);
      if (o.vz) { // headlight glow warns of an incoming train
        const g = c.createRadialGradient(p.x, p.y - hh * 0.2, 2, p.x, p.y - hh * 0.2, hh * 0.9);
        g.addColorStop(0, 'rgba(255,240,170,.55)'); g.addColorStop(1, 'rgba(255,240,170,0)');
        c.fillStyle = g; c.fillRect(p.x - hh, p.y - hh * 1.1, hh * 2, hh * 1.3);
      }
    }
  }
  function drawCoin(c, o, z) {
    if (z < -1.2) return;
    if (o.got) {
      const p = proj(o.x, o.y + o.fly * 2, z); if (!p) return;
      c.save(); c.globalAlpha *= clamp(1 - o.fly, 0, 1); const s = 0.6 * p.s; sprite(c, 'item_coin', p.x, p.y + s / 2, s, s); c.restore(); return;
    }
    const p = proj(o.x, o.y, z); if (!p) return;
    const s = 0.72 * p.s, spin = Math.abs(Math.cos(G.time * 4 + o.wz * 0.4));
    if (o.y < 1) shadow(c, o.x, z, 0.6);
    sprite(c, 'item_coin', p.x, p.y + s / 2, s * (0.3 + 0.7 * spin), s);
    if (spin > 0.97 && p.s > 15) { c.fillStyle = '#fff'; c.globalAlpha *= 0.9; star(c, p.x + s * 0.2, p.y - s * 0.2, s * 0.18); }
  }
  function star(c, x, y, r) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rr = i % 2 ? r * 0.3 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); }
  const POWER_KEY = { magnet: 'item_magnet', shield: 'item_shield', dash: 'item_boost', double: 'item_lightning' };
  function drawPower(c, o, z) {
    if (o.got) return;
    const bob = Math.sin(G.time * 3 + o.wz) * 0.15;
    const p = proj(o.x, o.y + bob, z); if (!p) return;
    const s = 1.05 * p.s;
    shadow(c, o.x, z, 0.8);
    const g = c.createRadialGradient(p.x, p.y, 1, p.x, p.y, s);
    g.addColorStop(0, 'rgba(255,255,220,.55)'); g.addColorStop(1, 'rgba(255,255,220,0)');
    c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, s, 0, 7); c.fill();
    sprite(c, POWER_KEY[o.type], p.x, p.y + s / 2, s * aspect(POWER_KEY[o.type], 1), s);
  }

  // Wassim seen from behind: back.png split into torso and legs, legs pump alternately.
  function drawHero(c) {
    const p = proj(P.x, P.y, 0); if (!p) return;
    const blink = P.invuln > 0 && G.power.shield === 0 && Math.floor(G.time * 14) % 2 === 0;
    shadow(c, P.x, 0.1, 1.1, P.y);
    c.save();
    if (blink) c.globalAlpha *= 0.45;
    const sliding = P.slide > 0 && !P.air;
    if (G.state === 'caught') {
      // surprised hop as Dad scoops him up
      const t = clamp(G.caughtT / 0.8, 0, 1);
      const h = HERO_H * p.s, w = h * aspect('hero_front', 0.5);
      c.translate(p.x, p.y - Math.sin(t * Math.PI) * h * 0.25);
      c.rotate(Math.sin(G.caughtT * 18) * 0.06);
      sprite(c, 'hero_front', 0, 0, w, h);
      c.restore(); return;
    }
    if (sliding) {
      const h = 0.62 * p.s, w = h * aspect('hero_slide', 2.6);
      c.translate(p.x, p.y);
      sprite(c, 'hero_slide', 0, h * 0.08, w, h);
      if (Math.random() < 0.5) dust();
    } else {
      const a = IMG.hero_back;
      const h = HERO_H * p.s, w = h * aspect('hero_back', 0.48);
      c.translate(p.x, p.y);
      c.rotate(clamp(P.lean, -1, 1) * 0.16);
      if (a && a.ok) {
        const iw = a.w, ih = a.h, hip = 0.56;
        const ph = P.phase;
        const air = P.air;
        const lL = air ? 0.18 : Math.max(0, Math.sin(ph)) * 0.24;
        const lR = air ? 0.18 : Math.max(0, -Math.sin(ph)) * 0.24;
        const bob = air ? 0 : Math.abs(Math.sin(ph)) * h * 0.025;
        const legH = h * (1 - hip), sy = ih * hip, sh = ih - sy;
        const hipY = -legH - bob;
        // legs (left half, right half)
        c.drawImage(a.img, 0, sy, iw / 2, sh, -w / 2, hipY, w / 2, legH * (1 - lL));
        c.drawImage(a.img, iw / 2, sy, iw / 2, sh, 0, hipY, w / 2, legH * (1 - lR));
        // torso with a slight twist
        c.save(); c.translate(0, hipY); c.rotate(Math.cos(ph) * (air ? 0 : 0.035));
        c.drawImage(a.img, 0, 0, iw, sy + 1, -w / 2, -h * hip, w, h * hip + 1);
        c.restore();
      } else sprite(c, 'hero_back', 0, 0, w, h);
    }
    c.restore();
    // shield bubble
    if (G.power.shield > 0) {
      const cy = p.y - (sliding ? 0.4 : 0.95) * p.s, r = 1.05 * p.s;
      const g = c.createRadialGradient(p.x, cy, r * 0.6, p.x, cy, r);
      g.addColorStop(0, 'rgba(120,200,255,0)'); g.addColorStop(1, 'rgba(120,200,255,.45)');
      c.fillStyle = g; c.beginPath(); c.arc(p.x, cy, r, 0, 7); c.fill();
      c.strokeStyle = `rgba(200,240,255,${0.6 + 0.3 * Math.sin(G.time * 8)})`; c.lineWidth = 2; c.stroke();
    }
    if (G.power.magnet > 0) {
      c.strokeStyle = 'rgba(255,80,80,.5)'; c.lineWidth = 2;
      for (let i = 0; i < 2; i++) { const r = ((G.time * 1.5 + i * 0.5) % 1) * 1.6 * p.s; c.beginPath(); c.arc(p.x, p.y - 0.9 * p.s, r, 0, 7); c.stroke(); }
    }
    if (G.power.dash > 0) {
      c.fillStyle = 'rgba(255,190,60,.35)';
      for (let i = 0; i < 6; i++) { const x = p.x + rand(-0.7, 0.7) * p.s; c.fillRect(x, p.y - rand(0.2, 1.7) * p.s, 2, rand(10, 30)); }
    }
  }
  function beastZ() { return G.state === 'caught' ? lerp(-1.2, -0.45, B.pounce) : -1.25 - B.gap * 3.4; }
  // Rachid from behind, galloping on all fours-ish with a bouncy bob.
  function drawBeast(c) {
    const z = beastZ();
    const bx = G.state === 'caught' ? lerp(P.x - 1.1, P.x - 0.35, B.pounce) : lerp(B.x, P.x - 1.15, 0.12);
    B.x = bx;
    const by = G.state === 'caught' ? Math.sin(B.pounce * Math.PI) * 0.9 : Math.abs(Math.sin(B.phase)) * 0.18;
    const p = proj(bx, by, z); if (!p) return;
    shadow(c, bx, z, 1.8, by);
    const h = BEAST_H * p.s, w = h * aspect('beast_back', 0.6);
    c.save(); c.translate(p.x, p.y);
    c.rotate(Math.sin(B.phase * 0.5) * 0.05 + (G.state === 'caught' ? 0.2 * B.pounce : 0));
    const squash = 1 + Math.sin(B.phase) * 0.03;
    c.scale(1 / squash, squash);
    sprite(c, 'beast_back', 0, 0, w, h);
    c.restore();
    if (B.sayT > 0) bubble(c, p.x + w * 0.1, p.y - h * 1.02, B.say);
  }
  function bubble(c, x, y, text) {
    const fs = clamp(L.H * 0.024, 12, 20);
    c.font = `800 ${fs}px "Trebuchet MS", system-ui, sans-serif`;
    const tw = c.measureText(text).width, pad = fs * 0.6, bw = tw + pad * 2, bh = fs * 1.9;
    let bx = clamp(x - bw * 0.3, 6, L.W - bw - 6), byy = Math.max(6 + (L.H * 0.09), y - bh);
    c.fillStyle = '#fff'; c.strokeStyle = '#2b160d'; c.lineWidth = 2.5;
    c.beginPath(); if (c.roundRect) c.roundRect(bx, byy, bw, bh, bh / 2); else c.rect(bx, byy, bw, bh);
    c.fill(); c.stroke();
    c.beginPath(); c.moveTo(clamp(x, bx + 12, bx + bw - 12), byy + bh + 10); c.lineTo(clamp(x, bx + 12, bx + bw - 12) - 6, byy + bh - 1); c.lineTo(clamp(x, bx + 12, bx + bw - 12) + 8, byy + bh - 1); c.closePath(); c.fill();
    c.fillStyle = '#2b160d'; c.textBaseline = 'middle'; c.fillText(text, bx + pad, byy + bh / 2 + 1);
  }
  function drawParticle(c, q, z) {
    if (z < -1.6) return; // too close to the camera: would fill the screen
    const p = proj(q.x, q.y, z); if (!p) return;
    const r = Math.min(L.H * 0.03, Math.max(1, q.r * p.s)), a = clamp(q.life / q.max, 0, 1);
    c.save(); c.globalAlpha *= a;
    if (q.t === 'dust') { c.fillStyle = 'rgba(214,170,120,.8)'; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill(); }
    else if (q.t === 'spark') { c.fillStyle = q.col; star(c, p.x, p.y, r * 1.6); }
    else if (q.t === 'chunk') { c.fillStyle = q.col; c.translate(p.x, p.y); c.rotate(q.life * 9); c.fillRect(-r, -r, r * 2, r * 2); }
    else if (q.t === 'heart') { c.fillStyle = '#ff5a7a'; heart(c, p.x, p.y, r * 1.4); }
    c.restore();
  }
  function heart(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * 0.35); c.bezierCurveTo(x - s, y - s * 0.3, x - s * 0.4, y - s, x, y - s * 0.4); c.bezierCurveTo(x + s * 0.4, y - s, x + s, y - s * 0.3, x, y + s * 0.35); c.fill(); }
  function drawSpeedLines(c) {
    if (reducedMotion || !(G.state === 'playing')) return;
    const k = clamp((G.speed - 22) / 12, 0, 1) + (G.power.dash > 0 ? 0.8 : 0);
    if (k <= 0) return;
    c.save(); c.strokeStyle = `rgba(255,255,255,${0.18 * k})`; c.lineWidth = 2;
    const vx = L.cx, vy = L.horizon;
    for (let i = 0; i < 14 * k; i++) {
      const a = rand(0, Math.PI * 2), r1 = rand(0.35, 0.6) * L.H, r2 = r1 + rand(40, 120);
      c.beginPath(); c.moveTo(vx + Math.cos(a) * r1, vy + Math.sin(a) * r1 * 0.8); c.lineTo(vx + Math.cos(a) * r2, vy + Math.sin(a) * r2 * 0.8); c.stroke();
    }
    c.restore();
  }

  // ---- roadside props (procedural Moroccan scenery)
  function drawProp(c, p, z, night) {
    // small props are dropped once they touch the near plane (boxes/stalls clip themselves)
    const small = p.type !== 'house' && p.type !== 'wall' && p.type !== 'kasbah' && p.type !== 'stall';
    if (small && z < -CAM_DIST + NEAR + 0.6) return;
    switch (p.type) {
      case 'palm': return drawPalm(c, p, z);
      case 'house': case 'wall': case 'kasbah': return drawBox(c, p, z, night);
      case 'stall': return drawStall(c, p, z, night);
      case 'lamp': return drawLamp(c, p, z, night);
      case 'rug': return drawRug(c, p, z);
      case 'pots': return drawPots(c, p, z);
      case 'agave': return drawAgave(c, p, z);
      case 'rock': return drawRock(c, p, z);
      case 'arch': return drawArch(c, p, z, night);
    }
  }
  function drawPalm(c, p, z) {
    const b = proj(p.xi, 0, z); if (!b) return;
    const lean = (p.seed - 0.5) * 1.4 - p.side * 0.6;
    const t = proj(p.xi + lean, p.h, z); if (!t) return;
    const tw = 0.22 * b.s;
    c.strokeStyle = '#8a5a3b'; c.lineCap = 'round';
    c.lineWidth = tw * 1.4; c.beginPath(); c.moveTo(b.x, b.y);
    c.quadraticCurveTo(b.x + (t.x - b.x) * 0.2, (b.y + t.y) / 2, t.x, t.y); c.stroke();
    c.strokeStyle = '#6e452c'; c.lineWidth = Math.max(1, tw * 0.25);
    for (let i = 1; i < 9; i++) { const u = i / 9, x = lerp(b.x, t.x, u * u), y = lerp(b.y, t.y, u); c.beginPath(); c.moveTo(x - tw * 0.6, y); c.lineTo(x + tw * 0.6, y - tw * 0.2); c.stroke(); }
    const fl = 2.4 * t.s;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + p.seed * 3 + Math.sin(G.time * 1.5 + p.seed * 9) * 0.04;
      const ex = t.x + Math.cos(a) * fl, ey = t.y + Math.sin(a) * fl * 0.45 + fl * 0.35;
      c.strokeStyle = i % 2 ? '#2e8b45' : '#3fae5a'; c.lineWidth = Math.max(1.5, fl * 0.16);
      c.beginPath(); c.moveTo(t.x, t.y); c.quadraticCurveTo((t.x + ex) / 2 + Math.cos(a) * fl * 0.1, t.y - fl * 0.35, ex, ey); c.stroke();
    }
    c.fillStyle = '#7a4a20'; c.beginPath(); c.arc(t.x, t.y + fl * 0.06, fl * 0.08, 0, 7); c.fill();
  }
  function drawBox(c, p, z, night) {
    const z0 = Math.max(z, -CAM_DIST + NEAR + 0.2), z1 = z + p.len;
    if (z1 < z0) return;
    const xi = p.xi, xo = p.xi + p.side * p.depth, h = p.h;
    const A = (x, y, zz) => proj(x, y, zz);
    // track-facing side
    const a = A(xi, 0, z0), b = A(xi, 0, z1), d = A(xi, h, z1), e = A(xi, h, z0);
    if (!a || !b) return;
    c.fillStyle = shade(p.col, -0.08); quad(c, a, b, d, e); c.fill();
    // windows / doors on side
    const nW = Math.max(1, Math.floor(p.len / 2.6));
    for (let i = 0; i < nW; i++) {
      const wz0 = z + 0.8 + i * (p.len - 1.2) / nW, wz1 = wz0 + 0.9;
      if (wz0 < z0) continue;
      const rows = p.type === 'wall' ? 0 : Math.max(1, Math.floor(h / 2.2));
      for (let r = 0; r < rows; r++) {
        const y0 = 0.9 + r * 2.0;
        const w1 = A(xi, y0, wz0), w2 = A(xi, y0, wz1), w3 = A(xi, y0 + 1.1, wz1), w4 = A(xi, y0 + 1.1, wz0);
        if (!w1) continue;
        c.fillStyle = night ? (((p.seed * 10 + i + r) | 0) % 3 ? '#ffcf6b' : '#3b2430') : '#5b2c1d';
        c.beginPath(); c.moveTo(w1.x, w1.y); c.lineTo(w2.x, w2.y); c.lineTo(w3.x, w3.y);
        const mid = A(xi, y0 + 1.45, (wz0 + wz1) / 2); c.quadraticCurveTo(mid.x, mid.y, w4.x, w4.y); c.closePath(); c.fill();
      }
    }
    // front face
    if (z > -CAM_DIST + NEAR + 0.2) {
      const f1 = A(xi, 0, z), f2 = A(xo, 0, z), f3 = A(xo, h, z), f4 = A(xi, h, z);
      c.fillStyle = p.col; quad(c, f1, f2, f3, f4); c.fill();
      // crenellations (merlons)
      const n = Math.max(2, Math.round(p.depth / 0.8));
      c.fillStyle = p.col;
      for (let i = 0; i < n; i += 2) {
        const x0 = lerp(xi, xo, i / n), x1 = lerp(xi, xo, (i + 1) / n);
        const m1 = A(x0, h, z), m2 = A(x1, h, z), m3 = A(x1, h + 0.55, z), m4 = A(x0, h + 0.55, z);
        quad(c, m1, m2, m3, m4); c.fill();
      }
      if (p.type === 'kasbah') { // decorative band
        const d1 = A(xi, h * 0.8, z), d2 = A(xo, h * 0.8, z), d3 = A(xo, h * 0.86, z), d4 = A(xi, h * 0.86, z);
        c.fillStyle = shade(p.col, -0.25); quad(c, d1, d2, d3, d4); c.fill();
      }
    }
    // merlons along the side top edge
    c.fillStyle = shade(p.col, -0.08);
    for (let zz = z + 0.2; zz < z1 - 0.4; zz += 1.4) {
      if (zz < z0) continue;
      const m1 = A(xi, h, zz), m2 = A(xi, h, zz + 0.7), m3 = A(xi, h + 0.5, zz + 0.7), m4 = A(xi, h + 0.5, zz);
      if (m1) { quad(c, m1, m2, m3, m4); c.fill(); }
    }
  }
  function shade(hexc, k) { const [r, g, b] = hex(hexc); const f = (v) => Math.round(clamp(v * (1 + k), 0, 255)); return `rgb(${f(r)},${f(g)},${f(b)})`; }
  function drawStall(c, p, z, night) {
    const xi = p.xi, xo = xi + p.side * 2.6, z0 = Math.max(z, -CAM_DIST + NEAR + 0.2), z1 = z + p.len;
    const A = proj;
    // table
    const t1 = A(xi, 0.9, z0), t2 = A(xi, 0.9, z1), t3 = A(xo, 0.9, z1), t4 = A(xo, 0.9, z0);
    if (!t1 || !t2) return;
    const tb1 = A(xi, 0, z0), tb2 = A(xi, 0, z1);
    c.fillStyle = '#6b3f22'; quad(c, tb1, tb2, t2, t1); c.fill();
    // spice cones on table
    const cols = ['#e2572b', '#f2b134', '#c7361f', '#8fae3c', '#d9822b'];
    for (let i = 0; i < 4; i++) {
      const zz = lerp(z, z1, (i + 0.5) / 4); if (zz < z0) continue;
      const q = A(xi - p.side * 0.5, 0.9, zz); if (!q) continue;
      const r = 0.38 * q.s;
      c.fillStyle = cols[(i + ((p.seed * 9) | 0)) % cols.length];
      c.beginPath(); c.moveTo(q.x - r, q.y); c.lineTo(q.x, q.y - r * 1.3); c.lineTo(q.x + r, q.y); c.closePath(); c.fill();
    }
    // posts
    c.strokeStyle = '#5a3520'; c.lineWidth = Math.max(1, 0.08 * t1.s);
    for (const zz of [z0, z1]) { const q0 = A(xi, 0, zz), q1 = A(xi, 2.7, zz); if (q0 && q1) { c.beginPath(); c.moveTo(q0.x, q0.y); c.lineTo(q1.x, q1.y); c.stroke(); } }
    // striped awning sloping down toward the track
    const stripes = 6;
    for (let i = 0; i < stripes; i++) {
      const za = lerp(z0, z1, i / stripes), zb = lerp(z0, z1, (i + 1) / stripes);
      const a1 = A(xi + p.side * 0.25, 2.6, za), a2 = A(xi + p.side * 0.25, 2.6, zb), a3 = A(xo, 3.3, zb), a4 = A(xo, 3.3, za);
      if (!a1) continue;
      c.fillStyle = i % 2 ? p.col : p.col2; quad(c, a1, a2, a3, a4); c.fill();
    }
    if (night) { const q = A(xi, 2.4, (z0 + z1) / 2); if (q) glow(c, q.x, q.y, q.s * 1.4); }
  }
  function glow(c, x, y, r) { const g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, 'rgba(255,210,110,.75)'); g.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  function drawLamp(c, p, z, night) {
    const b = proj(p.xi, 0, z), t = proj(p.xi, 3.1, z); if (!b || !t) return;
    c.strokeStyle = '#3b2a20'; c.lineWidth = Math.max(1, 0.1 * b.s); c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(t.x, t.y); c.stroke();
    const s = t.s;
    // brass Moroccan lantern
    c.fillStyle = '#c99a3c';
    c.beginPath(); c.moveTo(t.x, t.y - 0.15 * s); c.lineTo(t.x - 0.25 * s, t.y + 0.2 * s); c.lineTo(t.x - 0.18 * s, t.y + 0.65 * s); c.lineTo(t.x + 0.18 * s, t.y + 0.65 * s); c.lineTo(t.x + 0.25 * s, t.y + 0.2 * s); c.closePath(); c.fill();
    c.fillStyle = night ? '#fff0a8' : '#f6d27a'; c.fillRect(t.x - 0.12 * s, t.y + 0.22 * s, 0.24 * s, 0.32 * s);
    if (night) glow(c, t.x, t.y + 0.35 * s, s * 1.8);
  }
  function drawRug(c, p, z) {
    const a = proj(p.xi, 0.3, z), b = proj(p.xi, 0.3, z + 1.6), d = proj(p.xi, 2.6, z + 1.6), e = proj(p.xi, 2.6, z);
    if (!a || !b) return;
    const cols = [['#b3262b', '#f4c542', '#2a4bd7'], ['#2a4bd7', '#fff4e2', '#d9822b'], ['#2a9d8f', '#f4a83a', '#7a2e1c']][(p.seed * 3) | 0];
    c.fillStyle = cols[0]; quad(c, a, b, d, e); c.fill();
    const m1 = proj(p.xi, 1.45, z + 0.8);
    const r = Math.abs(b.x - a.x) * 0.35 + 1, rv = Math.abs(e.y - a.y) * 0.3;
    c.fillStyle = cols[1]; c.beginPath(); c.moveTo(m1.x, m1.y - rv); c.lineTo(m1.x + r, m1.y); c.lineTo(m1.x, m1.y + rv); c.lineTo(m1.x - r, m1.y); c.closePath(); c.fill();
    c.fillStyle = cols[2]; c.beginPath(); c.arc(m1.x, m1.y, Math.max(1, r * 0.3), 0, 7); c.fill();
    const pl = proj(p.xi, 2.8, z - 0.2), pr = proj(p.xi, 2.8, z + 1.8);
    c.strokeStyle = '#5a3520'; c.lineWidth = Math.max(1, a.s * 0.06); c.beginPath(); c.moveTo(pl.x, pl.y); c.lineTo(pr.x, pr.y); c.stroke();
  }
  function drawPots(c, p, z) {
    for (let i = 0; i < 3; i++) {
      const q = proj(p.xi + p.side * i * 0.7, 0, z + i * 0.5); if (!q) continue;
      const r = (0.35 + 0.1 * ((i + p.seed * 5) % 2)) * q.s;
      const col = ['#2a6fb3', '#2a9d8f', '#b8572e'][(i + ((p.seed * 7) | 0)) % 3];
      c.fillStyle = shade(col, -0.25); c.beginPath(); c.ellipse(q.x, q.y - r * 0.4, r, r * 0.45, 0, 0, 7); c.fill();
      c.fillStyle = col; c.beginPath(); c.moveTo(q.x - r * 0.8, q.y - r * 0.6); c.lineTo(q.x, q.y - r * 2); c.lineTo(q.x + r * 0.8, q.y - r * 0.6); c.closePath(); c.fill();
      c.fillStyle = '#f4c542'; c.beginPath(); c.arc(q.x, q.y - r * 2, r * 0.15, 0, 7); c.fill();
    }
  }
  function drawAgave(c, p, z) {
    const q = proj(p.xi, 0, z); if (!q) return;
    const s = 1.2 * q.s;
    c.fillStyle = '#5f9e7a';
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.32;
      c.beginPath(); c.moveTo(q.x - s * 0.08, q.y); c.lineTo(q.x + Math.cos(a) * s, q.y + Math.sin(a) * s); c.lineTo(q.x + s * 0.08, q.y); c.closePath(); c.fill();
    }
  }
  function drawRock(c, p, z) {
    const q = proj(p.xi, 0, z); if (!q) return;
    const s = (0.8 + p.seed) * q.s;
    c.fillStyle = '#a5714b'; c.beginPath(); c.moveTo(q.x - s, q.y); c.lineTo(q.x - s * 0.6, q.y - s * 0.7); c.lineTo(q.x + s * 0.2, q.y - s * 0.85); c.lineTo(q.x + s, q.y - s * 0.3); c.lineTo(q.x + s * 0.9, q.y); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.15)'; c.beginPath(); c.moveTo(q.x - s * 0.6, q.y - s * 0.7); c.lineTo(q.x + s * 0.2, q.y - s * 0.85); c.lineTo(q.x, q.y - s * 0.4); c.closePath(); c.fill();
  }
  // Bab-style gate spanning all lanes: a wall face with a horseshoe arch opening.
  function drawArch(c, p, z, night) {
    if (z < -CAM_DIST + NEAR + 0.3) return;
    const half = LANE_W * 1.5 + 2.2, H = 8.2, openH = 6.0, openW = LANE_W * 1.5 + 0.6;
    const A = (x, y) => proj(x, y, z);
    const tl = A(-half, H), br = A(half, 0); if (!tl) return;
    c.save();
    c.beginPath();
    c.rect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
    // horseshoe opening (counter-clockwise for evenodd)
    const cL = A(-openW, 0), cR = A(openW, 0), spring = A(0, openH - openW * 0.75);
    const r = (cR.x - cL.x) / 2 * 1.08;
    c.moveTo(cL.x, cL.y); c.lineTo(cL.x, spring.y);
    c.arc(spring.x, spring.y, r, Math.PI - 0.32, 0.32, false);
    c.lineTo(cR.x, spring.y); c.lineTo(cR.x, cR.y); c.closePath();
    c.fillStyle = night ? '#7a4a3a' : '#c4683f';
    c.fill('evenodd');
    // decorative bands
    c.fillStyle = night ? '#5e372a' : '#9c4b2b';
    const b1 = A(-half, H - 0.9); c.fillRect(tl.x, b1.y, br.x - tl.x, Math.max(2, (b1.y - tl.y) * 0.4));
    c.strokeStyle = night ? '#d9a35b' : '#f1c27d'; c.lineWidth = Math.max(1.5, tl.s * 0.18);
    c.beginPath(); c.arc(spring.x, spring.y, r * 1.12, Math.PI - 0.25, 0.25, false); c.stroke();
    // merlons
    c.fillStyle = night ? '#7a4a3a' : '#c4683f';
    for (let x = -half; x < half - 0.3; x += 1.2) { const m = A(x, H + 0.7), m2 = A(x + 0.6, H); c.fillRect(m.x, m.y, m2.x - m.x, m2.y - m.y); }
    c.restore();
  }

  // ---------------------------------------------------------------- UI / screens
  const $ = (id) => document.getElementById(id);
  const screens = ['loading', 'title', 'tutorial', 'pause', 'gameover'];
  function show(id) { for (const s of screens) $(s).classList.toggle('show', s === id); }
  function showHud(on) { $('hud').classList.toggle('hidden', !on); $('controls').classList.toggle('hidden', !on); }
  function hideHud() { showHud(false); }
  let postTimer = 0;
  function showPostcard(z) {
    const pc = $('postcard');
    if (IMG[z.bg] && IMG[z.bg].ok) $('postcardImg').src = ASSETS[z.bg]; else $('postcardImg').removeAttribute('src');
    $('postcardName').textContent = z.name;
    pc.classList.add('show'); clearTimeout(postTimer); postTimer = setTimeout(() => pc.classList.remove('show'), 2600);
  }
  let hudAcc = 0; const hudCache = {};
  function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
  function updateHud(dt) {
    hudAcc += dt; if (hudAcc < 0.06) return; hudAcc = 0;
    setText('score', Math.floor(G.score).toLocaleString());
    setText('coins', String(G.coins));
    setText('dist', String(Math.floor(G.dist)));
    const near = 1 - B.gap;
    $('babaMeter').classList.toggle('on', near > 0.02);
    $('babaFill').style.width = (near * 100).toFixed(0) + '%';
    // power-up timers
    const box = $('powerups'); let html = '';
    for (const k in G.power) if (G.power[k] > 0) html += `<div class="pu"><img src="${ASSETS[POWER_KEY[k]]}" alt="${k}"><div class="t"><i style="width:${(G.power[k] / POWER_T[k]) * 100}%"></i></div></div>`;
    if (box._h !== html) { box.innerHTML = html; box._h = html; }
  }

  function startRun() {
    Sound.init();
    if (!store.data.tutorialSeen) { openTutorial(true); return; }
    resetRun(); G.state = 'playing'; show(null); showHud(true);
    store.data.runs++; store.save();
    Sound.startMusic(); Sound.roar();
  }
  function togglePause() {
    if (G.state === 'playing') { G.state = 'paused'; show('pause'); Sound.stopMusic(); $('btnResume').focus(); }
    else if (G.state === 'paused') resume();
  }
  function resume() { G.state = 'playing'; show(null); Sound.init(); Sound.startMusic(); last = performance.now() / 1000; }
  function toMenu() { G.state = 'title'; Sound.stopMusic(); hideHud(); show('title'); $('bestTitle').textContent = store.data.best.toLocaleString(); resetAttract(); }
  function resetAttract() { G.objects = []; G.particles = []; G.props = []; G.nextProp = [G.dist, G.dist]; G.nextArch = G.dist; spawnProps(); }
  function gameOver() {
    G.state = 'over';
    const score = Math.floor(G.score);
    const isBest = score > store.data.best;
    if (isBest) store.data.best = score;
    store.data.bestCoins = Math.max(store.data.bestCoins, G.coins); store.save();
    $('oScore').textContent = score.toLocaleString(); $('oDist').textContent = Math.floor(G.dist) + ' m';
    $('oCoins').textContent = G.coins; $('oBest').textContent = store.data.best.toLocaleString();
    $('newBest').classList.toggle('hidden', !isBest);
    $('overLine').textContent = CAUGHT_LINES[(store.data.runs + score) % CAUGHT_LINES.length];
    show('gameover'); vignetteT = 0; $('btnAgain').focus();
  }
  let tutFromStart = false;
  function openTutorial(fromStart) { tutFromStart = fromStart; G.state = 'tutorial'; show('tutorial'); $('btnTutGo').focus(); }

  $('btnPlay').addEventListener('click', startRun);
  $('btnHow').addEventListener('click', () => openTutorial(false));
  $('btnTutGo').addEventListener('click', () => { store.data.tutorialSeen = true; store.save(); startRun(); });
  $('btnPause').addEventListener('click', togglePause);
  $('btnResume').addEventListener('click', resume);
  $('btnRestartP').addEventListener('click', () => { Sound.stopMusic(); startRun(); });
  $('btnMenuP').addEventListener('click', toMenu);
  $('btnAgain').addEventListener('click', startRun);
  $('btnMenuO').addEventListener('click', toMenu);
  for (const id of ['btnMuteHud', 'btnMuteTitle', 'btnMuteP']) $(id).addEventListener('click', () => { Sound.init(); Sound.setMuted(!Sound.muted); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'playing') togglePause(); });
  window.addEventListener('blur', () => { if (G.state === 'playing' && !TEST) togglePause(); });
  window.addEventListener('resize', resize);

  // mini animations for the tutorial and game-over cards (side-view frames)
  let vignetteT = 0;
  function drawTutorials(dt) {
    if (G.state === 'tutorial') {
      document.querySelectorAll('canvas.tut').forEach((cv) => {
        const c = cv.getContext('2d'), W = cv.width, H = cv.height, t = G.time;
        c.clearRect(0, 0, W, H);
        c.fillStyle = '#d8a066'; c.fillRect(0, H - 18, W, 18);
        c.fillStyle = '#8d6a50'; for (let x = -((t * 120) % 24); x < W; x += 24) c.fillRect(x, H - 14, 12, 4);
        const kind = cv.dataset.anim;
        if (kind === 'run') {
          const f = 1 + (Math.floor(t * 12) % 5), x = W / 2 + Math.sin(t * 2) * 30;
          sprite(c, 'hero_run_' + f, x, H - 14, 62 * aspect('hero_run_1', 0.9), 62);
          c.fillStyle = '#2b160d'; c.font = 'bold 20px sans-serif'; c.fillText('◀', 8, 40); c.fillText('▶', W - 26, 40);
        } else if (kind === 'jump') {
          const cyc = (t * 0.9) % 1, ox = W - ((cyc * (W + 80)) % (W + 80)) + 20;
          sprite(c, 'obs_crates', ox, H - 14, 46 * aspect('obs_crates', 1.2), 46);
          const hx = 52, air = Math.max(0, Math.sin(clamp((52 - ox + 60) / 120, 0, 1) * Math.PI));
          const f = air > 0.05 ? 1 + Math.min(3, Math.floor(air * 4)) : 1 + (Math.floor(t * 12) % 5);
          sprite(c, air > 0.05 ? 'hero_jump_' + f : 'hero_run_' + f, hx, H - 14 - air * 46, 60 * aspect('hero_run_1', 0.9), 60);
        } else if (kind === 'slide') {
          const cyc = (t * 0.8) % 1, ox = W + 40 - cyc * (W + 100);
          const near = Math.abs(ox - 55) < 50;
          if (near) sprite(c, 'hero_slide', 55, H - 14, 24 * aspect('hero_slide', 2.6), 24);
          else sprite(c, 'hero_run_' + (1 + (Math.floor(t * 12) % 5)), 55, H - 14, 60 * aspect('hero_run_1', 0.9), 60);
          sprite(c, 'obs_barrier', ox, H - 14, 70 * aspect('obs_barrier', 1.3), 70);
        } else if (kind === 'beast') {
          const f = 1 + (Math.floor(t * 12) % 5);
          sprite(c, 'beast_side', 40 + Math.sin(t * 3) * 6, H - 12 - Math.abs(Math.sin(t * 8)) * 4, 86 * aspect('beast_side', 0.45), 86, { flip: true });
          sprite(c, 'hero_run_' + f, 118, H - 14, 56 * aspect('hero_run_1', 0.9), 56);
        }
      });
    }
    if (G.state === 'over') {
      vignetteT += dt;
      const cv = $('vignette'), c = cv.getContext('2d'), W = cv.width, H = cv.height;
      c.clearRect(0, 0, W, H);
      c.fillStyle = '#e0aa6c'; c.fillRect(0, H - 20, W, 20);
      const t = vignetteT % 3.2;
      const run = t < 1.8;
      const hx = run ? 200 : 200, bx = run ? lerp(40, 170, t / 1.8) : 175;
      if (run) {
        c.fillStyle = '#8d6a50'; for (let x = -((vignetteT * 160) % 30); x < W; x += 30) c.fillRect(x, H - 16, 14, 4);
        sprite(c, 'hero_run_' + (1 + (Math.floor(vignetteT * 12) % 5)), hx, H - 16, 64 * aspect('hero_run_1', 0.9), 64);
        sprite(c, 'beast_side', bx, H - 14 - Math.abs(Math.sin(vignetteT * 9)) * 5, 96 * aspect('beast_side', 0.45), 96, { flip: true });
      } else {
        sprite(c, 'beast_side', bx, H - 14, 96 * aspect('beast_side', 0.45), 96, { flip: true });
        sprite(c, 'hero_front', hx - 4, H - 30 - Math.abs(Math.sin(vignetteT * 6)) * 6, 60 * aspect('hero_front', 0.5), 60);
        c.fillStyle = '#ff5a7a';
        for (let i = 0; i < 4; i++) heart(c, 160 + i * 22, 34 - ((t * 30 + i * 9) % 26), 8);
        c.fillStyle = '#2b160d'; c.font = 'bold 15px sans-serif'; c.fillText('Bear hug!', 236, 40);
      }
    }
  }

  // ---------------------------------------------------------------- main loop
  let last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    const now = ts / 1000; const dt = Math.min(0.05, Math.max(0, now - (last || now))); last = now;
    if (!DEBUG.manual) step(dt);
    render();
  }
  function step(dt) {
    if (G.state === 'paused' || G.state === 'loading') return;
    update(dt * G.slowmo);
    if (G.state === 'playing') updateHud(dt);
    drawTutorials(dt);
  }

  // ---------------------------------------------------------------- test hooks (used by tests/run_tests.mjs)
  const DEBUG = {
    manual: false,
    G, P, B, IMG, missing, LANE_W,
    step(sec, h = 1 / 60) { for (let t = 0; t < sec; t += h) step(h); render(); },
    start() { store.data.tutorialSeen = true; startRun(); },
    noSpawn() { G.autoSpawn = false; G.objects = []; },
    clear() { G.objects = []; },
    spawn(type, lane, z) { return addObstacle(type, lane, G.dist + z); },
    coin(lane, z) { addCoin(lane, G.dist + z); },
    power(type, lane, z) { addPower(type, lane, G.dist + z); },
    give(type) { G.power[type] = POWER_T[type]; },
    act(a) { actions[a](); },
    togglePause, startRun, toMenu,
    seed(n) { rng = mulberry32(n); },
  };
  window.AtlasHeroRun = DEBUG;

  // ---------------------------------------------------------------- boot
  resize();
  Sound.setMuted(Sound.muted);
  loadAssets((f) => ($('loadPct').textContent = Math.round(f * 100) + '%')).then(() => {
    if (IMG.cover.ok) $('coverBg').style.backgroundImage = `url(${ASSETS.cover})`;
    $('bestTitle').textContent = store.data.best.toLocaleString();
    G.state = 'title'; G.dist = 0; resetAttract(); show('title');
    requestAnimationFrame(frame);
  });
})();
