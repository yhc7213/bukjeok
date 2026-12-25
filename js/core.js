// 북적 — the rules of the night-market alley. No DOM here, so the same file runs in the
// browser, in the tests and in the balance bot.
//
// The alley is a small simulation: visitors walk in, queue at a stall, pay when served and
// leave (or hop to one more stall). Money comes only from served visitors, so a stall that
// is too slow or has too short a line visibly loses customers.

export const VERSION = 1;

// price: coins per serving at taste 1 · unlock: rent to open · time: seconds per serving.
// Stall i sits in row floor(i / 2), left (even) or right (odd) of the street. Row 0 is nearest the gate.
import { SHOPS } from './shops.js';

// The eight slots of an alley, cheapest first. What is sold in a slot depends on the alley (see
// shops.js); `name` here is only the first alley's, kept for old callers.
export const STALLS = [
  { id: 'bung', name: '붕어빵', price: 4, unlock: 0, time: 1.6 },
  { id: 'eomuk', name: '어묵', price: 30, unlock: 200, time: 1.8 },
  { id: 'tteok', name: '떡볶이', price: 300, unlock: 1.2e5, time: 2.0 },
  { id: 'hotteok', name: '호떡', price: 6000, unlock: 4e7, time: 2.2 },
  { id: 'kkochi', name: '닭꼬치', price: 1.2e5, unlock: 2.8e9, time: 2.4 },
  { id: 'mandu', name: '만두', price: 2.4e6, unlock: 1.3e11, time: 2.6 },
  { id: 'bingsu', name: '팥빙수', price: 5e7, unlock: 2e13, time: 2.8 },
  { id: 'tongdak', name: '통닭', price: 1e9, unlock: 2e15, time: 3.0 },
];

// Reaching one of these taste levels doubles the price and makes the stall more popular.
export const MILES = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500];
export const TIERS = ['노점', '포장마차', '맛집', '명물', '골목 대장', '전설'];

export const RULES = {
  tasteCost: 6, tasteGrowth: 1.15,
  speedCost: 30, speedGrowth: 1.75, speedMax: 20, speedStep: 0.15,
  seatsCost: 50, seatsGrowth: 4, seatsMax: 5, seatsBase: 3,
  popPerMile: 0.2,          // extra share of visitors per milestone
  vipPay: 8,                // a gold visitor pays this many times the price
  groupPay: 3,              // so does each visitor of a tour group
  hopsMax: 2,               // extra stalls one visitor may go on to
  helpSec: 0.45,            // a tap on a stall saves this much serving time
  boostSec: 14, boostCd: 70, boostMult: 2.5,   // the "호객" skill
  busSize: 10, busWait: 12, busGapMin: 75, busGapMax: 130,
  offlineRate: 0.5,
  startCoins: 30,           // enough for the very first upgrade, so the first tap does something
  maxVisitors: 150,
  rumorPer: 0.03, rumorBase: 1e5, rumorPow: 0.25, rumorNeed: 5,
  rareChance: 0.0025, rarePay: 25,     // one visitor in 400 is somebody special, and pays like it
  giftGapMin: 140, giftGapMax: 240, giftWait: 30, giftSec: 45, giftMin: 20,   // a bundle left in the alley
  findPer: 0.02, findSec: 120, findMin: 100,   // each discovery: income +2% for good, and a purse on the spot
  promoSec: 600, promoMax: 1800, promoMult: 2, // flyers: income doubled for a while
  snackSec: 1200,                              // a late-night delivery: this much income at once
  dailyMin: 200,
  questSec: 480, questAllSec: 1200,  // an errand pays 8 minutes of income; all three, 20 more
  storySec: 90, storyMin: 150,      // reading a chapter of an alley's story pays this much income
  keepPer: 0.03,                    // each keepsake: income +3% for good
  sidePay: 0.6,                     // a neighbour's chapter pays this share of a main chapter
  presentPer: 0.02,                 // each neighbour's present: income +2% for good
  capChance: 0.65,                  // a bundle holds a bottle cap this often
  capPer: 0.01, capSet: 0.02,       // each cap: income +1%; an alley's three together: +2% more
  capOdds: [0.7, 0.25, 0.05],       // plain, silver, gold
};

// Every alley has somebody with a story, told in four chapters. The first three open as the alley
// grows; the fourth is what became of them, and waits for the second time round.
export const CHAPTERS = 4;

const RULES_RARE_ANY = 5;            // how many of the special visitors turn up in any alley
// Special visitors, numbered from 1 in a visitor's `rare`. The last one only comes where it snows.
export const RARES = ['mascot', 'dokkaebi', 'mukbang', 'king', 'alien', 'santa'];

// Everything there is to discover: one secret at each alley's landmark, a few around the gate,
// the special visitors, and three that depend on the day or the hour the game is opened.
export const FINDS = [
  'mark-moon', 'mark-dusk', 'mark-snow', 'mark-blossom', 'mark-rain', 'mark-sea', 'mark-maple', 'mark-fest',
  'cat', 'tickle', 'disco', 'purse',
  ...RARES.map((id) => `rare-${id}`),
  'xmas', 'newyear', 'owl',
];

// The stamp card: coming back on consecutive days pays this many minutes of income, day 1 to day 7.
export const DAILY = [5, 10, 15, 20, 30, 45, 90];

// Rewarded-ad offers and how many times a day each may be taken.
export const AD_LIMITS = { promo: 6, snack: 4, boost: 8, swap: 2, cap: 3 };

// The day's errands: three of these are drawn each day. `stat` is the running count they watch.
export const MISSIONS = {
  served: { stat: 'served', n: 150, name: '손님 150명 대접하기' },
  taps: { stat: 'taps', n: 40, name: '가게 40번 거들기' },
  boosts: { stat: 'boosts', n: 3, name: '호객 3번 하기' },
  gifts: { stat: 'gifts', n: 2, name: '보따리 2개 풀기' },
  vip: { stat: 'vip', n: 3, name: '금빛 손님 3명 맞기' },
  bus: { stat: 'bus', n: 1, name: '관광버스 맞이하기' },
};
export const QUESTS = 3;

// Alley-wide upgrades.
export const UPS = {
  sign: { name: '간판', desc: '골목을 찾는 손님이 늘어요', cost: 150, growth: 2.8, max: 30 },
  mood: { name: '알전구', desc: '골목이 환해져 한 집 더 들르는 손님이 늘어요', cost: 2000, growth: 12, max: 8 },
  vip: { name: '입소문', desc: '8배를 내는 금빛 손님이 자주 와요', cost: 8000, growth: 14, max: 8 },
  night: { name: '야간 알바', desc: '자리를 비워도 더 오래 벌어요', cost: 5000, growth: 15, max: 6 },
};

// The eight alleys of the story, in the order the owner travels them. After the last one the
// tour starts again from the first. Each alley has one trait of its own: a small bonus, never a
// handicap, so a new alley always feels like a step up.
export const ALLEYS = [
  { id: 'moon', name: '달밤 골목', trait: null, by: 0, perk: '처음 자리 잡은 골목' },
  { id: 'dusk', name: '노을 골목', trait: 'traffic', by: 1.15, perk: '퇴근길 손님 · 찾아오는 발길 +15%' },
  { id: 'snow', name: '눈 오는 골목', trait: 'price', by: 1.25, perk: '따끈한 게 당기는 날 · 음식값 +25%' },
  { id: 'blossom', name: '벚꽃 골목', trait: 'hop', by: 0.1, perk: '꽃구경 나들이 · 한 집 더 들를 확률 +10%' },
  { id: 'rain', name: '비 오는 골목', trait: 'seats', by: 2, perk: '비 피하는 손님 · 가게마다 줄 +2자리' },
  { id: 'sea', name: '바닷가 골목', trait: 'bus', by: 0.5, perk: '이름난 관광지 · 관광버스가 2배 자주' },
  { id: 'maple', name: '단풍 골목', trait: 'vip', by: 0.04, perk: '단풍놀이 큰손 · 금빛 손님 +4%' },
  { id: 'fest', name: '축제 골목', trait: 'boost', by: 2, perk: '축제 한마당 · 호객이 2배 오래' },
];

// ---------- small helpers ----------

export const rowOf = (i) => i >> 1;
export const sideOf = (i) => i & 1;

function rnd(g) {
  g.seed = (g.seed + 0x6D2B79F5) >>> 0;
  let t = g.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const expo = (g) => -Math.log(1 - rnd(g));

export function miles(taste) {
  let n = 0;
  while (n < MILES.length && taste >= MILES[n]) n++;
  return n;
}
export const nextMile = (taste) => MILES[miles(taste)] ?? null;
export const tierName = (taste) => TIERS[Math.min(TIERS.length - 1, Math.floor((miles(taste) + 1) / 2))];

// ---------- numbers the player buys ----------

export const alleyAt = (n) => ALLEYS[(n - 1) % ALLEYS.length];        // n counts from 1
export const alleyOf = (g) => alleyAt(g.alley);
export const lapOf = (g) => Math.floor((g.alley - 1) / ALLEYS.length) + 1;
// What slot i sells in the alley the game is in (or in the alley given).
export const shopOf = (g, i, id = alleyOf(g).id) => SHOPS[id][i];
export const stallName = (g, i) => shopOf(g, i).name;
export const storyDone = (g) => g.alley > ALLEYS.length;             // every alley visited once
// The current alley's bonus for `key`, or `none` when its trait is something else.
const trait = (g, key, none) => (alleyOf(g).trait === key ? alleyOf(g).by : none);

export const rumorMult = (g) => 1 + RULES.rumorPer * g.rumor;
export const basePrice = (i, taste) => STALLS[i].price * taste * 2 ** miles(taste);
export const findMult = (g) => 1 + RULES.findPer * g.found.length;
export const promoMult = (g) => (g.promo > 0 ? RULES.promoMult : 1);
// A keepsake is handed over at the end of an alley's third chapter.
export const keepsakes = (g) => ALLEYS.filter((a) => (g.story[a.id] || 0) >= 3).length;
export const keepMult = (g) => 1 + RULES.keepPer * keepsakes(g);
// Two neighbours live in every alley beside its main person; each tells two short chapters and
// then hands over a present.
export const SIDES = 2, SIDE_CH = 2;
export const SIDE_NEED = [[4, 5], [6, 7]];                 // stalls open for neighbour k's chapter n
export const sideId = (alleyId, k) => `${alleyId}-${'ab'[k]}`;
export const presents = (g) => Object.values(g.side).filter((n) => n >= SIDE_CH).length;
export const presentMult = (g) => 1 + RULES.presentPer * presents(g);
// Bottle caps: three to an alley (plain, silver, gold), found in the bundles left in the lane.
export const CAPS = 3;
export const capId = (alleyId, tier) => `${alleyId}:${tier}`;
export const capSets = (g) => ALLEYS.filter((a) => [0, 1, 2].every((t) => g.caps.includes(capId(a.id, t)))).length;
export const capMult = (g) => 1 + RULES.capPer * g.caps.length + RULES.capSet * capSets(g);
export const collectMult = (g) => keepMult(g) * presentMult(g) * capMult(g);
export const price = (g, i) => basePrice(i, g.stalls[i].taste) * rumorMult(g) * trait(g, 'price', 1) * findMult(g) * collectMult(g) * promoMult(g);
export const serveTime = (g, i) => STALLS[i].time / (1 + RULES.speedStep * g.stalls[i].speed);
export const seats = (g, i) => RULES.seatsBase + g.stalls[i].seats + trait(g, 'seats', 0);
export const weight = (g, i) => 1 + RULES.popPerMile * miles(g.stalls[i].taste);

// What each alley upgrade gives at a level.
export const trafficAt = (lv) => 0.4 + 0.03 * lv;                  // visitors per second, per stall of weight 1
export const hopAt = (lv) => 0.05 * lv;
export const vipAt = (lv) => 0.02 + 0.015 * lv;
export const offlineHoursAt = (lv) => 2 + lv;
export const traffic = (g) => trafficAt(g.ups.sign) * trait(g, 'traffic', 1);
export const hopChance = (g) => hopAt(g.ups.mood) + trait(g, 'hop', 0);
export const vipChance = (g) => vipAt(g.ups.vip) + trait(g, 'vip', 0);
export const boostSec = (g) => RULES.boostSec * trait(g, 'boost', 1);
const giftGap = (g) => RULES.giftGapMin + rnd(g) * (RULES.giftGapMax - RULES.giftGapMin);
const busGap = (g) => (RULES.busGapMin + rnd(g) * (RULES.busGapMax - RULES.busGapMin)) * trait(g, 'bus', 1);
export const offlineCap = (g) => offlineHoursAt(g.ups.night) * 3600;

export const tasteCost = (i, taste) => Math.ceil(STALLS[i].price * RULES.tasteCost * RULES.tasteGrowth ** (taste - 1));
export const speedCost = (i, lv) => Math.ceil(STALLS[i].price * RULES.speedCost * RULES.speedGrowth ** lv);
export const seatsCost = (i, lv) => Math.ceil(STALLS[i].price * RULES.seatsCost * RULES.seatsGrowth ** lv);
export const upCost = (key, lv) => Math.ceil(UPS[key].cost * UPS[key].growth ** lv);

export const openStalls = (g) => g.stalls.map((s, i) => (s.open ? i : -1)).filter((i) => i >= 0);

// ---------- a new alley ----------

function blankStall(open) {
  return { open, taste: 1, speed: 0, seats: 0, q: [], prog: 0, need: 0, gap: 1, earned: 0 };
}

export function newGame(seed = (Math.random() * 2 ** 32) >>> 0) {
  const g = {
    v: VERSION, seed: seed >>> 0, time: 0,
    coins: RULES.startCoins, rumor: 0, alley: 1,
    stalls: STALLS.map((_, i) => blankStall(i === 0)),
    ups: { sign: 0, mood: 0, vip: 0, night: 0 },
    boost: 0, boostCd: 0,
    bus: null, busIn: 0, busLeft: 0, busAcc: 0,
    visitors: [], nextId: 1,
    goal: 0, goalBase: 0,
    seenEnd: false,                    // the epilogue has been shown
    gift: null, giftIn: RULES.giftGapMin,          // a bundle waiting to be picked up, and the wait for the next
    promo: 0,                          // seconds of doubled income left
    found: [],                         // ids from FINDS
    story: {},                         // chapters read, by alley id
    side: {},                          // neighbours' chapters read, by sideId
    ledger: 0,                         // pages of the owner's own story read (one per alley)
    caps: [],                          // bottle caps held, by capId
    daily: { day: '', streak: 0 },     // the last day stamped ("2026-12-24"), and how many days in a row
    ad: { day: '', n: {} },            // rewarded offers taken on that day
    quest: { day: '', list: [], all: false },   // the day's errands: [{ id, base, done }], and whether the prize for all was taken
    stats: { served: 0, vip: 0, lost: 0, taps: 0, bus: 0, boosts: 0, earnedRun: 0, earnedTotal: 0, prestiges: 0, play: 0, rare: 0, gifts: 0, ads: 0 },
  };
  g.busIn = RULES.busGapMin;
  for (const s of g.stalls) s.gap = expo(g);
  g.stalls[0].gap = 0.01;            // the first visitor is already at the gate
  return g;
}

// ---------- buying ----------

function pay(g, cost) {
  if (g.coins < cost) return false;
  g.coins -= cost;
  return true;
}

export function openCost(i) { return STALLS[i].unlock; }
export function canOpen(g, i) { return !g.stalls[i].open && (i === 0 || g.stalls[i - 1].open); }

export function buyOpen(g, i) {
  if (!canOpen(g, i) || !pay(g, openCost(i))) return false;
  g.stalls[i].open = true;
  g.stalls[i].gap = expo(g);
  return true;
}
export function buyTaste(g, i) {
  const s = g.stalls[i];
  if (!s.open || !pay(g, tasteCost(i, s.taste))) return false;
  s.taste++;
  return true;
}
export function buySpeed(g, i) {
  const s = g.stalls[i];
  if (!s.open || s.speed >= RULES.speedMax || !pay(g, speedCost(i, s.speed))) return false;
  s.speed++;
  return true;
}
export function buySeats(g, i) {
  const s = g.stalls[i];
  if (!s.open || s.seats >= RULES.seatsMax || !pay(g, seatsCost(i, s.seats))) return false;
  s.seats++;
  return true;
}
export function buyUp(g, key) {
  const lv = g.ups[key];
  if (lv >= UPS[key].max || !pay(g, upCost(key, lv))) return false;
  g.ups[key]++;
  return true;
}

// How many taste levels `coins` can buy from the current level (at most `limit`), and their cost.
export function tasteBulk(g, i, limit) {
  let t = g.stalls[i].taste, cost = 0, n = 0;
  while (n < limit) {
    const c = tasteCost(i, t);
    if (cost + c > g.coins) break;
    cost += c; t++; n++;
  }
  if (n === 0) return { n: 1, cost: tasteCost(i, t), ok: false };
  return { n, cost, ok: true };
}

// ---------- the player's hands ----------

// A tap on a stall hurries the serving along.
export function helpStall(g, i) {
  const s = g.stalls[i];
  if (!s.open || s.q.length === 0) return false;
  s.prog += RULES.helpSec;
  g.stats.taps++;
  return true;
}

// "호객": for a few seconds many more visitors come in.
export function useBoost(g) {
  if (g.boostCd > 0) return false;
  g.boost = boostSec(g);
  g.boostCd = RULES.boostCd;
  g.stats.boosts++;
  return true;
}

// Welcomes the waiting tour bus: a burst of visitors who each pay extra.
export function welcomeBus(g) {
  if (!g.bus) return false;
  g.bus = null;
  g.busLeft = RULES.busSize;
  g.busAcc = 0;
  g.stats.bus++;
  return true;
}

// ---------- the simulation ----------

export function walkTime(from, to) {
  const a = from < 0 ? -1 : rowOf(from);
  const b = to < 0 ? -1 : rowOf(to);
  return 0.9 + 0.5 * Math.abs(a - b);
}

function spawn(g, to, group, out) {
  if (g.visitors.length >= RULES.maxVisitors) return;
  const v = {
    id: g.nextId++, from: -1, to, t: 0, dur: walkTime(-1, to), phase: 0,
    vip: rnd(g) < vipChance(g), group, hops: 0, mood: 0, look: (rnd(g) * 4096) | 0, rare: 0,
  };
  if (rnd(g) < RULES.rareChance) v.rare = alleyOf(g).id === 'snow' && rnd(g) < 0.5 ? RARES.length : 1 + ((rnd(g) * (RULES_RARE_ANY)) | 0);
  g.visitors.push(v);
  if (out) out.push({ k: 'spawn', v });
}

function pickWeighted(g, list) {
  let total = 0;
  for (const i of list) total += weight(g, i);
  let r = rnd(g) * total;
  for (const i of list) {
    r -= weight(g, i);
    if (r <= 0) return i;
  }
  return list[list.length - 1];
}

function sendOff(v, from, to, mood) {
  v.phase = 0; v.from = from; v.to = to; v.t = 0; v.dur = walkTime(from, to); v.mood = mood;
}

function tick(g, dt, out) {
  g.time += dt;
  g.stats.play += dt;
  if (g.boost > 0) g.boost = Math.max(0, g.boost - dt);
  if (g.boostCd > 0) g.boostCd = Math.max(0, g.boostCd - dt);
  if (g.promo > 0) g.promo = Math.max(0, g.promo - dt);

  // A bundle somebody left: it waits a while to be picked up, then the next one is some minutes off.
  if (g.gift) {
    g.gift.left -= dt;
    if (g.gift.left <= 0) { g.gift = null; g.giftIn = giftGap(g); }
  } else {
    g.giftIn -= dt;
    if (g.giftIn <= 0) { g.gift = { left: RULES.giftWait, spot: (rnd(g) * 4) | 0 }; if (out) out.push({ k: 'gift' }); }
  }

  const open = openStalls(g);

  // The tour bus: waits at the gate to be welcomed, then lets its group out one by one.
  if (g.bus) {
    g.bus.left -= dt;
    if (g.bus.left <= 0) { g.bus = null; g.busIn = busGap(g); }
  } else if (g.busLeft > 0) {
    g.busAcc += dt;
    while (g.busAcc >= 0.22 && g.busLeft > 0) {
      g.busAcc -= 0.22; g.busLeft--;
      spawn(g, pickWeighted(g, open), true, out);
    }
    if (g.busLeft === 0) g.busIn = busGap(g);
  } else if (open.length >= 2) {
    g.busIn -= dt;
    if (g.busIn <= 0) { g.bus = { left: RULES.busWait }; if (out) out.push({ k: 'bus' }); }
  }

  // New visitors, each headed for one stall.
  const flow = traffic(g) * (g.boost > 0 ? RULES.boostMult : 1) * dt;
  for (const i of open) {
    const s = g.stalls[i];
    s.gap -= flow * weight(g, i);
    while (s.gap <= 0) { spawn(g, i, false, out); s.gap += expo(g); }
  }

  // Walking.
  for (let n = g.visitors.length - 1; n >= 0; n--) {
    const v = g.visitors[n];
    if (v.phase !== 0) continue;
    v.t += dt;
    if (v.t < v.dur) continue;
    if (v.to < 0) { g.visitors.splice(n, 1); continue; }
    const i = v.to, s = g.stalls[i];
    if (s.q.length >= seats(g, i)) {
      g.stats.lost++;
      if (out) out.push({ k: 'lost', stall: i, v });
      sendOff(v, i, -1, 2);
    } else {
      if (s.q.length === 0) { s.prog = 0; s.need = serveTime(g, i) * (0.85 + 0.3 * rnd(g)); }
      s.q.push(v);
      v.phase = 1;
    }
  }

  // Serving.
  for (const i of open) {
    const s = g.stalls[i];
    if (s.q.length === 0) continue;
    s.prog += dt;
    while (s.q.length > 0 && s.prog >= s.need) {
      s.prog -= s.need;
      const v = s.q.shift();
      const amount = price(g, i) * (v.rare ? RULES.rarePay : v.vip ? RULES.vipPay : 1) * (v.group ? RULES.groupPay : 1);
      g.coins += amount; g.stats.earnedRun += amount; g.stats.earnedTotal += amount; s.earned += amount;
      g.stats.served++;
      if (v.vip) g.stats.vip++;
      if (out) out.push({ k: 'pay', stall: i, amount, v });
      if (v.rare) {
        g.stats.rare++;
        const id = `rare-${RARES[v.rare - 1]}`, reward = find(g, id);
        if (out) out.push({ k: 'rare', stall: i, v, id, reward });
      }
      const others = open.filter((j) => j !== i);
      if (v.hops < RULES.hopsMax && others.length > 0 && rnd(g) < hopChance(g)) {
        v.hops++;
        sendOff(v, i, pickWeighted(g, others), 1);
      } else {
        sendOff(v, i, -1, 1);
      }
      s.need = serveTime(g, i) * (0.85 + 0.3 * rnd(g));
    }
    if (s.q.length === 0) s.prog = 0;
  }
}

// Advances the alley by `dt` seconds. Events for the screen and sound are pushed into `out`.
export function step(g, dt, out = null) {
  let left = Math.min(dt, 5);
  while (left > 1e-9) {
    const d = Math.min(left, 0.05);
    tick(g, d, out);
    left -= d;
  }
}

// ---------- the same alley, as a formula ----------

// Share of arrivals turned away when a stall with `places` places is offered `rho` times what it
// can serve. This is the textbook queue formula; servings here take a steady time rather than a
// random one, which loses fewer visitors, and counting 1.6 places for each matches the simulation.
function blocked(rho, places) {
  const k = places * 1.6;
  if (rho <= 0) return 0;
  if (Math.abs(rho - 1) < 1e-6) return 1 / (k + 1);
  if (rho > 40) return 1 - 1 / rho;
  return ((1 - rho) * rho ** k) / (1 - rho ** (k + 1));
}

// What a visitor pays on average, in prices: most pay one, the golden and the special pay more.
const payMean = (g) => RULES.rareChance * RULES.rarePay + (1 - RULES.rareChance) * (1 + vipChance(g) * (RULES.vipPay - 1));

// Expected servings per second for each open stall. No boost, no bus.
export function stallFlow(g) {
  const open = openStalls(g);
  const q = hopChance(g);
  const hopShare = open.length > 1 ? (q * (1 + q)) / (1 + q + q * q) : 0;
  const w = open.map((i) => weight(g, i));
  const wSum = w.reduce((a, b) => a + b, 0);
  const own = w.map((x) => traffic(g) * x);
  let thr = own.map(() => 0);
  const offered = own.slice();
  for (let it = 0; it < 6; it++) {
    thr = own.map((base, n) => {
      let extra = 0;
      for (let m = 0; m < open.length; m++) if (m !== n) extra += hopShare * thr[m] * (w[n] / (wSum - w[m]));
      const a = base + extra;
      const i = open[n];
      offered[n] = a;
      return a * (1 - blocked(a * serveTime(g, i), seats(g, i)));
    });
  }
  // offered: visitors arriving per second · perSec: of those, how many get served.
  return open.map((i, n) => ({ stall: i, offered: offered[n], perSec: thr[n], coins: thr[n] * price(g, i) * payMean(g) }));
}

export const estimateRate = (g) => stallFlow(g).reduce((a, f) => a + f.coins, 0);
// The same without the flyers' doubling: what lump rewards and time away are counted in.
export const baseRate = (g) => estimateRate(g) / promoMult(g);

export function offlineEarnings(g, seconds) {
  const sec = Math.max(0, Math.min(seconds, offlineCap(g)));
  return { seconds: sec, coins: Math.floor(baseRate(g) * sec * RULES.offlineRate) };
}
export function addCoins(g, amount) {
  g.coins += amount; g.stats.earnedRun += amount; g.stats.earnedTotal += amount;
}
// Time that went by with the game closed: the flyers kept running out.
export function away(g, seconds) { g.promo = Math.max(0, g.promo - Math.max(0, seconds)); }

// ---------- discoveries ----------

// Notes a discovery. The first time it pays a purse and returns it; after that it returns 0.
export function find(g, id) {
  if (!FINDS.includes(id) || g.found.includes(id)) return 0;
  g.found.push(id);
  const reward = Math.ceil(Math.max(RULES.findMin, baseRate(g) * RULES.findSec));
  addCoins(g, reward);
  return reward;
}

// ---------- the alley's story ----------

export const storyAt = (g, id = alleyOf(g).id) => g.story[id] || 0;
// The chapter that can be read now (1 to CHAPTERS), or 0 when the next one is not open yet.
export function storyReady(g) {
  const n = storyAt(g) + 1, open = openStalls(g).length;
  if (n > CHAPTERS) return 0;
  const ok = n === 1 ? open >= 2 : n === 2 ? open >= 3 : n === 3 ? canMove(g) : lapOf(g) >= 2 && open >= 2;
  return ok ? n : 0;
}
// Marks the open chapter as read and pays for it. Returns null when there is nothing to read.
export function readStory(g) {
  const n = storyReady(g);
  if (!n) return null;
  const id = alleyOf(g).id;
  const reward = Math.ceil(Math.max(RULES.storyMin, baseRate(g) * RULES.storySec));
  g.story[id] = n;
  addCoins(g, reward);
  return { id, n, reward, keepsake: n === 3 };
}

// ---------- the neighbours ----------

export const sideAt = (g, k, id = alleyOf(g).id) => g.side[sideId(id, k)] || 0;
export function sideReady(g, k) {
  const n = sideAt(g, k) + 1;
  return n <= SIDE_CH && openStalls(g).length >= SIDE_NEED[k][n - 1] ? n : 0;
}
// The owner's ledger: page n belongs to the nth alley. It can be read once that alley has been
// reached and, while still in it for the first time, once `ledgerNeed` of its stalls are open.
export const LEDGER_NEED = 4;
export function ledgerReady(g) {
  const n = g.ledger + 1;
  if (n > ALLEYS.length || n > g.alley) return 0;
  if (n === g.alley && g.stalls.filter((s) => s.open).length < LEDGER_NEED) return 0;
  return n;
}
export function readLedger(g) {
  const n = ledgerReady(g);
  if (!n) return null;
  const reward = Math.ceil(Math.max(RULES.storyMin, baseRate(g) * RULES.storySec));
  g.ledger = n;
  addCoins(g, reward);
  return { n, reward };
}

export function readSide(g, k) {
  const n = sideReady(g, k);
  if (!n) return null;
  const id = sideId(alleyOf(g).id, k);
  const reward = Math.ceil(Math.max(RULES.storyMin, baseRate(g) * RULES.storySec) * RULES.sidePay);
  g.side[id] = n;
  addCoins(g, reward);
  return { id, n, reward, present: n === SIDE_CH };
}

// ---------- bottle caps ----------

// Called when a bundle is opened. Only caps of this alley not yet held can turn up, the rarer the
// later; returns the cap's id and tier, or null when the bundle held none.
export const capsLeft = (g) => [0, 1, 2].filter((t) => !g.caps.includes(capId(alleyOf(g).id, t))).length;
export function rollCap(g, sure = false) {
  const here = alleyOf(g).id, left = [0, 1, 2].filter((t) => !g.caps.includes(capId(here, t)));
  if (!left.length || (!sure && rnd(g) >= RULES.capChance)) return null;
  const total = left.reduce((sum, t) => sum + RULES.capOdds[t], 0);
  let r = rnd(g) * total, tier = left[left.length - 1];
  for (const t of left) { r -= RULES.capOdds[t]; if (r < 0) { tier = t; break; } }
  const id = capId(here, tier);
  g.caps.push(id);
  return { id, tier, set: left.length === 1 };
}

// ---------- the bundle left in the alley ----------

export const giftValue = (g) => Math.ceil(Math.max(RULES.giftMin, baseRate(g) * RULES.giftSec));
// Picks the bundle up and returns what is in it; handing the coins over is left to the caller,
// who may multiply them first.
export function pickGift(g) {
  if (!g.gift) return 0;
  g.gift = null; g.giftIn = giftGap(g);
  g.stats.gifts++;
  return giftValue(g);
}

// ---------- the stamp card ----------
// Days are passed in as text ("2026-12-24") so that the rules never look at the clock themselves.

export const dailyDone = (g, today) => g.daily.day === today;
// How many of the card's seven stamps are inked.
export function dailyStamps(g, today, yesterday) {
  if (dailyDone(g, today)) return ((g.daily.streak - 1) % DAILY.length) + 1;
  return g.daily.day === yesterday ? g.daily.streak % DAILY.length : 0;
}
export const dailyValue = (g, n) => Math.ceil(Math.max(RULES.dailyMin, baseRate(g) * DAILY[n] * 60));
export function claimDaily(g, today, yesterday) {
  if (!today || dailyDone(g, today)) return 0;
  const n = dailyStamps(g, today, yesterday);
  const reward = dailyValue(g, n);
  g.daily = { day: today, streak: (g.daily.day === yesterday ? g.daily.streak : 0) + 1 };
  addCoins(g, reward);
  return reward;
}

// ---------- what a watched ad pays ----------

export function adLeft(g, key, day) {
  const used = g.ad.day === day ? g.ad.n[key] || 0 : 0;
  return Math.max(0, (AD_LIMITS[key] || 0) - used);
}
// ---------- the day's errands ----------

function dayHash(day) { let h = 2166136261; for (const ch of String(day)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; }
// Makes sure the list is the one for `day`: the same three for everybody on the same day, counted from now.
export function quests(g, day) {
  if (!day || g.quest.day === day) return g.quest.list;
  const ids = Object.keys(MISSIONS);
  let h = dayHash(day);
  for (let i = ids.length - 1; i > 0; i--) { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; const j = h % (i + 1); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  g.quest = { day, list: ids.slice(0, QUESTS).map((id) => ({ id, base: g.stats[MISSIONS[id].stat], done: false })), all: false };
  return g.quest.list;
}
export const questCount = (g, q) => Math.max(0, Math.min(MISSIONS[q.id].n, g.stats[MISSIONS[q.id].stat] - q.base));
export const questReady = (g, q) => !q.done && questCount(g, q) >= MISSIONS[q.id].n;
export const questValue = (g) => Math.ceil(Math.max(RULES.dailyMin, baseRate(g) * RULES.questSec));
export const questAllValue = (g) => Math.ceil(Math.max(RULES.dailyMin, baseRate(g) * RULES.questAllSec));
export function claimQuest(g, i) {
  const q = g.quest.list[i];
  if (!q || !questReady(g, q)) return 0;
  const reward = questValue(g);
  q.done = true;
  addCoins(g, reward);
  return reward;
}
export const questAllReady = (g) => !g.quest.all && g.quest.list.length === QUESTS && g.quest.list.every((q) => q.done);
export function claimQuestAll(g) {
  if (!questAllReady(g)) return 0;
  const reward = questAllValue(g);
  g.quest.all = true;
  addCoins(g, reward);
  return reward;
}
// Trades an errand not yet finished for one that is not on the list. Returns the new one, or null.
export function swapQuest(g, i) {
  const q = g.quest.list[i];
  if (!q || q.done) return null;
  const free = Object.keys(MISSIONS).filter((id) => !g.quest.list.some((x) => x.id === id));
  if (!free.length) return null;
  const id = free[Math.floor(rnd(g) * free.length)];
  g.quest.list[i] = { id, base: g.stats[MISSIONS[id].stat], done: false };
  return g.quest.list[i];
}

export function countAd(g, key, day) {
  if (g.ad.day !== day) g.ad = { day, n: {} };
  g.ad.n[key] = (g.ad.n[key] || 0) + 1;
  g.stats.ads++;
}
export function addPromo(g) { g.promo = Math.min(RULES.promoMax, g.promo + RULES.promoSec); }
export const snackValue = (g) => Math.ceil(Math.max(RULES.dailyMin, baseRate(g) * RULES.snackSec));
export function rechargeBoost(g) {
  if (g.boostCd <= 0) return false;
  g.boostCd = 0;
  return true;
}

// ---------- moving to a new alley ----------

// Rumour is earned on what the alley made before the rumour bonus, so the bonus cannot feed itself.
export const rumorGain = (g) => Math.floor((g.stats.earnedRun / rumorMult(g) / RULES.rumorBase) ** RULES.rumorPow);
export const canMove = (g) => rumorGain(g) >= RULES.rumorNeed;

export function moveAlley(g) {
  if (!canMove(g)) return false;
  const gain = rumorGain(g);
  const fresh = newGame(g.seed);
  fresh.rumor = g.rumor + gain;
  fresh.alley = g.alley + 1;
  fresh.goal = g.goal;
  fresh.seenEnd = g.seenEnd;
  fresh.busIn = RULES.busGapMin * (alleyAt(fresh.alley).trait === 'bus' ? alleyAt(fresh.alley).by : 1);
  fresh.ups.night = g.ups.night;     // the night staff come along
  fresh.story = g.story; fresh.side = g.side; fresh.caps = g.caps; fresh.ledger = g.ledger;
  fresh.quest = g.quest;
  fresh.found = g.found; fresh.daily = g.daily; fresh.ad = g.ad; fresh.promo = g.promo; fresh.giftIn = g.giftIn;
  fresh.stats = { ...g.stats, earnedRun: 0, prestiges: g.stats.prestiges + 1 };
  fresh.goalBase = fresh.stats.served;
  for (const key of Object.keys(g)) delete g[key];
  Object.assign(g, fresh);
  return true;
}

// ---------- goals: one at a time, they walk the player through the game ----------

export const GOALS = [
  { kind: 'taste', stall: 0, n: 5, min: 40 },
  { kind: 'open', stall: 1, min: 100 },
  { kind: 'taps', n: 10, min: 150 },
  { kind: 'taste', stall: 0, n: 10, min: 300 },
  { kind: 'up', key: 'sign', n: 2, min: 500 },
  { kind: 'served', n: 150, min: 800 },
  { kind: 'open', stall: 2, min: 2000 },
  { kind: 'speed', stall: 0, n: 3, min: 3000 },
  { kind: 'bus', n: 1, min: 5000 },
  { kind: 'taste', stall: 1, n: 25, min: 8000 },
  { kind: 'up', key: 'mood', n: 2, min: 12000 },
  { kind: 'boosts', n: 3, min: 20000 },
  { kind: 'open', stall: 3, min: 40000 },
  { kind: 'seats', stall: 2, n: 2, min: 60000 },
  { kind: 'vip', n: 30, min: 1e5 },
  { kind: 'taste', stall: 2, n: 50, min: 3e5 },
  { kind: 'up', key: 'sign', n: 8, min: 6e5 },
  { kind: 'open', stall: 4, min: 1e6 },
  { kind: 'move', n: 1, min: 2e6 },
  { kind: 'taste', stall: 3, n: 50, min: 5e6 },
  { kind: 'served', n: 5000, min: 1e7 },
  { kind: 'open', stall: 5, min: 3e7 },
  { kind: 'up', key: 'vip', n: 5, min: 1e8 },
  { kind: 'taste', stall: 4, n: 75, min: 5e8 },
  { kind: 'open', stall: 6, min: 1e9 },
  { kind: 'move', n: 3, min: 5e9 },
  { kind: 'taste', stall: 6, n: 100, min: 5e10 },
  { kind: 'open', stall: 7, min: 1e11 },
  { kind: 'taste', stall: 7, n: 100, min: 1e13 },
  { kind: 'move', n: 8, min: 1e15 },        // the whole tour: this one ends with the epilogue
];

// After the list runs out: "serve 3,000 more", forever.
export function currentGoal(g) {
  return GOALS[g.goal] ?? { kind: 'more', n: 3000, min: 0 };
}

export function goalText(goal, g = null) {
  const s = goal.stall != null ? (g ? stallName(g, goal.stall) : STALLS[goal.stall].name) : '';
  switch (goal.kind) {
    case 'taste': return `${s} 맛 ${goal.n}단계`;
    case 'speed': return `${s} 손놀림 ${goal.n}단계`;
    case 'seats': return `${s} 줄 서는 자리 ${goal.n}번 늘리기`;
    case 'open': return `${s} 가게 열기`;
    case 'up': return `${UPS[goal.key].name} ${goal.n}단계`;
    case 'served': return `손님 ${goal.n.toLocaleString('ko-KR')}명 대접하기`;
    case 'vip': return `금빛 손님 ${goal.n}명 대접하기`;
    case 'taps': return `가게를 눌러 ${goal.n}번 거들기`;
    case 'bus': return `관광버스 ${goal.n}번 맞이하기`;
    case 'boosts': return `호객 ${goal.n}번 하기`;
    case 'move': return goal.n >= ALLEYS.length ? '여덟 골목 모두 돌아보기' : `새 골목으로 ${goal.n}번 옮기기`;
    default: return `손님 ${goal.n.toLocaleString('ko-KR')}명 더 대접하기`;
  }
}

export function goalProgress(g, goal = currentGoal(g)) {
  let cur = 0;
  switch (goal.kind) {
    case 'taste': cur = g.stalls[goal.stall].open ? g.stalls[goal.stall].taste : 0; break;
    case 'speed': cur = g.stalls[goal.stall].speed; break;
    case 'seats': cur = g.stalls[goal.stall].seats; break;
    case 'open': cur = g.stalls[goal.stall].open ? 1 : 0; break;
    case 'up': cur = g.ups[goal.key]; break;
    case 'served': cur = g.stats.served; break;
    case 'vip': cur = g.stats.vip; break;
    case 'taps': cur = g.stats.taps; break;
    case 'bus': cur = g.stats.bus; break;
    case 'boosts': cur = g.stats.boosts; break;
    case 'move': cur = g.stats.prestiges; break;
    default: cur = g.stats.served - g.goalBase;
  }
  const need = goal.kind === 'open' ? 1 : goal.n;
  return { cur: Math.min(cur, need), need, done: cur >= need };
}

// A goal pays at least its `min`, or one minute of the alley's income if that is more.
export const goalReward = (g, goal = currentGoal(g)) => Math.ceil(Math.max(goal.min, estimateRate(g) * 60));

export function claimGoal(g) {
  const goal = currentGoal(g);
  if (!goalProgress(g, goal).done) return 0;
  const reward = goalReward(g, goal);
  addCoins(g, reward);
  g.goal++;
  g.goalBase = g.stats.served;
  return reward;
}

// ---------- saving ----------

export function serialize(g) {
  return {
    ...g,
    visitors: [],
    stalls: g.stalls.map((s) => ({ ...s, q: [], prog: 0 })),
    stats: { ...g.stats },
    ups: { ...g.ups },
    bus: null, busLeft: 0, gift: null,
    story: { ...g.story }, side: { ...g.side }, caps: [...g.caps], ledger: g.ledger,
    found: [...g.found], daily: { ...g.daily }, ad: { day: g.ad.day, n: { ...g.ad.n } },
    quest: { day: g.quest.day, all: g.quest.all, list: g.quest.list.map((q) => ({ ...q })) },
  };
}

export function deserialize(data) {
  if (!data || data.v !== VERSION || !Array.isArray(data.stalls)) return null;
  const g = newGame(data.seed);
  const num = (x, d) => (Number.isFinite(x) ? x : d);
  g.time = num(data.time, 0);
  g.coins = Math.max(0, num(data.coins, 0));
  g.rumor = Math.max(0, Math.floor(num(data.rumor, 0)));
  g.alley = Math.max(1, Math.floor(num(data.alley, 1)));
  g.goal = Math.max(0, Math.floor(num(data.goal, 0)));
  g.goalBase = num(data.goalBase, 0);
  g.seenEnd = !!data.seenEnd;
  g.boostCd = Math.max(0, num(data.boostCd, 0));
  g.busIn = Math.max(0, num(data.busIn, RULES.busGapMin));
  g.nextId = Math.max(1, Math.floor(num(data.nextId, 1)));
  STALLS.forEach((_, i) => {
    const from = data.stalls[i] || {}, s = g.stalls[i];
    s.open = i === 0 || !!from.open;
    s.taste = Math.max(1, Math.floor(num(from.taste, 1)));
    s.speed = Math.min(RULES.speedMax, Math.max(0, Math.floor(num(from.speed, 0))));
    s.seats = Math.min(RULES.seatsMax, Math.max(0, Math.floor(num(from.seats, 0))));
    s.earned = Math.max(0, num(from.earned, 0));
  });
  for (const key of Object.keys(UPS)) g.ups[key] = Math.min(UPS[key].max, Math.max(0, Math.floor(num(data.ups?.[key], 0))));
  for (const key of Object.keys(g.stats)) g.stats[key] = Math.max(0, num(data.stats?.[key], 0));
  const text = (x) => (typeof x === 'string' ? x.slice(0, 10) : '');
  g.promo = Math.min(RULES.promoMax, Math.max(0, num(data.promo, 0)));
  g.giftIn = Math.max(0, num(data.giftIn, RULES.giftGapMin));
  g.found = Array.isArray(data.found) ? FINDS.filter((id) => data.found.includes(id)) : [];
  for (const a of ALLEYS) { const n = Math.floor(num(data.story?.[a.id], 0)); if (n > 0) g.story[a.id] = Math.min(CHAPTERS, n); }
  for (const a of ALLEYS) for (let k = 0; k < SIDES; k++) { const n = Math.floor(num(data.side?.[sideId(a.id, k)], 0)); if (n > 0) g.side[sideId(a.id, k)] = Math.min(SIDE_CH, n); }
  for (const a of ALLEYS) for (let t = 0; t < CAPS; t++) if (Array.isArray(data.caps) && data.caps.includes(capId(a.id, t))) g.caps.push(capId(a.id, t));
  g.ledger = Math.min(ALLEYS.length, Math.max(0, Math.floor(num(data.ledger, 0))));
  g.daily = { day: text(data.daily?.day), streak: Math.max(0, Math.floor(num(data.daily?.streak, 0))) };
  g.ad = { day: text(data.ad?.day), n: {} };
  const ql = Array.isArray(data.quest?.list) ? data.quest.list.filter((q) => q && MISSIONS[q.id]).slice(0, QUESTS) : [];
  if (ql.length === QUESTS && new Set(ql.map((q) => q.id)).size === QUESTS) {
    g.quest = { day: text(data.quest.day), all: !!data.quest.all, list: ql.map((q) => ({ id: q.id, base: Math.max(0, num(q.base, 0)), done: !!q.done })) };
  }
  for (const key of Object.keys(AD_LIMITS)) g.ad.n[key] = Math.max(0, Math.floor(num(data.ad?.n?.[key], 0)));
  return g;
}

// ---------- showing big numbers the Korean way ----------

const UNITS = ['', '만', '억', '조', '경', '해', '자', '양', '구', '간', '정'];

export function fmt(n) {
  if (!Number.isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 10000) return Math.floor(n).toLocaleString('ko-KR');
  let u = Math.min(UNITS.length - 1, Math.floor(Math.log10(n) / 4));
  let x = n / 10000 ** u;
  if (x >= 10000 && u < UNITS.length - 1) { u++; x = n / 10000 ** u; }   // log10 can land a hair low
  if (x < 1) { u--; x = n / 10000 ** u; }
  const digits = x < 10 ? 2 : x < 100 ? 1 : 0;
  const cut = Math.floor(x * 10 ** digits) / 10 ** digits;
  return cut.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits }) + UNITS[u];
}

export function fmtTime(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (h > 0) return m > 0 ? `${h}시간 ${m}분` : `${h}시간`;
  if (m > 0) return s > 0 && m < 10 ? `${m}분 ${s}초` : `${m}분`;
  return `${s}초`;
}
