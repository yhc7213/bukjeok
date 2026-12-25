// Rules tests. Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';

// Runs the walking-visitor simulation for `sec` seconds and returns coins earned per second.
function measure(g, sec) {
  const before = g.stats.earnedRun;
  g.busIn = 1e9;                       // no tour buses: the formula does not count them
  for (let t = 0; t < sec; t += 0.1) C.step(g, 0.1);
  return (g.stats.earnedRun - before) / sec;
}
const fresh = (seed = 3) => { const g = C.newGame(seed); g.coins = 1e30; return g; };
// The same, with every special visitor already met: a first meeting pays a lump and raises prices,
// which would throw off the tests that compare the simulation with the formula.
const rich = (seed = 3) => { const g = fresh(seed); g.found = C.RARES.map((id) => `rare-${id}`); return g; };

test('a new alley has one stall open and pocket money for one upgrade', () => {
  const g = C.newGame(1);
  assert.equal(g.coins, C.RULES.startCoins);
  assert.ok(g.coins >= C.tasteCost(0, 1));
  assert.deepEqual(C.openStalls(g), [0]);
  assert.equal(C.price(g, 0), C.STALLS[0].price);
});

test('milestones double the price and add popularity', () => {
  assert.equal(C.miles(9), 0);
  assert.equal(C.miles(10), 1);
  assert.equal(C.miles(25), 2);
  assert.equal(C.basePrice(0, 9), 4 * 9);
  assert.equal(C.basePrice(0, 10), 4 * 10 * 2);
  assert.equal(C.nextMile(10), 25);
  const g = rich();
  const before = C.weight(g, 0);
  g.stalls[0].taste = 10;
  assert.ok(C.weight(g, 0) > before);
});

test('buying takes the money, and refuses without it', () => {
  const g = C.newGame(1);
  g.coins = 0;
  assert.equal(C.buyTaste(g, 0), false);
  g.coins = C.tasteCost(0, 1);
  assert.equal(C.buyTaste(g, 0), true);
  assert.equal(g.coins, 0);
  assert.equal(g.stalls[0].taste, 2);
  assert.ok(C.tasteCost(0, 2) > C.tasteCost(0, 1));
});

test('stalls open in order and upgrades stop at their cap', () => {
  const g = rich();
  assert.equal(C.buyOpen(g, 2), false);
  assert.equal(C.buyOpen(g, 1), true);
  assert.equal(C.buyOpen(g, 1), false);
  assert.equal(C.buyTaste(g, 3), false);
  for (let n = 0; n < 40; n++) { C.buySpeed(g, 0); C.buySeats(g, 0); C.buyUp(g, 'mood'); }
  assert.equal(g.stalls[0].speed, C.RULES.speedMax);
  assert.equal(g.stalls[0].seats, C.RULES.seatsMax);
  assert.equal(g.ups.mood, C.UPS.mood.max);
});

test('bulk taste buying spends no more than the purse', () => {
  const g = C.newGame(1);
  g.coins = 500;
  const bulk = C.tasteBulk(g, 0, 100);
  assert.ok(bulk.ok && bulk.n > 1 && bulk.cost <= 500);
  assert.ok(bulk.cost + C.tasteCost(0, 1 + bulk.n) > 500);
  g.coins = 0;
  assert.equal(C.tasteBulk(g, 0, 10).ok, false);
});

test('the same seed plays the same alley', () => {
  const a = C.newGame(42), b = C.newGame(42);
  for (let n = 0; n < 600; n++) { C.step(a, 0.1); C.step(b, 0.1); }
  assert.equal(a.coins, b.coins);
  assert.equal(a.stats.served, b.stats.served);
  assert.ok(a.stats.served > 5);
});

test('the income formula matches the walking simulation: first stall', () => {
  const g = C.newGame(5);
  const real = measure(g, 3000), est = C.estimateRate(g);
  assert.ok(Math.abs(real - est) / est < 0.12, `sim ${real.toFixed(3)} vs formula ${est.toFixed(3)}`);
});

test('the income formula matches the walking simulation: a busy alley', () => {
  const g = rich(9);
  for (let i = 1; i < 6; i++) C.buyOpen(g, i);
  g.stalls.forEach((s, i) => { if (s.open) { s.taste = 12 + i * 7; s.speed = 3 + i; s.seats = i % 4; } });
  g.ups.sign = 9; g.ups.mood = 6; g.ups.vip = 5;
  const real = measure(g, 4000), est = C.estimateRate(g);
  assert.ok(Math.abs(real - est) / est < 0.15, `sim ${real.toExponential(3)} vs formula ${est.toExponential(3)}`);
});

test('the income formula matches the walking simulation: an overrun stall', () => {
  const g = rich(11);
  g.ups.sign = 30; g.stalls[0].taste = 100;          // far more visitors than one slow stall can serve
  const real = measure(g, 3000), est = C.estimateRate(g);
  assert.ok(g.stats.lost > 100);
  assert.ok(Math.abs(real - est) / est < 0.15, `sim ${real.toFixed(1)} vs formula ${est.toFixed(1)}`);
});

test('a longer line and faster hands lose fewer visitors', () => {
  const lost = (setup) => {
    const g = rich(21);
    g.ups.sign = 20;
    setup(g);
    measure(g, 1500);
    return g.stats.lost / (g.stats.lost + g.stats.served);
  };
  const plain = lost(() => {});
  const longer = lost((g) => { g.stalls[0].seats = 5; });
  const faster = lost((g) => { g.stalls[0].speed = 12; });
  assert.ok(plain > 0.1);
  assert.ok(longer < plain);
  assert.ok(faster < plain / 2);
});

test('tapping a stall hurries the serving', () => {
  const g = C.newGame(1);
  assert.equal(C.helpStall(g, 0), false);            // nobody there yet
  while (g.stalls[0].q.length === 0) C.step(g, 0.05);
  const before = g.stalls[0].prog;
  assert.equal(C.helpStall(g, 0), true);
  assert.ok(Math.abs(g.stalls[0].prog - before - C.RULES.helpSec) < 1e-9);
  assert.equal(g.stats.taps, 1);
});

test('calling out brings more visitors, then needs a rest', () => {
  const count = (boost) => {
    const g = C.newGame(8);
    g.ups.sign = 30;
    if (boost) assert.equal(C.useBoost(g), true);
    const out = [];
    for (let t = 0; t < C.RULES.boostSec; t += 0.1) C.step(g, 0.1, out);
    return { g, n: out.filter((e) => e.k === 'spawn').length };
  };
  const calm = count(false), loud = count(true);
  assert.ok(loud.n > calm.n * 1.5);
  assert.equal(C.useBoost(loud.g), false);
  for (let t = 0; t < C.RULES.boostCd; t += 0.5) C.step(loud.g, 0.5);
  assert.equal(C.useBoost(loud.g), true);
});

test('the tour bus waits to be welcomed and its group pays extra', () => {
  const g = rich(4);
  C.step(g, 1);
  assert.equal(g.bus, null);                          // one stall: no buses yet
  C.buyOpen(g, 1);
  g.busIn = 0.5;
  C.step(g, 1);
  assert.ok(g.bus);
  assert.equal(C.welcomeBus(g), true);
  assert.equal(C.welcomeBus(g), false);
  const out = [];
  for (let t = 0; t < 20; t += 0.1) C.step(g, 0.1, out);
  const group = out.filter((e) => e.k === 'spawn' && e.v.group);
  assert.equal(group.length, C.RULES.busSize);
  const paid = out.find((e) => e.k === 'pay' && e.v.group && !e.v.vip);
  assert.equal(paid.amount, C.price(g, paid.stall) * C.RULES.groupPay);
});

test('an unwelcomed bus drives off', () => {
  const g = rich(4);
  C.buyOpen(g, 1);
  g.busIn = 0.1;
  C.step(g, 0.5);
  assert.ok(g.bus);
  for (let t = 0; t < C.RULES.busWait + 1; t += 0.5) C.step(g, 0.5);
  assert.equal(g.bus, null);
  assert.ok(g.busIn > 0);
});

test('time away pays half, up to the cap', () => {
  const g = rich();
  g.stalls[0].taste = 30;
  const rate = C.estimateRate(g);
  assert.equal(C.offlineEarnings(g, 600).coins, Math.floor(rate * 600 * C.RULES.offlineRate));
  assert.equal(C.offlineEarnings(g, 99 * 3600).seconds, 2 * 3600);
  g.ups.night = 3;
  assert.equal(C.offlineEarnings(g, 99 * 3600).seconds, 5 * 3600);
  assert.equal(C.offlineEarnings(g, -50).coins, 0);
});

test('moving to a new alley keeps the rumour and starts the stalls over', () => {
  const g = fresh();
  assert.equal(C.moveAlley(g), false);
  C.buyOpen(g, 1); g.stalls[0].taste = 40; g.ups.night = 2; g.ups.sign = 5; g.goal = 7;
  g.stats.earnedRun = 1e9;
  const gain = C.rumorGain(g);
  assert.equal(gain, 10);                              // (1e9 / 1e5) ^ 0.25
  assert.equal(C.moveAlley(g), true);
  assert.equal(g.rumor, 10);
  assert.equal(g.alley, 2);
  assert.equal(g.coins, C.RULES.startCoins);
  assert.deepEqual(C.openStalls(g), [0]);
  assert.equal(g.stalls[0].taste, 1);
  assert.equal(g.ups.sign, 0);
  assert.equal(g.ups.night, 2);
  assert.equal(g.goal, 7);
  assert.equal(g.stats.prestiges, 1);
  assert.equal(C.price(g, 0), 4 * 1.3);
});

test('the rumour bonus does not feed its own reward', () => {
  const a = C.newGame(1), b = C.newGame(1);
  b.rumor = 100;
  a.stats.earnedRun = 1e10;
  b.stats.earnedRun = 1e10 * C.rumorMult(b);           // the same work, paid more
  assert.equal(C.rumorGain(a), C.rumorGain(b));
});

test('goals come one at a time and pay at least their floor', () => {
  const g = C.newGame(1);
  assert.equal(C.claimGoal(g), 0);
  g.stalls[0].taste = 5;
  assert.ok(C.goalProgress(g).done);
  const before = g.coins;
  const reward = C.claimGoal(g);
  assert.ok(reward >= C.GOALS[0].min);
  assert.equal(g.coins, before + reward);
  assert.equal(g.goal, 1);
  assert.equal(C.goalProgress(g).done, false);
  for (const goal of C.GOALS) assert.ok(C.goalText(goal).length > 3);
  g.goal = C.GOALS.length;
  g.goalBase = g.stats.served = 500;
  assert.equal(C.goalProgress(g).cur, 0);
  g.stats.served = 3600;
  assert.ok(C.goalProgress(g).done);
});

test('a save comes back the same, and junk is refused', () => {
  const g = rich(77);
  C.buyOpen(g, 1); C.buyUp(g, 'sign'); g.stalls[1].taste = 33; g.rumor = 4; g.coins = 12345.5;
  for (let n = 0; n < 100; n++) C.step(g, 0.1);
  const back = C.deserialize(JSON.parse(JSON.stringify(C.serialize(g))));
  assert.equal(back.coins, g.coins);
  assert.equal(back.stalls[1].taste, 33);
  assert.equal(back.ups.sign, 1);
  assert.equal(back.rumor, 4);
  assert.equal(back.visitors.length, 0);
  assert.equal(back.stats.served, g.stats.served);
  assert.equal(C.estimateRate(back), C.estimateRate(g));
  assert.equal(C.deserialize(null), null);
  assert.equal(C.deserialize({ v: 999 }), null);
  const odd = C.deserialize({ v: C.VERSION, stalls: [{ taste: -5, speed: 999 }], coins: 'x' });
  assert.equal(odd.coins, 0);
  assert.equal(odd.stalls[0].taste, 1);
  assert.equal(odd.stalls[0].speed, C.RULES.speedMax);
  C.step(odd, 1);                                       // and it still runs
});

test('the crowd never grows past its limit', () => {
  const g = rich(2);
  for (let i = 1; i < 8; i++) C.buyOpen(g, i);
  g.ups.sign = 30; g.stalls.forEach((s) => { s.taste = 500; });
  C.useBoost(g);
  for (let t = 0; t < 60; t += 0.1) { C.step(g, 0.1); assert.ok(g.visitors.length <= C.RULES.maxVisitors); }
});

test('big numbers read the Korean way', () => {
  assert.equal(C.fmt(0), '0');
  assert.equal(C.fmt(9999.9), '9,999');
  assert.equal(C.fmt(10000), '1.00만');
  assert.equal(C.fmt(123456), '12.3만');
  assert.equal(C.fmt(12345678), '1,234만');
  assert.equal(C.fmt(99999999), '9,999만');
  assert.equal(C.fmt(1e8), '1.00억');
  assert.equal(C.fmt(3.25e12), '3.25조');
  assert.equal(C.fmt(1e16), '1.00경');
  assert.equal(C.fmtTime(45), '45초');
  assert.equal(C.fmtTime(125), '2분 5초');
  assert.equal(C.fmtTime(7200), '2시간');
  assert.equal(C.fmtTime(9000), '2시간 30분');
});

// ---------- the eight alleys ----------

const inAlley = (n, seed = 3) => { const g = rich(seed); g.alley = n; return g; };

test('the tour has eight alleys and starts over after the last', () => {
  assert.equal(C.ALLEYS.length, 8);
  assert.equal(new Set(C.ALLEYS.map((a) => a.id)).size, 8);
  assert.equal(C.alleyOf(inAlley(1)).id, 'moon');
  assert.equal(C.alleyOf(inAlley(8)).id, 'fest');
  assert.equal(C.alleyOf(inAlley(9)).id, 'moon');
  assert.equal(C.lapOf(inAlley(8)), 1);
  assert.equal(C.lapOf(inAlley(9)), 2);
  assert.equal(C.storyDone(inAlley(8)), false);
  assert.equal(C.storyDone(inAlley(9)), true);
});

test('each alley changes only its own trait, and never for the worse', () => {
  const base = inAlley(1);
  const read = (g) => ({ traffic: C.traffic(g), price: C.price(g, 0), hop: C.hopChance(g), seats: C.seats(g, 0), vip: C.vipChance(g), boost: C.boostSec(g) });
  const first = read(base);
  C.ALLEYS.forEach((a, n) => {
    const now = read(inAlley(n + 1));
    for (const key of Object.keys(first)) {
      if (key === a.trait) assert.ok(now[key] > first[key], `${a.name} should raise ${key}`);
      else assert.equal(now[key], first[key], `${a.name} should leave ${key} alone`);
    }
    assert.ok(C.estimateRate(inAlley(n + 1)) >= C.estimateRate(base) * 0.999, a.name);
  });
});

test('the income formula still matches the simulation in alleys with a trait', () => {
  for (const n of [2, 3, 4, 5, 7]) {
    const g = inAlley(n, 11);
    for (let i = 1; i < 4; i++) C.buyOpen(g, i);
    g.stalls.forEach((s, i) => { if (s.open) { s.taste = 30 - i * 5; s.speed = 4; s.seats = 1; } });
    g.ups.sign = 6; g.ups.mood = 3; g.ups.vip = 3;
    const want = C.estimateRate(g), got = measure(g, 3000);
    assert.ok(Math.abs(got - want) / want < 0.08, `${C.alleyOf(g).name}: formula ${want.toFixed(0)}, simulation ${got.toFixed(0)}`);
  }
});

test('the seaside alley sees buses twice as often and the festival calls out twice as long', () => {
  const count = (n) => {
    const g = inAlley(n, 5);
    C.buyOpen(g, 1);
    let buses = 0;
    for (let t = 0; t < 3000; t += 0.1) { const out = []; C.step(g, 0.1, out); buses += out.filter((e) => e.k === 'bus').length; }
    return buses;
  };
  const plain = count(1), sea = count(6);
  assert.ok(sea > plain * 1.5, `${plain} buses in the first alley, ${sea} by the sea`);
  const fest = inAlley(8);
  C.useBoost(fest);
  assert.equal(fest.boost, C.RULES.boostSec * 2);
});

test('the epilogue flag survives a move and a save', () => {
  const g = rich();
  g.seenEnd = true;
  g.stats.earnedRun = 1e12;
  assert.ok(C.moveAlley(g));
  assert.equal(g.seenEnd, true);
  assert.equal(C.deserialize(JSON.parse(JSON.stringify(C.serialize(g)))).seenEnd, true);
  assert.equal(C.deserialize(JSON.parse(JSON.stringify(C.serialize(C.newGame(1))))).seenEnd, false);
  assert.equal(C.goalText(C.GOALS[C.GOALS.length - 1]), '여덟 골목 모두 돌아보기');
});

// ---------- gifts, discoveries, the stamp card and ad rewards ----------

test('a discovery pays once and raises every price for good', () => {
  const g = C.newGame(5);
  const before = C.price(g, 0);
  const reward = C.find(g, 'cat');
  assert.ok(reward >= C.RULES.findMin);
  assert.equal(C.find(g, 'cat'), 0);
  assert.equal(C.find(g, 'no-such-thing'), 0);
  assert.deepEqual(g.found, ['cat']);
  assert.ok(Math.abs(C.price(g, 0) / before - (1 + C.RULES.findPer)) < 1e-9);
});

test('special visitors turn up now and then, pay well and are written down', () => {
  const g = fresh(11);
  for (let i = 1; i < 4; i++) C.buyOpen(g, i);
  for (const s of g.stalls) { s.speed = C.RULES.speedMax; s.seats = C.RULES.seatsMax; }
  g.ups.sign = 20;
  const seen = [];
  const out = [];
  for (let t = 0; t < 2400; t += 0.1) { out.length = 0; C.step(g, 0.1, out); for (const e of out) if (e.k === 'rare') seen.push(e); }
  assert.ok(seen.length >= 3, `only ${seen.length} special visitors in 40 minutes`);
  assert.equal(g.stats.rare, seen.length);
  assert.ok(g.found.some((id) => id.startsWith('rare-')));
  assert.ok(!g.found.includes('rare-santa'), 'santa keeps to the snowy alley');
  assert.ok(seen[0].reward > 0);
});

test('a bundle appears, waits to be picked up and is worth some seconds of income', () => {
  const g = C.newGame(2);
  const out = [];
  for (let t = 0; t < C.RULES.giftGapMin + 1; t += 0.5) C.step(g, 0.5, out);
  assert.ok(g.gift && out.some((e) => e.k === 'gift'));
  const value = C.giftValue(g);
  assert.equal(C.pickGift(g), value);
  assert.equal(g.gift, null);
  assert.equal(C.pickGift(g), 0);
  assert.equal(g.stats.gifts, 1);
  for (let t = 0; t < C.RULES.giftGapMax + 1 && !g.gift; t += 0.5) C.step(g, 0.5);
  assert.ok(g.gift, 'the next bundle came');
  for (let t = 0; t < C.RULES.giftWait + 1; t += 0.5) C.step(g, 0.5);
  assert.equal(g.gift, null, 'an ignored bundle is taken away');
});

test('the stamp card pays more each day in a row and starts over after a missed day', () => {
  const g = C.newGame(4);
  assert.equal(C.dailyStamps(g, '2026-12-24', '2026-12-23'), 0);
  const first = C.claimDaily(g, '2026-12-24', '2026-12-23');
  assert.ok(first > 0);
  assert.equal(C.claimDaily(g, '2026-12-24', '2026-12-23'), 0);
  assert.equal(C.dailyStamps(g, '2026-12-24', '2026-12-23'), 1);
  assert.equal(C.dailyStamps(g, '2026-12-25', '2026-12-24'), 1);
  C.claimDaily(g, '2026-12-25', '2026-12-24');
  assert.equal(g.daily.streak, 2);
  assert.equal(C.dailyStamps(g, '2026-12-25', '2026-12-24'), 2);
  C.claimDaily(g, '2026-12-28', '2026-12-27');
  assert.equal(g.daily.streak, 1);
  g.daily = { day: '2026-12-30', streak: 7 };
  assert.equal(C.dailyStamps(g, '2026-12-30', '2026-12-29'), 7);
  assert.equal(C.dailyStamps(g, '2026-12-31', '2026-12-30'), 0, 'a full card is swapped for a new one');
  assert.ok(C.dailyValue(g, 6) >= C.dailyValue(g, 0));
});

test('flyers double the income for a while, without doubling lump rewards or time away', () => {
  const g = fresh(6);
  g.stalls[0].taste = 30;
  const rate = C.estimateRate(g), off = C.offlineEarnings(g, 3600).coins, gift = C.giftValue(g);
  C.addPromo(g);
  assert.equal(g.promo, C.RULES.promoSec);
  assert.ok(Math.abs(C.estimateRate(g) / rate - C.RULES.promoMult) < 1e-9);
  assert.equal(C.offlineEarnings(g, 3600).coins, off);
  assert.equal(C.giftValue(g), gift);
  for (let n = 0; n < 9; n++) C.addPromo(g);
  assert.equal(g.promo, C.RULES.promoMax);
  C.away(g, C.RULES.promoMax + 5);
  assert.equal(g.promo, 0);
  assert.ok(Math.abs(C.estimateRate(g) - rate) < 1e-9);
});

test('ad offers are counted per day and run out', () => {
  const g = C.newGame(8);
  assert.equal(C.adLeft(g, 'snack', '2026-12-24'), C.AD_LIMITS.snack);
  for (let n = 0; n < C.AD_LIMITS.snack; n++) C.countAd(g, 'snack', '2026-12-24');
  assert.equal(C.adLeft(g, 'snack', '2026-12-24'), 0);
  assert.equal(C.adLeft(g, 'promo', '2026-12-24'), C.AD_LIMITS.promo);
  assert.equal(C.adLeft(g, 'snack', '2026-12-25'), C.AD_LIMITS.snack, 'a new day, a new allowance');
  assert.equal(g.stats.ads, C.AD_LIMITS.snack);
  assert.equal(C.rechargeBoost(g), false);
  C.useBoost(g);
  assert.equal(C.rechargeBoost(g), true);
  assert.equal(g.boostCd, 0);
});

test('discoveries, the stamp card and ad counts survive a save and a move', () => {
  const g = fresh(9);
  C.find(g, 'cat'); C.find(g, 'mark-moon');
  C.claimDaily(g, '2026-12-24', '2026-12-23');
  C.countAd(g, 'promo', '2026-12-24'); C.addPromo(g);
  const back = C.deserialize(JSON.parse(JSON.stringify(C.serialize(g))));
  assert.deepEqual(back.found, ['mark-moon', 'cat']);
  assert.deepEqual(back.daily, { day: '2026-12-24', streak: 1 });
  assert.equal(C.adLeft(back, 'promo', '2026-12-24'), C.AD_LIMITS.promo - 1);
  assert.equal(back.promo, C.RULES.promoSec);
  const old = C.deserialize({ v: C.VERSION, seed: 1, stalls: [{ open: true, taste: 3 }] });   // a save from before these existed
  assert.deepEqual(old.found, []);
  assert.deepEqual(old.daily, { day: '', streak: 0 });
  assert.equal(old.promo, 0);
  g.stats.earnedRun = 1e12;
  assert.ok(C.moveAlley(g));
  assert.equal(g.found.length, 2);
  assert.equal(g.daily.streak, 1);
  assert.equal(C.adLeft(g, 'promo', '2026-12-24'), C.AD_LIMITS.promo - 1);
});

// ---------- the alleys' stories ----------

test('an alley\'s story opens a chapter at a time as the alley grows', () => {
  const g = fresh(4);
  assert.equal(C.storyReady(g), 0);
  assert.equal(C.readStory(g), null);
  C.buyOpen(g, 1);
  assert.equal(C.storyReady(g), 1);
  const first = C.readStory(g);
  assert.deepEqual([first.id, first.n, first.keepsake], ['moon', 1, false]);
  assert.ok(first.reward >= C.RULES.storyMin);
  assert.equal(C.storyReady(g), 0, 'the second chapter waits for a third stall');
  C.buyOpen(g, 2);
  assert.equal(C.readStory(g).n, 2);
  assert.equal(C.storyReady(g), 0, 'the third waits until the alley can be left');
  g.stats.earnedRun = 1e12;
  const before = C.price(g, 0);
  const third = C.readStory(g);
  assert.equal(third.keepsake, true);
  assert.equal(C.keepsakes(g), 1);
  assert.ok(Math.abs(C.price(g, 0) / before - (1 + C.RULES.keepPer)) < 1e-9);
  assert.equal(C.storyReady(g), 0, 'the last chapter is for the second time round');
});

test('stories are kept through a move and a save, and the last chapter comes on the second lap', () => {
  const g = fresh(4);
  C.buyOpen(g, 1); C.readStory(g);
  g.stats.earnedRun = 1e12;
  assert.ok(C.moveAlley(g));
  assert.equal(C.storyAt(g, 'moon'), 1);
  assert.equal(C.storyAt(g), 0, 'the next alley has a story of its own');
  g.coins = 1e30; C.buyOpen(g, 1);
  assert.equal(C.readStory(g).id, 'dusk');
  const back = C.deserialize(JSON.parse(JSON.stringify(C.serialize(g))));
  assert.deepEqual(back.story, { moon: 1, dusk: 1 });
  back.story.moon = 3; back.alley = C.ALLEYS.length + 1;       // the first alley again, its story told
  back.stalls[1].open = false;
  assert.equal(C.storyReady(back), 0);
  back.coins = 1e30; C.buyOpen(back, 1);
  assert.equal(C.storyReady(back), 4);
  assert.equal(C.readStory(back).n, 4);
  assert.equal(C.storyReady(back), 0);
  assert.equal(C.deserialize({ v: C.VERSION, seed: 1, stalls: [], story: { moon: 99, nowhere: 2 } }).story.moon, C.CHAPTERS);
});

// ---------- neighbours and bottle caps ----------

test('neighbours open with more stalls, pay less than the main story and end with a present', () => {
  const g = fresh(5);
  for (const i of [1, 2]) C.buyOpen(g, i);
  assert.equal(C.sideReady(g, 0), 0);
  C.buyOpen(g, 3);
  assert.equal(C.sideReady(g, 0), 1);
  assert.equal(C.sideReady(g, 1), 0);
  const main = C.readStory(g), one = C.readSide(g, 0);
  assert.deepEqual([one.id, one.n, one.present], ['moon-a', 1, false]);
  assert.ok(one.reward < main.reward);
  assert.equal(C.readSide(g, 0), null, 'the second chapter waits for a fifth stall');
  C.buyOpen(g, 4);
  const before = C.price(g, 0);
  assert.equal(C.readSide(g, 0).present, true);
  assert.equal(C.presents(g), 1);
  assert.ok(Math.abs(C.price(g, 0) / before - (1 + C.RULES.presentPer)) < 1e-9);
  assert.equal(C.sideReady(g, 0), 0);
  C.buyOpen(g, 5);
  assert.equal(C.sideReady(g, 1), 1);
});

test('bundles give each alley\'s three caps once, and the caps outlast a move and a save', () => {
  const g = fresh(6);
  const got = [];
  for (let k = 0; k < 400 && g.caps.length < 3; k++) { const cap = C.rollCap(g); if (cap) got.push(cap); }
  assert.deepEqual([...g.caps].sort(), ['moon:0', 'moon:1', 'moon:2']);
  assert.equal(got.length, 3);
  assert.equal(got[2].set, true);
  assert.equal(C.rollCap(g), null, 'nothing left to find here');
  assert.ok(Math.abs(C.capMult(g) - (1 + 3 * C.RULES.capPer + C.RULES.capSet)) < 1e-9);
  g.side['moon-a'] = 2;
  g.stats.earnedRun = 1e12;
  assert.ok(C.moveAlley(g));
  assert.equal(g.caps.length, 3);
  assert.equal(C.presents(g), 1);
  const back = C.deserialize(JSON.parse(JSON.stringify(C.serialize(g))));
  assert.deepEqual(back.caps, [...g.caps].sort());
  assert.deepEqual(back.side, { 'moon-a': 2 });
  const odd = C.deserialize({ v: C.VERSION, seed: 1, stalls: [], caps: ['moon:0', 'moon:0', 'nowhere:9'], side: { 'moon-a': 9, x: 1 } });
  assert.deepEqual([odd.caps, odd.side], [['moon:0'], { 'moon-a': 2 }]);
});

// ---------- the day's errands ----------

test('three errands a day, counted from when they are handed out, paid once each and once for all', () => {
  const g = fresh(7);
  g.stats.served = 500; g.stats.taps = 90;
  const list = C.quests(g, '2026-12-25');
  assert.equal(list.length, C.QUESTS);
  assert.equal(new Set(list.map((q) => q.id)).size, C.QUESTS);
  assert.deepEqual(C.quests(C.newGame(99), '2026-12-25').map((q) => q.id), list.map((q) => q.id), 'the same errands for everybody that day');
  assert.equal(C.quests(g, '2026-12-25'), list, 'asked again the same day, nothing changes');
  assert.ok(list.every((q) => C.questCount(g, q) === 0), 'what was done before does not count');
  assert.equal(C.claimQuest(g, 0), 0);
  for (const q of list) g.stats[C.MISSIONS[q.id].stat] += C.MISSIONS[q.id].n;
  const before = g.coins;
  assert.ok(C.claimQuest(g, 0) > 0);
  assert.equal(C.claimQuest(g, 0), 0, 'paid once');
  assert.equal(C.swapQuest(g, 0), null, 'a finished errand is not traded');
  assert.equal(C.claimQuestAll(g), 0);
  const swapped = C.swapQuest(g, 1);
  assert.ok(swapped && g.quest.list.filter((q) => q.id === swapped.id).length === 1);
  assert.equal(C.questCount(g, swapped), 0);
  g.stats[C.MISSIONS[swapped.id].stat] += C.MISSIONS[swapped.id].n;
  C.claimQuest(g, 1); C.claimQuest(g, 2);
  assert.ok(C.claimQuestAll(g) > 0);
  assert.equal(C.claimQuestAll(g), 0);
  const back = C.deserialize(JSON.parse(JSON.stringify(C.serialize(g))));
  assert.deepEqual(back.quest, g.quest);
  assert.notEqual(C.quests(back, '2026-12-26'), list);
  assert.equal(back.quest.all, false);
  assert.equal(C.deserialize({ v: C.VERSION, seed: 1, stalls: [], quest: { day: 'x', list: [{ id: 'nope' }] } }).quest.list.length, 0);
});

test('a sure draw gives a cap of this alley until none are left', () => {
  const g = fresh(8);
  assert.equal(C.capsLeft(g), 3);
  for (let k = 0; k < 3; k++) assert.ok(C.rollCap(g, true));
  assert.equal(C.capsLeft(g), 0);
  assert.equal(C.rollCap(g, true), null);
});

test('every alley sells its own eight trades, each with a three-panel reason', async () => {
  const { SHOPS } = await import('../js/shops.js');
  const names = new Set();
  for (const a of C.ALLEYS) {
    assert.equal(SHOPS[a.id].length, C.STALLS.length);
    for (const s of SHOPS[a.id]) { assert.equal(s.cut.length, 3); assert.ok(s.gear >= 0 && s.gear < 8); names.add(s.name); }
  }
  assert.equal(names.size, C.ALLEYS.length * C.STALLS.length);
  const g = C.newGame(1);
  assert.equal(C.stallName(g, 0), '붕어빵');
  g.coins = 1e30; for (let i = 1; i < 8; i++) C.buyOpen(g, i);
  if (C.canMove(g)) { C.moveAlley(g); assert.notEqual(C.stallName(g, 0), '붕어빵'); }
});

test("the owner's ledger: one page per alley, after four stalls there", () => {
  const g = C.newGame(4);
  assert.equal(C.ledgerReady(g), 0);
  g.coins = 1e30; for (let i = 1; i < 4; i++) C.buyOpen(g, i);
  assert.equal(C.ledgerReady(g), 1);
  const got = C.readLedger(g);
  assert.equal(got.n, 1); assert.ok(got.reward > 0);
  assert.equal(C.ledgerReady(g), 0);                 // the next page waits for the next alley
  assert.equal(C.readLedger(g), null);
  const back = C.deserialize(JSON.parse(JSON.stringify(C.serialize(g))));
  assert.equal(back.ledger, 1);
  g.ledger = 0; g.alley = 3; g.stalls.forEach((s, i) => { s.open = i < 1; });
  assert.equal(C.ledgerReady(g), 1);                 // an earlier alley's page can still be read later
});
