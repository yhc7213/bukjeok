// Balance bot: plays the alley with the income formula (no walking visitors), always buying
// whatever pays for itself soonest, and prints how long each step of the game takes.
// Usage: node tools/simulate.mjs [hours] [--move]     (--move: also moves to new alleys)
import * as C from '../js/core.js';

const hours = Number(process.argv[2]) || 12;
const moves = process.argv.includes('--move');

function options(g) {
  const list = [];
  C.STALLS.forEach((def, i) => {
    const s = g.stalls[i];
    if (C.canOpen(g, i)) {
      let extra = 0;
      for (let t = 1; t < 25; t++) extra += C.tasteCost(i, t);
      list.push({
        name: `open ${def.id}`, cost: C.openCost(i), plan: C.openCost(i) + extra,
        run: (x) => C.buyOpen(x, i), dream: (x) => { C.buyOpen(x, i); x.stalls[i].taste = 25; },
      });
    }
    if (!s.open) return;
    list.push({ name: `taste ${def.id}`, cost: C.tasteCost(i, s.taste), run: (x) => C.buyTaste(x, i) });
    if (s.speed < C.RULES.speedMax) list.push({ name: `speed ${def.id}`, cost: C.speedCost(i, s.speed), run: (x) => C.buySpeed(x, i) });
    if (s.seats < C.RULES.seatsMax) list.push({ name: `seats ${def.id}`, cost: C.seatsCost(i, s.seats), run: (x) => C.buySeats(x, i) });
  });
  for (const key of ['sign', 'mood', 'vip']) {
    if (g.ups[key] < C.UPS[key].max) list.push({ name: `up ${key}`, cost: C.upCost(key, g.ups[key]), run: (x) => C.buyUp(x, key) });
  }
  return list;
}

const clone = (g) => { const c = structuredClone(C.serialize(g)); c.coins = Infinity; return c; };

function best(g, rate) {
  let pick = null;
  for (const o of options(g)) {
    const trial = clone(g);
    (o.dream || o.run)(trial);
    const gain = C.estimateRate(trial) - rate;
    if (gain <= 0) continue;
    const score = Math.max(0, o.cost - g.coins) / rate + (o.plan || o.cost) / gain;
    if (!pick || score < pick.score) pick = { ...o, score };
  }
  return pick;
}

function forward(g, dt, rate) {
  g.time += dt;
  C.addCoins(g, rate * dt);
  const served = C.stallFlow(g).reduce((a, f) => a + f.perSec, 0) * dt;
  g.stats.served += served;
  g.stats.vip += served * C.vipChance(g);
  // An attentive player: taps, welcomes buses and calls out now and then.
  g.stats.taps += dt / 2; g.stats.boosts += dt / 120;
  if (C.openStalls(g).length >= 2) g.stats.bus += dt / 150;
}

const clock = (t) => `${String(Math.floor(t / 3600)).padStart(2)}h${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}m`;
const g = C.newGame(7);
let total = 0;                       // seconds played over all alleys
const marks = [60, 300, 600, 1800, 3600, 7200, 4 * 3600, 8 * 3600, 12 * 3600, 24 * 3600, 48 * 3600].filter((m) => m <= hours * 3600);
const log = (msg) => console.log(`${clock(total)}  ${msg}`);
const snapshot = () => {
  const lv = g.stalls.filter((s) => s.open).map((s) => `${s.taste}/${s.speed}/${s.seats}`).join(' ');
  log(`· ${C.fmt(C.estimateRate(g))}/초  보유 ${C.fmt(g.coins)}  간판 ${g.ups.sign} 전구 ${g.ups.mood} 입소문 ${g.ups.vip}  소문 ${g.rumor}(+${C.rumorGain(g)})  목표 ${g.goal}  [${lv}]`);
};

while (total < hours * 3600) {
  while (C.goalProgress(g).done) C.claimGoal(g);
  const rate = C.estimateRate(g);
  const pick = best(g, rate);
  const wait = pick ? Math.max(0, pick.cost - g.coins) / rate : 600;
  const before = total;
  const nextMark = marks.find((m) => m > total) ?? Infinity;
  const dt = Math.min(wait, hours * 3600 - total, nextMark - total);
  forward(g, dt, rate);
  total += dt;
  for (const m of marks) if (before < m && total >= m) snapshot();
  if (!pick || dt < wait) continue;
  pick.run(g);
  if (pick.name.startsWith('open')) log(`${pick.name}`);
  if (moves && C.rumorGain(g) >= Math.max(C.RULES.rumorNeed, (g.rumor + 12) * 0.8)) {
    const gain = C.rumorGain(g);
    C.moveAlley(g);
    log(`=== 새 골목 ${g.alley}번째 (소문 +${gain} → ${g.rumor}, 수입 ×${C.rumorMult(g).toFixed(2)}) ===`);
  }
}
snapshot();
