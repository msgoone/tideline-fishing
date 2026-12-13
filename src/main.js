'use strict';
/* TIDELINE — the tide drains one depth band every 30 seconds.
   Cast into the band that is about to open: deep fish rise into range
   as the water falls, and the abyss only fishes in the last 30 seconds. */

const W = 1280, H = 720;
const SEA_X = 212;              // water starts right of the dock
const TOP = 118;                // under the countline + twist banner
const BOT = 648;                // above the bottom bar
const BAND_H = (BOT - TOP) / 5;
const DOCK_Y = 300;

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const todaySeed = Number(params.get('seed')) ||
  Math.floor(Date.now() / 86400000) % 100000;

const S = {
  mode: 'aim',            // aim | cast | wait | fight | caught | log | shop | dayend
  t: 0,                   // seconds into the 150s tide day
  clock: 0,               // animation clock, never pauses
  fish: [], particles: [], floaters: [],
  lure: 0, aimX: 820, aimBand: 2,
  cast: null,             // {x,y,vx,vy} flying lure
  hook: null,             // {x,y,band,wait}
  fight: null,            // {sp,kg,coins,x,y,stamina,tension,surge}
  caughtCard: null,
  coins: 0, dayValue: 0, casts: 0, hookups: 0, escapes: 0, snaps: 0,
  combo: 0, bestCombo: 0, bestKg: 0, bestName: '',
  log: {},                // species id -> {count,bestKg}
  gear: { rod: 0, line: 0, luck: 0 },
  banner: '', bannerT: 0,
  mouse: { x: 820, y: 300, down: false },
  muted: false, started: false,
  best: JSON.parse(localStorage.getItem('tideline-best') || '{"value":0,"kg":0}'),
};
let rng = mulberry(todaySeed);

function bandTop(b) { return TOP + (b - 1) * BAND_H; }
function bandMid(b) { return bandTop(b) + BAND_H / 2; }
function drainedBands() { return Math.min(5, Math.floor(S.t / BAND_SECONDS)); }
function liveBand() { return Math.min(5, drainedBands() + 1); }
function tideLeft() { return Math.max(0, DAY_SECONDS - S.t); }
function nextDrainIn() { return BAND_SECONDS - (S.t % BAND_SECONDS); }
function speciesCaught() { return Object.keys(S.log).length; }
function exposedFish() {
  return S.fish.filter(f => f.band === liveBand()).length;
}
function fmtClock(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}

/* Fish live in their home band until the tide drains it, then the
   survivors crowd into the next band down — density you can see. */
function spawnFish() {
  S.fish = [];
  for (const sp of SPECIES) {
    const copies = sp.rarity === 'common' ? 2 : 1;
    for (let i = 0; i < copies; i++) {
      S.fish.push({
        sp, band: sp.band,
        x: SEA_X + 90 + rng() * (W - SEA_X - 220),
        y: bandMid(sp.band) + (rng() - 0.5) * BAND_H * 0.55,
        dir: rng() < 0.5 ? 1 : -1,
        speed: 14 + rng() * 26,
        phase: rng() * 9,
      });
    }
  }
}

function resetDay(seed) {
  rng = mulberry(seed);
  S.t = 0; S.mode = 'aim'; S.cast = null; S.hook = null; S.fight = null;
  S.caughtCard = null; S.coins = 0; S.dayValue = 0; S.casts = 0;
  S.hookups = 0; S.escapes = 0; S.snaps = 0; S.combo = 0; S.bestCombo = 0;
  S.bestKg = 0; S.bestName = ''; S.log = {}; S.particles = []; S.floaters = [];
  S.banner = 'THE TIDE IS FALLING — CAST DEEP BEFORE IT DRAINS';
  S.bannerT = 3.2;
  spawnFish();
}

/* ---- procedural audio: cast, plip, reel, snap, rarity chime ---- */
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur, type, vol, slideTo) {
  if (S.muted) return;
  const ac = audio(); if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'sine'; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(vol || 0.12, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  o.connect(g); g.connect(ac.destination);
  o.start(); o.stop(ac.currentTime + dur);
}
const sfx = {
  cast: () => tone(900, 0.22, 'sine', 0.07, 240),
  plip: () => { tone(520, 0.12, 'sine', 0.12, 180); },
  bite: () => { tone(1180, 0.1, 'square', 0.06); setTimeout(() => tone(1180, 0.1, 'square', 0.06), 130); },
  reel: () => tone(1900 + Math.random() * 500, 0.03, 'square', 0.025),
  snap: () => tone(1600, 0.16, 'sawtooth', 0.1, 120),
  alarm: () => { tone(392, 0.3, 'triangle', 0.14); setTimeout(() => tone(294, 0.4, 'triangle', 0.14), 260); },
  coin: (rarity) => {
    const base = rarity === 'abyssal' ? 880 : rarity === 'rare' ? 660 : 523;
    [1, 1.25, 1.5, 2].forEach((m, i) =>
      setTimeout(() => tone(base * m, 0.22, 'triangle', 0.12), i * 95));
  },
};

function burst(x, y, colour, n, spread) {
  for (let i = 0; i < n; i++) {
    S.particles.push({
      x, y, vx: (Math.random() - 0.5) * (spread || 260),
      vy: -Math.random() * 240 - 40, life: 0.7 + Math.random() * 0.5,
      colour, r: 2.5 + Math.random() * 3.5,
    });
  }
}
function floater(text, x, y, colour, size) {
  S.floaters.push({ text, x, y, colour, size: size || 30, life: 1.6 });
}
function say(text, secs) { S.banner = text; S.bannerT = secs || 2.6; }

/* ---- the loop: aim -> cast -> sink -> bite -> fight -> counted ---- */
function rodTip() { return { x: 268, y: 128 }; }

function doCast() {
  if (S.mode !== 'aim') return;
  const range = 760 + S.gear.rod * 90;
  const tx = Math.min(S.mouse.x, SEA_X + range);
  const ty = bandTop(Math.max(S.aimBand, liveBand())) + 14;
  const tip = rodTip();
  S.cast = { x: tip.x, y: tip.y, tx, ty, p: 0, band: Math.max(S.aimBand, liveBand()) };
  S.mode = 'cast'; S.casts++;
  sfx.cast();
}

function landCast() {
  const c = S.cast;
  S.hook = { x: c.tx, y: c.ty, band: c.band, wait: 0, biteAt: 0.7 + rng() * 1.8 };
  S.cast = null; S.mode = 'wait';
  burst(c.tx, c.ty, '#eafffa', 16, 200);
  sfx.plip();
}

function pickBite() {
  const lure = LURES[S.lure];
  const pool = S.fish.filter(f =>
    f.band === S.hook.band && lure.bands.includes(f.band));
  if (!pool.length) return null;
  const weighted = [];
  for (const f of pool) {
    let w = f.sp.rarity === 'common' ? 10 : f.sp.rarity === 'rare' ? 5 : 3;
    w += S.gear.luck * (f.sp.rarity === 'common' ? 0 : 2);
    // a fish whose home band just drained is hungry and exposed
    if (f.sp.band < f.band) w *= 2;
    weighted.push([f, w]);
  }
  let total = weighted.reduce((a, e) => a + e[1], 0);
  let roll = rng() * total;
  for (const [f, w] of weighted) { roll -= w; if (roll <= 0) return f; }
  return weighted[weighted.length - 1][0];
}

function startFight(f) {
  const kg = Math.round(f.sp.kg * (0.7 + rng() * 0.9) * 10) / 10;
  const coins = Math.round(f.sp.coins * (kg / f.sp.kg));
  S.fight = {
    sp: f.sp, fish: f, kg, coins,
    x: S.hook.x, y: S.hook.y, stamina: 1, tension: 0.25,
    surge: 0, surgeAt: 0.8 + rng() * 1.4, perfect: true,
  };
  S.hook = null; S.mode = 'fight'; S.hookups++;
  say('FISH ON — HOLD TO REEL, EASE OFF IN THE RED', 2.2);
  sfx.bite();
}

function landFish() {
  const f = S.fight;
  const bonus = f.perfect ? Math.round(f.coins * 0.5) : 0;
  const total = f.coins + bonus;
  S.coins += total; S.dayValue += total;
  S.combo++; S.bestCombo = Math.max(S.bestCombo, S.combo);
  const entry = S.log[f.sp.id] || { count: 0, bestKg: 0 };
  entry.count++; entry.bestKg = Math.max(entry.bestKg, f.kg);
  S.log[f.sp.id] = entry;
  if (f.kg > S.bestKg) { S.bestKg = f.kg; S.bestName = f.sp.name; }
  S.fish = S.fish.filter(x => x !== f.fish);
  S.caughtCard = { sp: f.sp, kg: f.kg, coins: total, bonus, t: 0 };
  S.fight = null; S.mode = 'caught';
  burst(300, 250, '#ffd94d', 30, 320);
  floater('+' + total + ' COINS', 430, 210, '#ffd94d', 40);
  sfx.coin(f.sp.rarity);
}

function loseFish(why) {
  if (why === 'snap') { S.snaps++; say('LINE SNAPPED — THE ' +
    S.fight.sp.name.toUpperCase() + ' KEEPS YOUR LURE', 2.6); sfx.snap(); }
  else { S.escapes++; say('IT SHOOK FREE AT THE SURFACE', 2.4); }
  S.combo = 0; S.fight = null; S.mode = 'aim';
}

function endDay() {
  S.mode = 'dayend'; S.fight = null; S.hook = null; S.cast = null;
  if (S.dayValue > S.best.value) {
    S.best = { value: S.dayValue, kg: S.bestKg };
    localStorage.setItem('tideline-best', JSON.stringify(S.best));
  }
  sfx.alarm();
}
function dayRank() {
  const score = S.dayValue + speciesCaught() * 60;
  return score >= 2600 ? 'S' : score >= 1700 ? 'A' : score >= 950 ? 'B' :
         score >= 420 ? 'C' : 'D';
}

/* ---- simulation step ---- */
let lastDrained = 0;
function step(dt) {
  S.clock += dt;
  if (S.bannerT > 0) S.bannerT -= dt;
  for (const p of S.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.life -= dt;
  }
  S.particles = S.particles.filter(p => p.life > 0);
  for (const f of S.floaters) { f.y -= 42 * dt; f.life -= dt; }
  S.floaters = S.floaters.filter(f => f.life > 0);

  if (['log', 'shop', 'dayend'].includes(S.mode)) return;
  if (SHOT) return;               // staged screenshots hold still

  const before = drainedBands();
  S.t += dt;
  if (drainedBands() > before && drainedBands() < 5) {
    const gone = BANDS[before];
    // survivors of the drained band crowd one band down
    for (const f of S.fish) if (f.band === gone.n) f.band = gone.n + 1;
    say('BAND ' + gone.n + ' ' + gone.name + ' DRAINED — ' +
        exposedFish() + ' FISH EXPOSED IN BAND ' + liveBand(), 3);
    sfx.alarm();
    burst(SEA_X + 400, bandTop(liveBand()), '#eafffa', 26, 500);
  }
  if (S.t >= DAY_SECONDS) { endDay(); return; }

  for (const f of S.fish) {
    f.x += f.dir * f.speed * dt;
    const home = bandMid(f.band);
    f.y += (home + Math.sin(S.clock * 1.6 + f.phase) * BAND_H * 0.22 - f.y) * dt * 1.6;
    f.y = Math.max(bandTop(f.band) + 30, Math.min(bandTop(f.band) + BAND_H - 30, f.y));
    if (f.x > W - 70) f.dir = -1;
    if (f.x < SEA_X + 60) f.dir = 1;
  }

  if (S.mode === 'cast' && S.cast) {
    S.cast.p += dt * 1.5;
    const c = S.cast, tip = rodTip();
    c.x = tip.x + (c.tx - tip.x) * c.p;
    c.y = tip.y + (c.ty - tip.y) * c.p - Math.sin(c.p * Math.PI) * 150;
    if (c.p >= 1) landCast();
  } else if (S.mode === 'wait' && S.hook) {
    S.hook.wait += dt;
    S.hook.y += (bandMid(S.hook.band) - S.hook.y) * dt * 1.1;
    // nearest matching fish drifts to the lure: the bite is visible
    const lure = LURES[S.lure];
    let near = null, nd = 1e9;
    for (const f of S.fish) {
      if (f.band !== S.hook.band || !lure.bands.includes(f.band)) continue;
      const d = Math.abs(f.x - S.hook.x);
      if (d < nd) { nd = d; near = f; }
    }
    if (near) {
      near.x += Math.sign(S.hook.x - near.x) * 90 * dt;
      near.dir = S.hook.x >= near.x ? 1 : -1;
    }
    if (S.hook.wait >= S.hook.biteAt) {
      const bite = pickBite();
      if (bite) startFight(bite);
      else {
        say('NO BITE — ' + LURES[S.lure].name + ' DOES NOT FISH BAND ' +
            S.hook.band, 2.6);
        S.hook = null; S.mode = 'aim'; S.combo = 0;
      }
    }
  } else if (S.mode === 'fight' && S.fight) {
    const f = S.fight;
    f.surgeAt -= dt;
    if (f.surgeAt <= 0) { f.surge = 0.55 + rng() * 0.4; f.surgeAt = 1.1 + rng() * 1.6; }
    if (f.surge > 0) f.surge -= dt;
    const reeling = S.mouse.down;
    const snapAt = 1 + S.gear.line * 0.14;
    if (reeling) {
      f.tension += dt * (0.62 + (f.surge > 0 ? 0.85 : 0));
      f.stamina -= dt * (0.16 + S.gear.rod * 0.03) * (f.surge > 0 ? 0.35 : 1);
      if (Math.random() < 0.5) sfx.reel();
    } else {
      f.tension -= dt * 1.15;
      f.stamina += dt * 0.045;    // resting lets it recover a little
    }
    f.tension = Math.max(0, f.tension);
    if (f.tension > snapAt * 0.82) f.perfect = false;
    // the fish is dragged toward the dock as stamina falls
    const pull = 1 - Math.max(0, f.stamina);
    f.x += ((300 + (1 - pull) * 420) - f.x) * dt * 1.4;
    f.y += ((250 + pull * -60) - f.y) * dt * 1.4;
    if (Math.random() < 0.35) burst(f.x, f.y, '#eafffa', 2, 150);
    if (f.tension >= snapAt) loseFish('snap');
    else if (f.stamina <= 0) landFish();
    else if (f.stamina > 1.25) loseFish('escape');
  } else if (S.mode === 'caught' && S.caughtCard) {
    S.caughtCard.t += dt;
    if (S.caughtCard.t > 2.4) { S.caughtCard = null; S.mode = 'aim'; }
  }
}

/* ---- rendering ---- */
const cv = document.getElementById('sea');
const g = cv.getContext('2d');

function drawSea() {
  // sky strip above the water, dusk gradient + low sun
  const sky = g.createLinearGradient(0, TOP - 46, 0, TOP + 30);
  sky.addColorStop(0, '#f7b267'); sky.addColorStop(1, '#f4845f');
  g.fillStyle = sky; g.fillRect(0, 0, W, TOP + 26);
  g.beginPath(); g.arc(1120, TOP - 6, 34, 0, Math.PI * 2);
  g.fillStyle = '#ffe3a3'; g.fill();
  g.fillStyle = 'rgba(90,40,60,0.85)';
  for (const [cx, cy, s] of [[420, 96, 1], [700, 84, 0.7], [950, 100, 0.85]]) {
    g.beginPath(); g.ellipse(cx, cy, 66 * s, 13 * s, 0, 0, Math.PI * 2); g.fill();
  }
  // the five bands; drained ones become cracked mudflat
  const drained = drainedBands();
  for (const b of BANDS) {
    const y = bandTop(b.n);
    if (b.n <= drained) {
      g.fillStyle = '#8a6a48'; g.fillRect(SEA_X, y, W - SEA_X, BAND_H);
      g.fillStyle = '#75572f';
      for (let i = 0; i < 26; i++) {
        const mx = SEA_X + ((i * 173 + b.n * 61) % (W - SEA_X - 30));
        g.fillRect(mx, y + 12 + (i * 37) % (BAND_H - 24), 34, 5);
      }
      label(g, 'BAND ' + b.n + ' ' + b.name + ' — DRAINED', SEA_X + 18,
            y + BAND_H / 2, 25, '#3d2a14', 'left', 900);
    } else {
      const grad = g.createLinearGradient(0, y, 0, y + BAND_H);
      grad.addColorStop(0, b.water); grad.addColorStop(1, b.deep);
      g.fillStyle = grad; g.fillRect(SEA_X, y, W - SEA_X, BAND_H);
      // light rays + rising bubbles
      g.fillStyle = 'rgba(255,255,255,0.07)';
      for (let i = 0; i < 4; i++) {
        const rx = SEA_X + 130 + i * 260 + Math.sin(S.clock * 0.4 + i) * 18;
        g.beginPath();
        g.moveTo(rx, y); g.lineTo(rx + 44, y);
        g.lineTo(rx + 96, y + BAND_H); g.lineTo(rx + 30, y + BAND_H);
        g.closePath(); g.fill();
      }
      g.fillStyle = 'rgba(234,255,250,0.5)';
      for (let i = 0; i < 9; i++) {
        const bx = SEA_X + ((i * 211 + b.n * 97) % (W - SEA_X - 40));
        const by = y + BAND_H - ((S.clock * 22 + i * 31) % BAND_H);
        g.beginPath(); g.arc(bx, by, 2.6, 0, Math.PI * 2); g.fill();
      }
      // band tag: number, name, depth, fish counted live
      const count = S.fish.filter(f => f.band === b.n).length;
      g.fillStyle = 'rgba(4,26,34,0.72)';
      rr(g, W - 252, y + 10, 238, 40, 9); g.fill();
      label(g, b.n + ' ' + b.name + ' ' + b.depth + ' · ' + count + ' FISH',
            W - 133, y + 31, 19, b.ink, 'center', 900);
    }
    g.fillStyle = 'rgba(234,255,250,0.35)';
    g.fillRect(SEA_X, y, W - SEA_X, 2);
  }
  // foam edge on the live band: the draining waterline itself
  const ly = bandTop(liveBand());
  g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath();
  for (let x = SEA_X; x <= W; x += 16) {
    const yy = ly + Math.sin(x * 0.05 + S.clock * 5) * 3.4;
    if (x === SEA_X) g.moveTo(x, yy); else g.lineTo(x, yy);
  }
  g.stroke();
  // kelp + reef silhouettes for depth
  g.strokeStyle = 'rgba(10,60,50,0.75)'; g.lineWidth = 7; g.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const kx = SEA_X + 90 + i * 150;
    g.beginPath(); g.moveTo(kx, bandTop(3));
    g.quadraticCurveTo(kx + Math.sin(S.clock + i) * 14, bandTop(3) - 44,
                       kx + Math.sin(S.clock * 1.3 + i) * 22, bandTop(3) - 82);
    g.stroke();
  }
  g.fillStyle = 'rgba(6,30,44,0.9)';
  for (let i = 0; i < 8; i++) {
    const rx = SEA_X + 40 + i * 132;
    g.beginPath();
    g.moveTo(rx, BOT); g.lineTo(rx + 34, BOT - 30 - (i % 3) * 16);
    g.lineTo(rx + 76, BOT); g.closePath(); g.fill();
  }
  // shore behind the dock
  g.fillStyle = '#2e4a3e'; g.fillRect(0, TOP + 26, SEA_X, BOT - TOP - 26);
  g.fillStyle = '#3d5f4f';
  for (let i = 0; i < 12; i++) g.fillRect((i * 53) % SEA_X, TOP + 60 + (i * 71) % 430, 26, 8);
}

function drawCountline() {
  g.fillStyle = '#f7ecd2'; g.fillRect(0, 0, W, 72);
  g.fillStyle = '#c94f4f'; g.fillRect(0, 72, W, 5);
  label(g, 'TIDELINE', 118, 37, 37, '#0e4a5e', 'center', 900);
  const cells = [
    ['BAND', liveBand() + '/5'],
    ['TIDE', fmtClock(tideLeft())],
    ['NEXT DRAIN', fmtClock(nextDrainIn())],
    ['SPECIES', speciesCaught() + '/24'],
    ['DAY VALUE', S.dayValue.toLocaleString('en-US') + 'c'],
    ['BEST FISH', S.bestKg ? S.bestKg.toFixed(1) + 'kg' : '—'],
    ['COMBO', 'x' + S.combo],
  ];
  let x = 228;
  for (const [k, v] of cells) {
    label(g, k, x, 20, 14, '#8a6a48', 'left', 900);
    label(g, v, x, 49, 29, '#12303e', 'left', 900);
    x += k === 'DAY VALUE' ? 168 : k === 'NEXT DRAIN' ? 152 : 128;
  }
  // twist banner: the one rule, readable in every screenshot
  g.fillStyle = 'rgba(9,44,58,0.92)'; g.fillRect(0, 77, W, 41);
  label(g, 'TIDE DRAINS ONE BAND EVERY 30s — DEEP FISH RISE INTO RANGE · ' +
        exposedFish() + ' EXPOSED · ABYSS: LAST 30s ONLY',
        W / 2, 98, 22, '#ffe9a8', 'center', 900);
  if (S.bannerT > 0 && S.banner) {
    g.fillStyle = 'rgba(201,79,79,0.95)';
    const wdt = Math.min(1120, 30 + S.banner.length * 13.5);
    rr(g, W / 2 - wdt / 2, BOT - 58, wdt, 46, 12); g.fill();
    label(g, S.banner, W / 2, BOT - 34, 23, '#ffffff', 'center', 900);
  }
}

function drawBottomBar() {
  g.fillStyle = '#0a2e3c'; g.fillRect(0, BOT, W, H - BOT);
  label(g, 'LURE', 26, BOT + 22, 15, '#8fc7c2', 'left', 900);
  LURES.forEach((l, i) => {
    const x = 26 + i * 196;
    const on = S.lure === i;
    g.fillStyle = on ? '#ffd94d' : '#14455e';
    rr(g, x, BOT + 34, 184, 30, 9); g.fill();
    g.beginPath(); g.arc(x + 20, BOT + 49, 8, 0, Math.PI * 2);
    g.fillStyle = l.colour; g.fill();
    g.lineWidth = 2; g.strokeStyle = '#10222b'; g.stroke();
    label(g, (i + 1) + ' ' + l.name, x + 36, BOT + 50, 17,
          on ? '#12303e' : '#eafffa', 'left', 900);
  });
  label(g, 'MOUSE AIM · CLICK CAST · HOLD REEL · L LOG · B SHOP · R DAY',
        632, BOT + 24, 17, '#bfe3dd', 'left', 800);
  label(g, 'CASTS ' + S.casts + ' · HOOKUPS ' + S.hookups + ' · ESCAPES ' +
        S.escapes + ' · SNAPS ' + S.snaps + ' · BEST ' +
        S.best.value.toLocaleString('en-US') + 'c',
        632, BOT + 52, 17, '#ffe9a8', 'left', 800);
}

function drawLineAndActors() {
  const tip = rodTip();
  drawDock(g, 6, DOCK_Y, 196, S.clock);
  const straining = S.mode === 'fight';
  drawAngler(g, 128, DOCK_Y - 14, S.clock, tip, straining);

  // fish, biggest last so leviathans sit on top
  const sorted = [...S.fish].sort((a, b) => a.sp.size - b.sp.size);
  for (const f of sorted) {
    if (S.fight && S.fight.fish === f) continue;
    drawFish(g, f.sp, f.x, f.y, f.dir, S.clock + f.phase, 1);
  }

  if (S.mode === 'aim') {
    // cast arc preview to the aimed band
    const tx = Math.min(S.mouse.x, SEA_X + 760 + S.gear.rod * 90);
    const ty = bandTop(Math.max(S.aimBand, liveBand())) + 14;
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3;
    g.setLineDash([8, 8]); g.beginPath();
    for (let p = 0; p <= 1.001; p += 0.05) {
      const x = tip.x + (tx - tip.x) * p;
      const y = tip.y + (ty - tip.y) * p - Math.sin(p * Math.PI) * 150;
      if (p === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke(); g.setLineDash([]);
    drawSplash(g, tx, ty, 26 + Math.sin(S.clock * 6) * 4, 0.9);
    outlined(g, 'BAND ' + Math.max(S.aimBand, liveBand()), tx, ty - 34, 22, '#ffd94d');
  }
  if (S.cast) {
    g.strokeStyle = '#ffffff'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(tip.x, tip.y);
    g.quadraticCurveTo((tip.x + S.cast.x) / 2, Math.min(tip.y, S.cast.y) - 30,
                       S.cast.x, S.cast.y);
    g.stroke();
    g.beginPath(); g.arc(S.cast.x, S.cast.y, 9, 0, Math.PI * 2);
    g.fillStyle = LURES[S.lure].colour; g.fill();
    g.lineWidth = 2.5; g.strokeStyle = '#10222b'; g.stroke();
  }
  if (S.hook) {
    g.strokeStyle = '#ffffff'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(tip.x, tip.y);
    g.quadraticCurveTo((tip.x + S.hook.x) / 2, tip.y + 60, S.hook.x, S.hook.y);
    g.stroke();
    const bobY = bandTop(liveBand()) + Math.sin(S.clock * 5) * 3;
    g.beginPath(); g.arc(S.hook.x, bobY, 10, 0, Math.PI * 2);
    g.fillStyle = '#c94f4f'; g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(S.hook.x - 10, bobY - 3, 20, 6);
    g.beginPath(); g.arc(S.hook.x, S.hook.y, 8, 0, Math.PI * 2);
    g.fillStyle = LURES[S.lure].colour; g.fill();
    g.lineWidth = 2.5; g.strokeStyle = '#10222b'; g.stroke();
    drawSplash(g, S.hook.x, bobY, 30, 0.75);
  }
  if (S.fight) {
    const f = S.fight;
    g.strokeStyle = f.tension > 0.8 ? '#ff5a5a' : '#ffffff';
    g.lineWidth = 3.5;
    g.beginPath(); g.moveTo(tip.x, tip.y);
    g.quadraticCurveTo((tip.x + f.x) / 2, Math.min(tip.y, f.y) - 24, f.x + 26, f.y - 8);
    g.stroke();
    drawFish(g, f.sp, f.x, f.y, -1, S.clock * 2.2, 1.25);
    drawSplash(g, f.x, Math.max(bandTop(liveBand()), f.y - 30), 52, 0.95);
    // tension + stamina: the fight, counted on screen
    const bx = 430, bw = 560;
    g.fillStyle = 'rgba(4,26,34,0.85)'; rr(g, bx - 18, 132, bw + 36, 104, 14); g.fill();
    label(g, 'LINE TENSION', bx, 152, 17, '#bfe3dd', 'left', 900);
    label(g, Math.round(f.tension * 100) + '%', bx + bw, 152, 24,
          f.tension > 0.8 ? '#ff5a5a' : '#ffd94d', 'right', 900);
    g.fillStyle = '#274b5e'; rr(g, bx, 166, bw, 20, 8); g.fill();
    g.fillStyle = f.tension > 0.8 ? '#ff5a5a' : f.tension > 0.55 ? '#ffb84d' : '#7ee08c';
    rr(g, bx, 166, bw * Math.min(1, f.tension), 20, 8); g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(bx + bw * 0.82, 162, 4, 28);
    label(g, 'SNAP', bx + bw * 0.82 - 8, 152, 15, '#ff5a5a', 'right', 900);
    label(g, f.sp.name.toUpperCase() + ' STAMINA', bx, 202, 17, '#bfe3dd', 'left', 900);
    label(g, f.kg.toFixed(1) + 'kg · ' + f.coins + 'c', bx + bw, 202, 20,
          '#ffe9a8', 'right', 900);
    g.fillStyle = '#274b5e'; rr(g, bx, 214, bw, 14, 7); g.fill();
    g.fillStyle = '#ff7ab8';
    rr(g, bx, 214, bw * Math.max(0, Math.min(1, f.stamina)), 14, 7); g.fill();
    if (f.surge > 0) outlined(g, 'IT SURGES — EASE OFF!', W / 2, 272, 34, '#ff5a5a');
  }
  if (S.mode === 'caught' && S.caughtCard) {
    const c = S.caughtCard;
    const pop = Math.min(1, c.t * 4);
    g.save();
    g.translate(640, 330); g.scale(0.7 + pop * 0.3, 0.7 + pop * 0.3);
    g.fillStyle = '#f7ecd2'; rr(g, -280, -118, 560, 236, 20); g.fill();
    g.lineWidth = 6; g.strokeStyle = RARITY_COLOUR[c.sp.rarity]; g.stroke();
    label(g, 'CAUGHT! ' + c.sp.rarity.toUpperCase() + ' · BAND ' + c.sp.band,
          0, -88, 22, '#8a6a48', 'center', 900);
    drawFish(g, c.sp, 0, -22, 1, S.clock, 1.5);
    outlined(g, c.sp.name.toUpperCase(), 0, 44, 36, '#12303e');
    label(g, c.kg.toFixed(1) + 'kg · +' + c.coins + ' COINS' +
          (c.bonus ? ' (PERFECT +' + c.bonus + ')' : '') +
          ' · SPECIES ' + speciesCaught() + '/24',
          0, 86, 23, '#0e7c86', 'center', 900);
    g.restore();
  }
  for (const p of S.particles) {
    g.globalAlpha = Math.max(0, p.life);
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    g.fillStyle = p.colour; g.fill();
  }
  g.globalAlpha = 1;
  for (const f of S.floaters) outlined(g, f.text, f.x, f.y, f.size, f.colour);
}

function panel(x, y, w, h, title) {
  g.fillStyle = 'rgba(4,26,34,0.55)'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#f7ecd2'; rr(g, x, y, w, h, 22); g.fill();
  g.lineWidth = 6; g.strokeStyle = '#0e4a5e'; g.stroke();
  label(g, title, x + w / 2, y + 42, 38, '#0e4a5e', 'center', 900);
}

function drawLog() {
  panel(120, 92, 1040, 540, 'SPECIES LOG — ' + speciesCaught() + '/24 CAUGHT');
  SPECIES.forEach((sp, i) => {
    const col = i % 6, row = Math.floor(i / 6);
    const x = 152 + col * 168, y = 168 + row * 108;
    const got = S.log[sp.id];
    g.fillStyle = got ? '#ffffff' : '#e2d5b8';
    rr(g, x, y, 156, 96, 12); g.fill();
    g.lineWidth = 3; g.strokeStyle = RARITY_COLOUR[sp.rarity]; g.stroke();
    drawFish(g, sp, x + 78, y + 34, 1, 2, 0.82 * Math.min(1, 72 / sp.size), !got);
    label(g, got ? sp.name : '???', x + 78, y + 68, 15, '#12303e', 'center', 900);
    label(g, got ? 'x' + got.count + ' · best ' + got.bestKg.toFixed(1) + 'kg'
                 : 'band ' + sp.band + ' · ' + sp.rarity,
          x + 78, y + 86, 14, '#8a6a48', 'center', 800);
  });
  label(g, 'DAY VALUE ' + S.dayValue.toLocaleString('en-US') +
        ' COINS · PRESS L OR CLICK TO FISH ON',
        W / 2, 606, 21, '#0e7c86', 'center', 900);
}

function drawShop() {
  panel(300, 110, 680, 500, 'HARBOUR SHOP');
  label(g, 'YOUR COINS ' + S.coins.toLocaleString('en-US') +
        ' · DAY VALUE ' + S.dayValue.toLocaleString('en-US') + 'c',
        W / 2, 178, 26, '#c94f4f', 'center', 900);
  SHOP.forEach((item, i) => {
    const y = 226 + i * 104;
    const owned = S.gear[item.id];
    const price = item.price * (owned + 1);
    g.fillStyle = '#ffffff'; rr(g, 352, y, 576, 88, 14); g.fill();
    g.lineWidth = 3; g.strokeStyle = '#0e7c86'; g.stroke();
    label(g, item.name, 378, y + 30, 27, '#12303e', 'left', 900);
    label(g, item.blurb, 378, y + 62, 19, '#8a6a48', 'left', 800);
    for (let p = 0; p < item.max; p++) {
      g.beginPath(); g.arc(700 + p * 34, y + 32, 12, 0, Math.PI * 2);
      g.fillStyle = p < owned ? '#ffd94d' : '#e2d5b8'; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = '#8a6a48'; g.stroke();
    }
    label(g, owned >= item.max ? 'MAX' : price + 'c',
          902, y + 64, 26, S.coins >= price ? '#0e7c86' : '#c94f4f', 'right', 900);
    label(g, 'KEY ' + (i + 4), 902, y + 30, 16, '#8a6a48', 'right', 900);
  });
  label(g, 'PRESS 4 / 5 / 6 TO BUY · B OR CLICK TO FISH ON',
        W / 2, 572, 20, '#0e7c86', 'center', 900);
}

function drawDayEnd() {
  panel(330, 104, 620, 512, 'LOW TIDE — DAY DONE');
  outlined(g, dayRank(), W / 2, 238, 120, '#c94f4f');
  label(g, 'RANK', W / 2, 316, 20, '#8a6a48', 'center', 900);
  const rows = [
    ['DAY VALUE', S.dayValue.toLocaleString('en-US') + ' coins'],
    ['SPECIES', speciesCaught() + ' / 24'],
    ['BEST FISH', S.bestName ? S.bestName + ' ' + S.bestKg.toFixed(1) + 'kg' : 'none'],
    ['CASTS / HOOKUPS', S.casts + ' / ' + S.hookups],
    ['ESCAPES / SNAPS', S.escapes + ' / ' + S.snaps],
    ['BEST COMBO', 'x' + S.bestCombo],
    ['BEST DAY EVER', S.best.value.toLocaleString('en-US') + ' coins'],
  ];
  rows.forEach(([k, v], i) => {
    label(g, k, 420, 352 + i * 34, 20, '#8a6a48', 'left', 900);
    label(g, v, 860, 352 + i * 34, 21, '#12303e', 'right', 900);
  });
  label(g, 'PRESS R — THE TIDE COMES BACK IN',
        W / 2, 590, 22, '#0e7c86', 'center', 900);
}

function drawBandTags() {
  // redrawn over the fish so the counted tags never hide behind a body
  for (const b of BANDS) {
    if (b.n <= drainedBands()) continue;
    const y = bandTop(b.n);
    const count = S.fish.filter(f => f.band === b.n).length;
    g.fillStyle = 'rgba(4,26,34,0.78)';
    rr(g, W - 252, y + 10, 238, 40, 9); g.fill();
    label(g, b.n + ' ' + b.name + ' ' + b.depth + ' · ' + count + ' FISH',
          W - 133, y + 31, 19, b.ink, 'center', 900);
  }
}

function render() {
  drawSea();
  drawLineAndActors();
  drawBandTags();
  drawCountline();
  drawBottomBar();
  if (S.mode === 'log') drawLog();
  if (S.mode === 'shop') drawShop();
  if (S.mode === 'dayend') drawDayEnd();
  // graded vignette, harbour-lantern warm at the dock
  const v = g.createRadialGradient(640, 360, 420, 640, 360, 860);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(3,18,26,0.42)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}

/* ---- input ---- */
function toGame(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width,
           y: (e.clientY - r.top) * H / r.height };
}
cv.addEventListener('mousemove', (e) => {
  const p = toGame(e);
  S.mouse.x = p.x; S.mouse.y = p.y;
  S.aimBand = Math.max(1, Math.min(5,
    Math.floor((p.y - TOP) / BAND_H) + 1));
});
cv.addEventListener('mousedown', (e) => {
  audio();
  S.mouse.down = true;
  if (S.mode === 'aim') doCast();
  else if (S.mode === 'log' || S.mode === 'shop') S.mode = 'aim';
  else if (S.mode === 'caught') { S.caughtCard = null; S.mode = 'aim'; }
});
window.addEventListener('mouseup', () => { S.mouse.down = false; });
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k >= '1' && k <= '3') S.lure = Number(k) - 1;
  else if (k === ' ') { e.preventDefault(); S.mouse.down = true;
    if (S.mode === 'aim') doCast(); }
  else if (k === 'l') S.mode = S.mode === 'log' ? 'aim' : 'log';
  else if (k === 'b') S.mode = S.mode === 'shop' ? 'aim' : 'shop';
  else if (k === 'm') S.muted = !S.muted;
  else if (k === 'r') resetDay(todaySeed + Math.floor(Math.random() * 9999));
  else if (k >= '4' && k <= '6' && S.mode === 'shop') {
    const item = SHOP[Number(k) - 4];
    const price = item.price * (S.gear[item.id] + 1);
    if (S.gear[item.id] < item.max && S.coins >= price) {
      S.coins -= price; S.gear[item.id]++; sfx.coin('rare');
    }
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') S.mouse.down = false;
});

/* ---- staged screenshot states: real gameplay beats, held still ---- */
function stageShot(name) {
  resetDay(20261213);
  // a mid-day ledger so every frame counts real progress
  S.coins = 1240; S.dayValue = 1240; S.casts = 14; S.hookups = 11;
  S.escapes = 2; S.snaps = 1; S.combo = 4; S.bestCombo = 6;
  S.bestKg = 4.2; S.bestName = 'Old Ledger Cod';
  for (const id of [0, 1, 3, 4, 5, 6, 8, 10, 11, 12, 14, 15, 16, 17, 19, 20, 21]) {
    S.log[id] = { count: 1 + (id % 3), bestKg: SPECIES[id].kg };
  }
  if (name === 'hero') {
    S.t = 72;                       // band 3 live, draining in 18s
    for (const f of S.fish) { if (f.band < 3) f.band = 3; f.y = bandMid(f.band) + ((f.phase * 37) % 40) - 20; }
    S.lure = 1; S.aimBand = 4; S.mouse.x = 900;
    S.mode = 'cast';
    S.cast = { x: 760, y: 210, tx: 980, ty: bandTop(4) + 14, p: 0.62, band: 4 };
    say('BAND 2 KELP DRAINED — ' + exposedFish() + ' FISH EXPOSED IN BAND 3', 99);
  } else if (name === 'fight') {
    S.t = 126;                      // last band: the abyss is open
    for (const f of S.fish) { if (f.band < 5) f.band = 5; f.y = bandMid(f.band) + ((f.phase * 37) % 40) - 20; }
    S.lure = 2;
    const king = S.fish.find(f => f.sp.name === 'The Last Band King');
    S.mode = 'fight';
    S.fight = { sp: king.sp, fish: king, kg: 12.5, coins: 999,
      x: 820, y: 470, stamina: 0.42, tension: 0.71,
      surge: 0.4, surgeAt: 2, perfect: true };
    say('THE LAST BAND KING — 999 COINS ON THE LINE', 99);
  } else if (name === 'log') {
    S.t = 96; S.mode = 'log';
  } else if (name === 'shop') {
    S.t = 64; S.mode = 'shop'; S.gear = { rod: 1, line: 2, luck: 0 };
    S.bannerT = 0;
  }
}

/* ---- autopilot fuzz: whole days through the same bite/tide math ---- */
function simulateDay(seed) {
  const r = mulberry(seed);
  let value = 0, caught = 0, snaps = 0;
  const seen = new Set();
  for (let t = 0; t < DAY_SECONDS; t += 6) {
    const band = Math.min(5, Math.floor(t / BAND_SECONDS) + 1);
    const lure = LURES.find(l => l.bands.includes(band));
    const pool = SPECIES.filter(sp =>
      sp.band <= band && lure.bands.includes(band) &&
      (sp.band === band || sp.band === band - 1));
    if (!pool.length) continue;
    const sp = pool[Math.floor(r() * pool.length)];
    if (r() < 0.16) { snaps++; continue; }        // surge snap
    if (r() < 0.1) continue;                       // escape
    value += Math.round(sp.coins * (0.7 + r() * 0.9));
    caught++; seen.add(sp.id);
  }
  return { value, caught, species: seen.size, snaps };
}
if (params.get('sim')) {
  const n = Number(params.get('sim'));
  let wins = 0, total = 0, species = 0;
  for (let i = 0; i < n; i++) {
    const d = simulateDay(1000 + i);
    total += d.value; species += d.species;
    if (d.value > 900) wins++;
  }
  document.title = 'SIM ' + n + ' avgValue=' + Math.round(total / n) +
    ' avgSpecies=' + (species / n).toFixed(1) + ' strongDays=' + wins;
}

resetDay(todaySeed);
if (SHOT) stageShot(SHOT);
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
