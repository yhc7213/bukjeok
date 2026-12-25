// 북적 — the screen: buttons, lists, saving, and the loop that runs the alley.
import * as C from './core.js';
import { Scene, iconURL, ownerURL, stallBox, themeOf, DISPLAY, talePic, keepURL, capURL, gateScene, cutPic } from './render.js';
import { TALES, taleCall, NEIGHBOURS, neighbourCall, LEDGER } from './tales.js';
import { OWNER, WELCOME, arriveLines, chatter, epilogue, CANVAS_TEXT, FINDS, RARE_SAY, POKES } from './story.js';
import { sfx, setMuted, unlock } from './audio.js';
import { Ads } from './ads.js';
import { CONFIG } from './config.js';

const SAVE_KEY = 'bukjeok.save.v1';
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const fmtRate = (n) => (n < 100 ? (Math.floor(n * 10) / 10).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : C.fmt(n));
const pct = (x) => `${Math.round(x * 100)}%`;

// The rules take the day as text, so that they never look at the clock themselves.
const dayText = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => dayText(new Date());
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayText(d); };

let g;
let newFind = false;       // something was found since the notebook was last open
let tab = 'stalls';
let amount = 1;            // taste levels per tap; 0 means "as many as the purse allows"
let muted = false;
let listKey = '';          // what the list was built for; rebuilt when this changes
let refs = {};             // elements of the current list that get updated in place
let hiddenAt = 0;
const scene = new Scene($('scene'));

// ---------- saving ----------

// "?sandbox" opens a throwaway game that neither reads nor writes the save: for trying things out.
// "?sandbox=new" also shows the welcome a first-time player gets.
const sandbox = new URLSearchParams(location.search).has('sandbox');

function load() {
  if (sandbox) return { state: C.newGame(), at: 0, fresh: new URLSearchParams(location.search).get('sandbox') === 'new' };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (raw) {
      muted = !!raw.muted;
      const state = C.deserialize(raw.state);
      if (state) return { state, at: Number(raw.at) || 0, fresh: false };
    }
  } catch { /* a broken save starts a new game */ }
  return { state: C.newGame(), at: 0, fresh: true };
}

let wiped = false;        // set while a reset is reloading the page, so the old game is not saved back
function save() {
  if (wiped || sandbox) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ state: C.serialize(g), at: Date.now(), muted })); } catch { /* storage full or blocked */ }
}

// ---------- small pieces of screen ----------

function toast(text, kind = '') {
  const box = $('toasts');
  while (box.children.length >= 3) box.firstChild.remove();
  const t = el('div', `toast ${kind}`, text);
  box.append(t);
  setTimeout(() => t.classList.add('out'), 2200);
  setTimeout(() => t.remove(), 2600);
}

// owner: the owner's mood, when they are the one speaking · bill: rows of [label, value] · stamp: a red seal.
// pic: a picture across the top (it stands in for the owner's portrait) · kicker: a small line over the title.
function showModal({ title, lines = [], big = '', buttons, owner = '', bill = null, stamp = '', pic = '', kicker = '' }) {
  const sheet = $('sheet');
  sheet.replaceChildren();
  sheet.classList.toggle('talk', !!owner && !pic);
  sheet.classList.toggle('pictured', !!pic);
  sheet.classList.remove('comic', 'ledger-page');
  if (pic) {
    const img = el('img', 'scene-pic'); img.src = pic; img.alt = '';
    sheet.append(img);
  } else if (owner) {
    const who = el('div', 'who'), face = el('img', 'face');
    face.src = ownerURL(owner, g.seenEnd); face.alt = '';
    who.append(face, el('span', 'name', OWNER));
    sheet.append(who);
  }
  if (kicker) sheet.append(el('p', 'kicker', kicker));
  sheet.append(el('h2', '', title));
  if (big) sheet.append(el('p', 'big', big));
  for (const line of lines) sheet.append(typeof line === 'string' ? el('p', owner ? 'say' : '', line) : line);
  sheet.scrollTop = 0;
  if (bill) {
    const box = el('div', 'bill');
    for (const [label, value] of bill) { const row = el('div', 'stat'); row.append(el('span', '', label), el('b', '', value)); box.append(row); }
    sheet.append(box);
  }
  if (stamp) sheet.append(el('span', 'seal', stamp));
  const row = el('div', 'sheet-btns');
  for (const b of buttons) {
    const btn = el('button', b.primary ? 'btn primary' : b.danger ? 'btn danger' : 'btn', b.label);
    btn.addEventListener('click', () => { if (!b.keep) hideModal(); b.run?.(); });
    row.append(btn);
  }
  sheet.append(row);
  $('modal').hidden = false;
}
function hideModal() { $('modal').hidden = true; }

function shake(node) {
  if (!node) return;
  node.classList.remove('shake');
  void node.offsetWidth;
  node.classList.add('shake');
}

// ---------- what the buttons do ----------

function tasteCostFor(i, n) {
  let cost = 0;
  for (let k = 0; k < n; k++) cost += C.tasteCost(i, g.stalls[i].taste + k);
  return cost;
}
// How many levels the main button buys right now, and for how much.
function tastePlan(i) {
  if (amount === 0) return C.tasteBulk(g, i, 500);
  const cost = tasteCostFor(i, amount);
  return { n: amount, cost, ok: g.coins >= cost };
}

function celebrate(i, text) {
  scene.burst(i);
  scene.cheer();
  const b = stallBox(i);
  scene.float(b.x + b.w / 2, b.y - 6, text, '#fffaf0', 16, 14);
}

// Why this trade, here: three panels shown when a stall first opens (and again from its picture in the list).
function showOpening(i, again = false) {
  const here = C.alleyOf(g), shop = C.shopOf(g, i), page = el('div', 'cuts');
  shop.cut.forEach(([kind, text], n) => {
    const f = el('figure', 'cut'), img = el('img');
    img.src = cutPic(here.id, i, kind, g.seenEnd); img.alt = '';
    f.append(img, el('span', 'cut-n', String(n + 1)), el('figcaption', '', text));
    page.append(f);
  });
  showModal({ kicker: `${here.name} · 개업 이야기`, title: `${shop.name} 가게를 열며`, lines: [page], buttons: [{ label: again ? '닫기' : '장사 시작!', primary: true }] });
  $('sheet').classList.add('comic');
}

function act(name, arg) {
  let ok = false;
  if (name === 'cut') { showOpening(Number(arg), true); return true; }
  if (name === 'taste') {
    const i = Number(arg), plan = tastePlan(i), before = C.miles(g.stalls[i].taste);
    if (plan.ok) { for (let k = 0; k < plan.n; k++) C.buyTaste(g, i); ok = true; }
    if (ok && C.miles(g.stalls[i].taste) > before) {
      celebrate(i, '가격 2배!');
      toast(`${C.stallName(g, i)}: ${C.tierName(g.stalls[i].taste)} · 가격 2배, 손님도 더 몰려요`, 'gold');
      sfx.mile();
    } else if (ok) sfx.buy();
  } else if (name === 'speed') {
    ok = C.buySpeed(g, Number(arg)); if (ok) sfx.buy();
  } else if (name === 'seats') {
    ok = C.buySeats(g, Number(arg)); if (ok) sfx.buy();
  } else if (name === 'open') {
    const i = Number(arg);
    ok = C.buyOpen(g, i);
    if (ok) { celebrate(i, '개업!'); toast(`${C.stallName(g, i)} 가게를 열었어요`, 'gold'); scene.say('개업 축하해요!'); sfx.open(); scene.selected = i; if (C.lapOf(g) === 1) showOpening(i); }
  } else if (name === 'up') {
    ok = C.buyUp(g, arg); if (ok) sfx.buy();
  } else if (name === 'move') {
    askMove(); return true;
  } else if (name === 'daily') {
    stamp(); return true;
  } else if (name === 'ad') {
    takeOffer(arg); return true;
  } else if (name === 'share') {
    share(); return true;
  } else if (name === 'quest') {
    ok = claimErrand(Number(arg)); refresh(); return ok;
  } else if (name === 'questall') {
    ok = claimErrands(); if (!ok) sfx.deny(); return ok;
  } else if (name === 'swap') {
    swapErrand(Number(arg)); return true;
  } else if (name === 'ledger') {
    const n = Number(arg);
    if (n === C.ledgerReady(g)) showLedger(n); else if (n <= g.ledger) showLedger(n, true); else return false;
    return true;
  } else if (name === 'tale') {
    const [id, k] = String(arg).split('|');
    openTale(person(id, Number(k))); return true;
  }
  if (!ok) sfx.deny();
  refresh();
  return ok;
}

const ordinal = (n) => ['첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟'][n - 1] ?? String(n);

function askMove() {
  if (!C.canMove(g)) { sfx.deny(); return; }
  const gain = C.rumorGain(g);
  const after = 1 + C.RULES.rumorPer * (g.rumor + gain);
  const next = C.alleyAt(g.alley + 1);
  const home = g.alley === C.ALLEYS.length && !g.seenEnd;       // the last move of the story
  showModal({
    title: home ? '처음 그 골목으로 돌아갈까요?' : `${next.name}으로 이사할까요?`,
    big: `소문 +${gain.toLocaleString('ko-KR')}`,
    lines: [
      `모든 가게 수입이 ×${C.rumorMult(g).toFixed(2)} → ×${after.toFixed(2)}로 늘어요.`,
      el('p', 'perk', next.perk),
      '코인과 가게, 골목 업그레이드는 처음으로 돌아가요. 야간 알바와 목표 진행은 그대로예요.',
      ...(C.storyAt(g) < 3 ? [el('p', 'perk', `${TALES[C.alleyOf(g).id].who}의 이야기가 남았어요. 지금 떠나면 다음 바퀴에 이어서 들어요.`)] : []),
    ],
    buttons: [
      { label: '아직이요' },
      { label: '이사하기', primary: true, run: () => {
        C.moveAlley(g);
        scene.selected = -1;
        sfx.move();
        setTab('stalls');
        const story = C.storyDone(g) && !g.seenEnd;
        const greet = () => { if (story) showEpilogue(); else showArrival(); };
        if (!story && CONFIG.adOnMove && Ads.ready) Ads.interstitial('move').then(greet); else greet();      // never in front of the ending
        save();
      } },
    ],
  });
}

// The owner greets each new alley and says what is special about it.
function showArrival() {
  const here = C.alleyOf(g), lap = C.lapOf(g);
  showModal({
    owner: 'smile', pic: talePic(here.id, { folk: false, owner: 'cheer', gold: g.seenEnd, xmas: scene.xmas }),
    title: `${here.name}에 도착`,
    lines: [...arriveLines(g), el('p', 'perk', here.perk), el('p', '', `${lap > 1 ? `${lap}바퀴째 · ` : ''}${ordinal((g.alley - 1) % C.ALLEYS.length + 1)} 번째 골목 · 수입 ×${C.rumorMult(g).toFixed(2)}`)],
    buttons: [{ label: '불 켭시다', primary: true, run: () => { scene.cheer(); scene.say('영차, 도착!'); } }],
  });
}

// The story's end, a page at a time. It is shown once by itself and can be read again from the help.
function showEpilogue(again = false) {
  const pages = epilogue(g);
  if (!again) { g.seenEnd = true; save(); }
  const show = (n) => {
    const p = pages[n], last = n === pages.length - 1;
    const met = C.ALLEYS.filter((a) => C.storyAt(g, a.id) > 0).map((a) => a.id);
    const known = met.length + Object.keys(g.side).length;
    showModal({
      owner: p.mood, title: p.title || '에필로그', lines: p.lines || [], stamp: last ? '끝' : '',
      pic: p.bill ? '' : talePic('moon', { folk: false, owner: p.mood, gold: last || again, cast: n >= pages.length - 2 ? met.slice(0, 7) : [] }),
      bill: p.bill ? [...p.bill, ['만난 사람', `${known}명`], ['받은 기념품·선물', `${C.keepsakes(g) + C.presents(g)}개`], ['모은 병뚜껑', `${g.caps.length}개`]] : null,
      buttons: [{ label: last ? (again ? '닫기' : p.last) : `다음 (${n + 1}/${pages.length})`, primary: true, keep: !last, run: () => {
        if (!last) { sfx.buy(); show(n + 1); return; }
        sfx.goal(); scene.cheer(3); scene.say('자, 불 켭시다!');
        for (const i of C.openStalls(g)) scene.burst(i);
      } }],
    });
  };
  show(0);
}

// ---------- the alleys' stories ----------

// One of an alley's three people: its main person (k -1) or a neighbour (k 0 or 1), with where
// their story stands now.
function person(alleyId, k = -1) {
  const alley = C.ALLEYS.find((a) => a.id === alleyId), here = C.alleyOf(g).id === alleyId, main = k < 0;
  const at = main ? C.storyAt(g, alleyId) : C.sideAt(g, k, alleyId);
  return {
    alleyId, alley, k, main, at,
    who: main ? alleyId : C.sideId(alleyId, k),
    T: main ? TALES[alleyId] : NEIGHBOURS[alleyId][k],
    max: main ? C.CHAPTERS : C.SIDE_CH, giftAt: main ? 3 : C.SIDE_CH,
    ready: !here ? 0 : main ? C.storyReady(g) : C.sideReady(g, k),
    read: () => (main ? C.readStory(g) : C.readSide(g, k)),
    word: main ? '기념품' : '선물', per: main ? C.RULES.keepPer : C.RULES.presentPer,
    hint: (n) => (main
      ? (n === 1 ? '가게를 두 곳 열면 말을 걸어 와요.' : n === 2 ? '가게를 세 곳 열면 다음 이야기가 열려요.' : n === 3 ? '이 골목을 떠날 채비가 되면 다음 이야기가 열려요.'
        : n === 4 ? '마지막 이야기는 다음 바퀴에 이 골목에 다시 오면 들어요.' : '이야기를 끝까지 들었어요.')
      : n <= C.SIDE_CH ? `가게를 ${C.SIDE_NEED[k][n - 1]}곳 열면 ${n === 1 ? '골목에 나타나요' : '다음 이야기가 열려요'}.` : '이야기를 끝까지 들었어요.'),
  };
}
const chapterName = (P, n) => (P.main && n === P.max ? '뒷이야기' : `${n}장`);
const anyTale = () => C.storyReady(g) || C.sideReady(g, 0) || C.sideReady(g, 1) || C.ledgerReady(g);

// A page of the owner's own story: the back of her ledger, in her words.
const PAGE = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째'];
function showLedger(n, again = false) {
  const L = LEDGER[n - 1];
  showModal({
    pic: talePic(L.alley, { folk: false, owner: L.o, prop: L.p, cast: L.cast, gold: g.seenEnd, xmas: scene.xmas }),
    kicker: `${OWNER}의 장부 · ${PAGE[n - 1]} 장`, title: L.title,
    lines: L.say.map((text) => { const p = el('p', 'line n ledger'); p.append(el('span', '', text)); return p; }),
    buttons: [{ label: again ? '덮기' : '장부 덮기', primary: true, run: () => {
      if (again) return;
      const got = C.readLedger(g);
      if (!got) return;
      save(); refresh(); sfx.goal();
      toast(`장부 ${PAGE[n - 1]} 장 · +${C.fmt(got.reward)}`, 'gold');
    } }],
  });
  $('sheet').classList.add('ledger-page');
}

function taleLines(P, beat) {
  return beat.say.map(([who, text]) => {
    const p = el('p', `line ${who}`);
    if (who !== 'n') p.append(el('b', 'spk', who === 'o' ? OWNER : P.T.who));
    p.append(el('span', '', text));
    return p;
  });
}

// One chapter, a picture and a few lines at a time. Reading it for the first time pays, and the
// chapter that ends a person's story in this alley comes with something to keep.
function showTale(P, n, again = false) {
  const ch = P.T.chapters[n - 1];
  const show = (k) => {
    const b = ch.beats[k], last = k === ch.beats.length - 1;
    showModal({
      pic: talePic(P.alleyId, { who: P.who, mood: b.m, owner: b.o, prop: b.p, cast: b.cast || [], post: P.main && n === P.max, gold: g.seenEnd, xmas: scene.xmas }),
      kicker: `${P.T.who} · ${chapterName(P, n)}`, title: ch.title, lines: taleLines(P, b),
      buttons: [{ label: last ? (again ? '덮기' : '이야기 끝') : '다음', primary: true, keep: true, run: () => {
        if (!last) { sfx.buy(); show(k + 1); return; }
        hideModal();
        if (again) { openTale(person(P.alleyId, P.k)); return; }
        const got = P.read();
        if (!got) return;
        save(); refresh();
        if (got.keepsake || got.present) { showKeepsake(P, got.reward); return; }
        sfx.goal(); scene.cheer();
        if (Ads.ready) bonus({ title: `${P.T.who}의 이야기 ${chapterName(P, n)}`, value: got.reward, place: 'tale', times: 2, lines: ['이야기를 들어 준 값이에요.'] });
        else toast(`${P.T.who}의 이야기 ${chapterName(P, n)} · +${C.fmt(got.reward)}`, 'gold');
      } }],
    });
  };
  show(0);
}

function showKeepsake(P, reward) {
  const img = el('img', 'keep-big');
  img.src = keepURL(P.who); img.alt = '';
  sfx.find(); scene.cheer(2);
  showModal({
    kicker: `${P.T.who}에게 받은 ${P.word}`, title: P.T.keep.name, stamp: '간직',
    lines: [img, P.T.keep.note, el('p', 'perk', `${P.word}마다 모든 수입 +${pct(P.per)} · 모은 것 모두 +${pct(C.collectMult(g) - 1)}`), `이야기 값 +${C.fmt(reward)}`],
    buttons: [{ label: '잘 간직할게요', primary: true }],
  });
}

// The person's own page: who they are, what they gave, and the chapters read so far to read again.
function openTale(P) {
  if (!P.at && !P.ready) return;
  if (P.ready) { sfx.buy(); showTale(P, P.ready); return; }
  const lines = [P.T.role], got = P.at >= P.giftAt;
  if (got) {
    const row = el('div', 'keep-row'), img = el('img', ''), text = el('div', '');
    img.src = keepURL(P.who); img.alt = '';
    text.append(el('b', '', P.T.keep.name), el('span', '', P.T.keep.note));
    row.append(img, text);
    lines.push(row);
  }
  for (let n = 1; n <= P.at; n++) {
    const b = el('button', 'btn wide', `${chapterName(P, n)} · ${P.T.chapters[n - 1].title}`);
    b.addEventListener('click', () => { sfx.buy(); showTale(P, n, true); });
    lines.push(b);
  }
  lines.push(el('p', 'hint', P.hint(P.at + 1)));
  showModal({
    pic: talePic(P.alleyId, { who: P.who, mood: got ? 'joy' : 'smile', owner: 'smile', prop: got ? 'heart' : '', gold: g.seenEnd, xmas: scene.xmas }),
    kicker: P.alley.name, title: P.T.who, lines,
    buttons: [{ label: '닫기', primary: true }],
  });
}

const CAP_TIER = ['양철', '은', '금'];

function claim() {
  const reward = C.claimGoal(g);
  if (!reward) { shake($('goal')); return; }
  sfx.goal();
  scene.cheer();
  toast(`목표 달성! +${C.fmt(reward)}`, 'gold');
  refresh();
}

// ---------- discoveries, the stamp card, and what a watched ad pays ----------

function found(id, reward) {
  newFind = tab !== 'book';
  toast(`발견! ${FINDS[id].name} · +${C.fmt(reward)} · 수입 +${pct(C.RULES.findPer)}`, 'gold');
  sfx.find(); scene.cheer(2);
  listKey = ''; save(); refresh();
}
// Notes a discovery; true when it is a new one.
function discover(id) {
  const reward = C.find(g, id);
  if (reward) found(id, reward);
  return reward > 0;
}

let adBusy = false;
async function watch(place) {
  if (adBusy || !Ads.ready) return false;
  adBusy = true;
  const ok = await Ads.rewarded(place);
  adBusy = false;
  if (!ok) toast('광고를 끝까지 봐야 받을 수 있어요');
  return ok;
}

// A pop-up for coins that have just been handed over. With an ad network connected it also offers
// to multiply them for watching an ad; the base amount is the player's either way.
function bonus({ title, value, lines = [], place, times, stamp = '' }) {
  const buttons = [{ label: '좋아요', primary: !Ads.ready }];
  if (Ads.ready) buttons.push({ label: `광고 보고 ${times}배`, primary: true, run: async () => {
    if (!(await watch(place))) return;
    const extra = value * (times - 1);
    C.addCoins(g, extra); g.stats.ads++;
    sfx.goal(); scene.cheer();
    toast(`${times}배로 받았어요 +${C.fmt(extra)}`, 'gold');
    save(); refresh();
  } });
  showModal({ title, big: `+${C.fmt(value)}`, lines, buttons, stamp });
}

function stamp() {
  const reward = C.claimDaily(g, today(), yesterday());
  if (!reward) { sfx.deny(); return; }
  const n = C.dailyStamps(g, today(), yesterday());
  sfx.goal(); scene.cheer(); save(); listKey = ''; refresh();
  bonus({
    title: `출석 도장 ${n}개째`, value: reward, place: 'daily', times: 2, stamp: '참',
    lines: [n === C.DAILY.length ? '도장판을 다 채웠어요! 내일은 새 도장판으로 시작해요.' : `내일 또 오면 수입 ${C.DAILY[n]}분치를 받아요.`],
  });
}

// The offers in the notebook, each paid for by watching an ad. `can` says whether it would do anything now.
const AD_OFFERS = {
  promo: {
    name: '전단지 돌리기', mark: '전',
    desc: () => (g.promo > 0 ? `수입 2배 · ${C.fmtTime(g.promo)} 남음` : `${C.RULES.promoSec / 60}분 동안 수입 ${C.RULES.promoMult}배`),
    can: () => g.promo <= C.RULES.promoMax - C.RULES.promoSec + 1,
    run: () => { C.addPromo(g); toast(`전단지 효과! ${C.fmtTime(g.promo)} 동안 수입 2배`, 'gold'); scene.say('전단지 돌리고 왔어요!'); },
  },
  snack: {
    name: '야참 배달', mark: '참',
    desc: () => `수입 ${C.RULES.snackSec / 60}분치 +${C.fmt(C.snackValue(g))} 바로 받기`,
    can: () => true,
    run: () => { const v = C.snackValue(g); C.addCoins(g, v); toast(`야참 배달 완료 +${C.fmt(v)}`, 'gold'); },
  },
  boost: {
    name: '확성기 충전', mark: '확',
    desc: () => (g.boostCd > 0 && g.boost <= 0 ? `호객을 ${Math.ceil(g.boostCd)}초 기다리지 않고 바로` : '호객을 쓰고 난 뒤에 받을 수 있어요'),
    can: () => g.boostCd > 0 && g.boost <= 0,
    run: () => { C.rechargeBoost(g); toast('확성기 충전 완료! 호객을 눌러요', 'gold'); },
  },
  cap: {
    name: '병뚜껑 뽑기', mark: '뚜',
    desc: () => (C.capsLeft(g) > 0 ? `이 골목 병뚜껑 하나를 바로 · 남은 ${C.capsLeft(g)}개` : '이 골목 병뚜껑은 다 모았어요'),
    can: () => C.capsLeft(g) > 0,
    run: () => { const cap = C.rollCap(g, true); if (cap) { sfx.find(); listKey = ''; toast(`${C.alleyOf(g).name.replace(' 골목', '')} ${CAP_TIER[cap.tier]} 병뚜껑!${cap.set ? ' 세 개 다 모음' : ''}`, 'gold'); } },
  },
};

// The day's errands: taking the pay for one, the prize for all three, and trading one away for an ad.
function claimErrand(i) {
  const q = g.quest.list[i], reward = C.claimQuest(g, i);
  if (!reward) return false;
  sfx.goal(); scene.cheer(); listKey = ''; save();
  toast(`${C.MISSIONS[q.id].name} 완료 · +${C.fmt(reward)}`, 'gold');
  if (C.questAllReady(g)) scene.say('오늘 할 일을 다 했어요!', 3.6);
  return true;
}
function claimErrands() {
  const reward = C.claimQuestAll(g);
  if (!reward) return false;
  sfx.goal(); scene.cheer(2); listKey = ''; save(); refresh();
  bonus({ title: '오늘 할 일 끝!', value: reward, place: 'quest', times: 2, stamp: '참', lines: ['세 가지를 모두 해냈어요. 내일은 새 할 일이 와요.'] });
  return true;
}
async function swapErrand(i) {
  const day = today(), q = g.quest.list[i];
  if (!q || q.done || C.adLeft(g, 'swap', day) <= 0) { sfx.deny(); return; }
  if (!(await watch('swap'))) return;
  const next = C.swapQuest(g, i);
  if (!next) return;
  C.countAd(g, 'swap', day);
  sfx.buy(); listKey = ''; save(); refresh();
  toast(`할 일을 바꿨어요: ${C.MISSIONS[next.id].name}`);
}
async function takeOffer(key) {
  const o = AD_OFFERS[key], day = today();
  if (!o || C.adLeft(g, key, day) <= 0 || !o.can()) { sfx.deny(); return; }
  if (!(await watch(key))) return;
  C.countAd(g, key, day);
  o.run(); sfx.goal(); save(); refresh();
}

async function share() {
  const url = CONFIG.shareUrl || location.href.split(/[?#]/)[0];
  try {
    if (navigator.share) await navigator.share({ title: '북적 — 야시장 골목 키우기', text: '붕어빵 수레 하나로 시작하는 야시장 골목 키우기', url });
    else { await navigator.clipboard.writeText(url); toast('주소를 복사했어요'); }
  } catch { /* the share sheet was closed */ }
}

// Things that happen when something is tapped several times in a row.
const taps = { owner: [0, 0], gate: [0, 0], purse: [0, 0] };       // [how many, when the last one was]
function tally(key) {
  const now = performance.now(), rec = taps[key];
  rec[0] = now - rec[1] < 1500 ? rec[0] + 1 : 1; rec[1] = now;
  return rec[0];
}
function poke() {
  const n = tally('owner');
  if (n >= 7) { taps.owner[0] = 0; scene.spin(); scene.say('아이고, 어지러워라!', 2.6); sfx.boost(); discover('tickle'); }
  else { scene.say(POKES[(n - 1) % POKES.length], 1.4); sfx.tap(); }
}
function knock() {
  sfx.tap();
  if (tally('gate') < 5) return;
  taps.gate[0] = 0;
  scene.dance(); scene.say('다 같이 춤춰요!', 3); sfx.open();
  discover('disco');
}

// Things that depend on the day or the hour the game is open.
function season() {
  const d = new Date(), month = d.getMonth() + 1, day = d.getDate();
  scene.xmas = month === 12 && (day === 24 || day === 25);
  if (scene.xmas && discover('xmas')) scene.say('메리 크리스마스!', 4);
  if (month === 1 && day === 1 && discover('newyear')) scene.say('새해 복 많이 받으세요!', 4);
  if (d.getHours() < 4 && discover('owl')) scene.say('이 시간까지 안 주무셨어요?', 4);
}

// ---------- the list under the alley ----------

function setTab(name) {
  tab = name;
  if (name === 'book') newFind = false;
  for (const t of document.querySelectorAll('.tab')) t.classList.toggle('on', t.dataset.tab === name);
  $('amountBtn').hidden = name !== 'stalls';
  listKey = '';
  refresh();
  $('list').scrollTop = 0;
}

function buyButton(cls, actName, arg) {
  const b = el('button', `buy ${cls}`);
  b.dataset.act = actName; b.dataset.arg = arg;
  const lbl = el('span', 'lbl'), cost = el('span', 'cost');
  b.append(lbl, cost);
  return { b, lbl, cost };
}

function buildStalls(list) {
  refs = { cards: [] };
  C.STALLS.forEach((def, i) => {
    const s = g.stalls[i];
    if (!s.open && !C.canOpen(g, i) && !(i > 0 && C.canOpen(g, i - 1))) return;   // show one teaser past the next stall
    const card = el('article', 'card');
    card.dataset.stall = i;
    const ico = el('img', 'ico'); ico.src = iconURL(i, C.alleyOf(g).id); ico.alt = '';
    if (s.open) { ico.classList.add('tap'); ico.dataset.act = 'cut'; ico.dataset.arg = i; }
    const info = el('div', 'info');
    const title = el('div', 'title');
    const name = el('b', '', C.stallName(g, i)), tier = el('span', 'tier'), warn = el('span', 'warn');
    title.append(name, tier, warn);
    const sub = el('div', 'sub');
    info.append(title, sub);
    card.append(ico, info);
    const r = { i, card, tier, warn, sub };
    if (s.open) {
      const mile = el('div', 'mile'), fill = el('i'), mtext = el('span');
      mile.append(fill, mtext); info.append(mile);
      const main = buyButton('main', 'taste', i);
      const minis = el('div', 'minis');
      const speed = buyButton('mini', 'speed', i), seat = buyButton('mini', 'seats', i);
      minis.append(speed.b, seat.b);
      card.append(main.b, minis);
      Object.assign(r, { fill, mtext, main, speed, seat });
    } else if (C.canOpen(g, i)) {
      card.classList.add('locked');
      tier.textContent = '빈 자리';
      sub.textContent = `1인분 ${C.fmt(C.STALLS[i].price)}부터`;
      const open = buyButton('main open', 'open', i);
      open.lbl.textContent = '가게 열기';
      open.cost.textContent = C.fmt(C.openCost(i));
      card.append(open.b);
      r.open = open;
    } else {
      card.classList.add('dim');
      tier.textContent = '잠김';
      sub.textContent = `${C.stallName(g, i - 1)} 가게를 먼저 열어요`;
    }
    refs.cards.push(r);
    list.append(card);
  });
}

function updateStalls() {
  const flow = C.stallFlow(g);
  for (const r of refs.cards) {
    const i = r.i, s = g.stalls[i];
    r.card.classList.toggle('sel', scene.selected === i);
    if (r.open) { r.open.b.classList.toggle('poor', g.coins < C.openCost(i)); continue; }
    if (!s.open) continue;
    const f = flow.find((x) => x.stall === i);
    const loss = f && f.offered > 0 ? 1 - f.perSec / f.offered : 0;
    r.tier.textContent = C.tierName(s.taste);
    const full = s.speed >= C.RULES.speedMax && s.seats >= C.RULES.seatsMax;     // nothing left to fix: a full house is good news
    r.warn.textContent = loss > 0.12 ? (full ? '늘 만석' : `손님 ${pct(loss)} 놓침`) : '';
    r.warn.classList.toggle('full', full);
    r.sub.textContent = `1인분 ${C.fmt(C.price(g, i))} · 초당 ${fmtRate(f ? f.coins : 0)}`;
    const next = C.nextMile(s.taste), prev = C.MILES[C.miles(s.taste) - 1] ?? 1;
    r.fill.style.width = next ? `${(100 * (s.taste - prev)) / (next - prev)}%` : '100%';
    r.mtext.textContent = next ? `맛 ${s.taste} · ${next}단계에서 2배` : `맛 ${s.taste}`;
    const plan = tastePlan(i);
    r.main.lbl.textContent = `맛 +${plan.n}`;
    r.main.cost.textContent = C.fmt(plan.cost);
    r.main.b.classList.toggle('poor', !plan.ok);
    const spMax = s.speed >= C.RULES.speedMax, seMax = s.seats >= C.RULES.seatsMax;
    r.speed.lbl.textContent = `손놀림 ${s.speed}/${C.RULES.speedMax}`;
    r.speed.cost.textContent = spMax ? '최고' : C.fmt(C.speedCost(i, s.speed));
    r.speed.b.classList.toggle('poor', !spMax && g.coins < C.speedCost(i, s.speed));
    r.speed.b.classList.toggle('maxed', spMax);
    r.speed.b.classList.toggle('hot', loss > 0.12 && !spMax);
    r.seat.lbl.textContent = `줄 ${C.seats(g, i)}자리`;
    r.seat.cost.textContent = seMax ? '최고' : C.fmt(C.seatsCost(i, s.seats));
    r.seat.b.classList.toggle('poor', !seMax && g.coins < C.seatsCost(i, s.seats));
    r.seat.b.classList.toggle('maxed', seMax);
    r.seat.b.classList.toggle('hot', loss > 0.12 && !seMax);
  }
}

// What an upgrade gives at a level, in this alley (so the alley's own bonus is counted in).
const at = (key, lv) => ({ ...g, ups: { ...g.ups, [key]: lv } });
const UP_EFFECT = {
  sign: (lv) => `가게마다 분당 ${Number((C.traffic(at('sign', lv)) * 60).toFixed(1))}명`,
  mood: (lv) => `한 집 더 들를 확률 ${pct(C.hopChance(at('mood', lv)))}`,
  vip: (lv) => `금빛 손님 ${Number((C.vipChance(at('vip', lv)) * 100).toFixed(1))}%`,
  night: (lv) => `자리 비운 뒤 최대 ${C.offlineHoursAt(lv)}시간`,
};

function buildAlley(list) {
  refs = { ups: [], stats: {} };
  const here = el('div', 'here'), alley = C.alleyOf(g);
  here.append(el('span', 'tier', '지금 골목'), el('b', '', alley.name), el('span', 'perk', alley.perk));
  list.append(here);
  for (const key of Object.keys(C.UPS)) {
    const def = C.UPS[key];
    const card = el('article', 'card up');
    const badge = el('div', `ico up-${key}`);
    const info = el('div', 'info');
    const title = el('div', 'title'); const lv = el('span', 'tier');
    title.append(el('b', '', def.name), lv);
    const sub = el('div', 'sub', def.desc), eff = el('div', 'eff');
    info.append(title, sub, eff);
    const buy = buyButton('main', 'up', key);
    card.append(badge, info, buy.b);
    list.append(card);
    refs.ups.push({ key, lv, eff, buy });
  }
  const stats = el('div', 'stats');
  for (const [key, label] of [['served', '대접한 손님'], ['vip', '금빛 손님'], ['lost', '놓친 손님'], ['run', '이 골목에서 번 돈'], ['total', '지금까지 번 돈'], ['play', '장사한 시간']]) {
    const row = el('div', 'stat'); const v = el('b');
    row.append(el('span', '', label), v); stats.append(row); refs.stats[key] = v;
  }
  list.append(stats);
}

function updateAlley() {
  for (const r of refs.ups) {
    const lv = g.ups[r.key], def = C.UPS[r.key], max = lv >= def.max;
    r.lv.textContent = `${lv}/${def.max}`;
    r.eff.textContent = max ? UP_EFFECT[r.key](lv) : `${UP_EFFECT[r.key](lv)} → ${UP_EFFECT[r.key](lv + 1).replace(/^[^\d]*/, '')}`;
    r.buy.lbl.textContent = max ? '완성' : '올리기';
    r.buy.cost.textContent = max ? '최고' : C.fmt(C.upCost(r.key, lv));
    r.buy.b.classList.toggle('poor', !max && g.coins < C.upCost(r.key, lv));
    r.buy.b.classList.toggle('maxed', max);
  }
  const st = g.stats, n = (x) => Math.floor(x).toLocaleString('ko-KR');
  refs.stats.served.textContent = `${n(st.served)}명`;
  refs.stats.vip.textContent = `${n(st.vip)}명`;
  refs.stats.lost.textContent = `${n(st.lost)}명`;
  refs.stats.run.textContent = C.fmt(st.earnedRun);
  refs.stats.total.textContent = C.fmt(st.earnedTotal);
  refs.stats.play.textContent = C.fmtTime(st.play);
}

function buildMove(list) {
  const box = el('div', 'move');
  box.append(el('h3', '', '새 골목으로 이사'));
  box.append(el('p', '', '골목이 유명해지면 소문이 납니다. 새 골목으로 옮기면 가게는 처음부터 다시 차리지만, 따라온 소문만큼 모든 가게의 수입이 계속 늘어난 채로 시작해요.'));
  const now = el('div', 'move-row'), gain = el('div', 'move-row'), note = el('p', 'note');
  const nowV = el('b'), gainV = el('b');
  now.append(el('span', '', '지금 소문'), nowV);
  gain.append(el('span', '', '이사하면'), gainV);
  const bar = el('div', 'mile big'), fill = el('i'); bar.append(fill);
  const btn = el('button', 'btn primary wide', '이사하기');
  btn.dataset.act = 'move';
  box.append(now, gain, bar, note, btn);
  const route = el('div', 'route'), stops = [];
  route.append(el('h3', '', '골목 지도'));
  C.ALLEYS.forEach((alley, n) => {
    const row = el('div', 'stop'), text = el('div', 'stop-text'), mark = el('span', 'mark');
    text.append(el('b', '', alley.name), el('span', '', alley.perk));
    row.append(el('span', 'no', String(n + 1)), text, mark);
    route.append(row);
    stops.push({ row, mark });
  });
  box.append(route);
  list.append(box);
  refs = { move: { nowV, gainV, fill, note, btn, stops } };
}

function updateMove() {
  const r = refs.move, gain = C.rumorGain(g), need = C.RULES.rumorNeed;
  r.nowV.textContent = `${g.rumor.toLocaleString('ko-KR')} · 수입 ×${C.rumorMult(g).toFixed(2)}`;
  r.gainV.textContent = `+${gain.toLocaleString('ko-KR')} · 수입 ×${(1 + C.RULES.rumorPer * (g.rumor + gain)).toFixed(2)}`;
  // Rumour grows with the fourth root of earnings, so show progress to the next point on that scale.
  const base = g.stats.earnedRun / C.rumorMult(g) / C.RULES.rumorBase;
  const frac = base ** C.RULES.rumorPow - gain;
  r.fill.style.width = `${Math.max(0, Math.min(1, gain < need ? (base ** C.RULES.rumorPow) / need : frac)) * 100}%`;
  r.note.textContent = gain < need ? `소문이 ${need} 이상 모이면 이사할 수 있어요. 가게를 더 키워 보세요.` : '오래 키울수록 소문이 많이 따라와요. 성장이 더뎌졌다 싶을 때가 이사할 때예요.';
  r.btn.classList.toggle('poor', gain < need);
  const here = (g.alley - 1) % C.ALLEYS.length, next = g.alley % C.ALLEYS.length;
  r.stops.forEach((s, n) => {
    const state = n === here ? 'now' : n === next ? 'next' : (C.lapOf(g) > 1 || n < here) ? 'done' : '';
    s.row.className = `stop ${state}`;
    s.mark.textContent = { now: '지금', next: '다음', done: '다녀옴' }[state] ?? '';
  });
}

// The notebook: the stamp card, what an ad pays today, everything found so far, and a word for the makers.
function buildBook(list) {
  const day = today(), done = C.dailyDone(g, day), inked = C.dailyStamps(g, day, yesterday());
  refs = { offers: [] };
  const head = (title, tag) => { const h = el('div', 'book-head'), t = el('span', 'tier', tag); h.append(el('h3', '', title), t); return [h, t]; };

  const card = el('section', 'book');
  card.append(head('출석 도장', done ? '오늘 찍음' : '오늘 안 찍음')[0]);
  const row = el('div', 'stamp-row');
  C.DAILY.forEach((min, n) => {
    const cell = el('div', `stamp${n < inked ? ' inked' : ''}${!done && n === inked ? ' next' : ''}`);
    cell.append(el('b', '', n < inked ? '참' : String(n + 1)), el('span', '', `${min}분치`));
    row.append(cell);
  });
  const btn = el('button', `btn wide ${done ? 'poor' : 'primary'}`);
  btn.dataset.act = 'daily';
  card.append(row, btn);
  list.append(card);
  refs.daily = { btn, done, n: Math.min(inked, C.DAILY.length - 1) };

  const todo = el('section', 'book');
  const [th, qtag] = head('오늘의 할 일', '');
  todo.append(th, el('p', 'book-note', `날마다 세 가지가 새로 와요. 하나에 수입 ${C.RULES.questSec / 60}분치, 다 하면 ${C.RULES.questAllSec / 60}분치를 더 받아요.`));
  refs.quests = C.quests(g, day).map((q, i) => {
    const line = el('article', 'card up quest'), info = el('div', 'info'), title = el('div', 'title'), sub = el('div', 'sub'), bar = el('div', 'qbar'), fill = el('i', '');
    title.append(el('b', '', C.MISSIONS[q.id].name));
    bar.append(fill);
    info.append(title, bar, sub);
    const buy = buyButton('main tale', 'quest', i);
    let swap = null;
    if (Ads.ready && !q.done) { swap = el('button', 'swap', '바꾸기'); swap.dataset.act = 'swap'; swap.dataset.arg = i; title.append(swap); }
    line.append(el('div', `ico qmark${q.done ? ' done' : ''}`, q.done ? '참' : String(i + 1)), info, buy.b);
    todo.append(line);
    return { i, sub, fill, buy, swap };
  });
  const qall = el('button', 'btn wide');
  qall.dataset.act = 'questall';
  todo.append(qall);
  list.append(todo);
  refs.qtag = qtag; refs.qall = qall;

  if (Ads.ready) {
    const box = el('section', 'book');
    box.append(head('오늘의 덤', Ads.test ? '시험용 광고' : '광고 보고 받기')[0]);
    for (const key of Object.keys(AD_OFFERS)) {
      const o = AD_OFFERS[key];
      const line = el('article', 'card up'), info = el('div', 'info'), title = el('div', 'title'), sub = el('div', 'sub');
      title.append(el('b', '', o.name));
      info.append(title, sub);
      const buy = buyButton('main ad', 'ad', key);
      buy.lbl.textContent = '광고 보기';
      line.append(el('div', 'ico ad-mark', o.mark), info, buy.b);
      box.append(line);
      refs.offers.push({ key, sub, buy });
    }
    list.append(box);
  }

  const ledger = el('section', 'book'), nowPage = C.ledgerReady(g);
  ledger.append(head(`${OWNER}의 장부`, `${g.ledger}/${LEDGER.length}장`)[0],
    el('p', 'book-note', '장부 뒷장에 사장님이 적어 둔 자기 이야기예요. 골목마다 한 장씩, 가게를 네 곳 열면 적혀요.'));
  const pages = el('div', 'ledger-grid');
  LEDGER.forEach((L, k) => {
    const n = k + 1, known = n <= g.ledger || n === nowPage;
    const cell = el(known ? 'button' : 'div', `ledger-cell${known ? '' : ' unmet'}${n === nowPage ? ' new' : ''}`);
    if (known) { cell.dataset.act = 'ledger'; cell.dataset.arg = n; }
    cell.append(el('span', '', `${n}장`), el('b', '', n === nowPage ? '새로 적음' : known ? L.title : '빈 장'));
    pages.append(cell);
  });
  ledger.append(pages);
  list.append(ledger);

  const folks = el('section', 'book');
  const met = C.ALLEYS.reduce((sum, a) => sum + [-1, 0, 1].filter((k) => person(a.id, k).at > 0).length, 0);
  folks.append(head('골목 사람들', `${met}/${C.ALLEYS.length * 3}명 · 수입 +${pct(C.keepMult(g) * C.presentMult(g) - 1)}`)[0],
    el('p', 'book-note', `골목마다 단골 한 명과 이웃 두 명이 있어요. 이야기를 다 들으면 단골은 기념품(+${pct(C.RULES.keepPer)}), 이웃은 선물(+${pct(C.RULES.presentPer)})을 줘요.`));
  for (const a of C.ALLEYS) {
    const row = el('div', 'folk-row');
    row.append(el('span', 'folk-alley', a.name.replace(' 골목', '')));
    for (const k of [-1, 0, 1]) {
      const P = person(a.id, k), known = P.at > 0 || P.ready > 0;
      const cell = el(known ? 'button' : 'div', `folk-cell${known ? '' : ' unmet'}${P.ready ? ' new' : ''}${P.main ? ' main' : ''}`), img = el('img', '');
      img.src = keepURL(P.who, P.at >= P.giftAt); img.alt = '';
      if (known) { cell.dataset.act = 'tale'; cell.dataset.arg = `${a.id}|${k}`; }
      cell.append(img, el('b', '', known ? P.T.who : '???'), el('span', '', P.ready ? '새 이야기' : `${P.at}/${P.max}`));
      row.append(cell);
    }
    folks.append(row);
  }
  list.append(folks);

  const caps = el('section', 'book');
  caps.append(head('병뚜껑', `${g.caps.length}/${C.ALLEYS.length * C.CAPS} · 수입 +${pct(C.capMult(g) - 1)}`)[0],
    el('p', 'book-note', `골목에 놓인 보따리에서 그 골목의 병뚜껑이 나와요. 하나에 수입 +${pct(C.RULES.capPer)}, 한 골목 세 개(양철·은·금)를 다 모으면 +${pct(C.RULES.capSet)} 더.`));
  const grid = el('div', 'cap-grid');
  for (const a of C.ALLEYS) {
    const cell = el('div', `cap-set${[0, 1, 2].every((t) => g.caps.includes(C.capId(a.id, t))) ? ' full' : ''}`), row = el('div', '');
    for (let t = 0; t < C.CAPS; t++) { const img = el('img', ''); img.src = capURL(a.id, t, g.caps.includes(C.capId(a.id, t))); img.alt = ''; row.append(img); }
    cell.append(row, el('span', '', a.name.replace(' 골목', '')));
    grid.append(cell);
  }
  caps.append(grid);
  list.append(caps);

  const finds = el('section', 'book');
  const [fh, count] = head('발견 수첩', '');
  finds.append(fh, el('p', 'book-note', `골목 곳곳에 숨은 것을 찾을 때마다 수입이 ${pct(C.RULES.findPer)}씩 영영 늘어요.`));
  const fgrid = el('div', 'find-grid');
  for (const id of C.FINDS) {
    const has = g.found.includes(id), f = FINDS[id];
    const cell = el('div', `find${has ? ' has' : ''}`);
    cell.append(el('b', '', has ? f.name : '???'), el('span', '', has ? f.note : f.hint));
    fgrid.append(cell);
  }
  finds.append(fgrid);
  list.append(finds);
  refs.count = count;

  const cheer = el('section', 'book');
  cheer.append(head('응원', '고마워요')[0]);
  const tell = el('button', 'btn wide', '친구에게 알리기');
  tell.dataset.act = 'share';
  cheer.append(tell);
  if (CONFIG.supportUrl) {
    const tip = el('a', 'btn wide', '만든 사람에게 붕어빵 한 봉지');
    tip.href = CONFIG.supportUrl; tip.target = '_blank'; tip.rel = 'noopener';
    cheer.append(tip);
  }
  list.append(cheer);
}

function updateBook() {
  const d = refs.daily, day = today();
  d.btn.textContent = d.done ? '내일 또 오세요' : `오늘 도장 찍기 · +${C.fmt(C.dailyValue(g, d.n))}`;
  for (const r of refs.offers) {
    const o = AD_OFFERS[r.key], left = C.adLeft(g, r.key, day);
    r.sub.textContent = o.desc();
    r.buy.cost.textContent = left > 0 ? `오늘 ${left}번 남음` : '내일 다시';
    r.buy.b.classList.toggle('poor', left <= 0 || !o.can());
  }
  for (const r of refs.quests) {
    const q = g.quest.list[r.i];
    if (!q) continue;
    const need = C.MISSIONS[q.id].n, n = q.done ? need : C.questCount(g, q), ready = C.questReady(g, q);
    r.fill.style.width = `${(n / need) * 100}%`;
    r.sub.textContent = q.done ? '다 했어요' : `${n}/${need}`;
    r.buy.lbl.textContent = q.done ? '받음' : '받기';
    r.buy.cost.textContent = q.done ? '' : `+${C.fmt(C.questValue(g))}`;
    r.buy.b.classList.toggle('poor', !ready);
    r.buy.b.classList.toggle('seen', !ready);
    if (r.swap) r.swap.hidden = C.adLeft(g, 'swap', day) <= 0;
  }
  refs.qtag.textContent = `${g.quest.list.filter((q) => q.done).length}/${C.QUESTS}`;
  refs.qall.textContent = g.quest.all ? '오늘 할 일을 다 했어요' : `세 가지 다 하면 +${C.fmt(C.questAllValue(g))}`;
  refs.qall.className = `btn wide ${C.questAllReady(g) ? 'primary' : 'poor'}`;
  refs.count.textContent = `${g.found.length}/${C.FINDS.length} · 수입 +${pct(C.findMult(g) - 1)}`;
}

function refreshList() {
  const key = tab === 'stalls' ? `s:${g.alley}:${g.stalls.map((s) => (s.open ? 1 : 0)).join('')}`
    : tab === 'book' ? `book:${g.quest.day}${g.quest.list.map((q) => q.id + (q.done ? 1 : 0)).join('')}${g.quest.all}:${g.found.length}:${g.daily.day}:${today()}:${Ads.ready}:${g.alley}:${C.storyReady(g)}${C.sideReady(g, 0)}${C.sideReady(g, 1)}${C.ledgerReady(g)}${g.ledger}:${Object.values(g.story).join('')}:${Object.values(g.side).join('')}:${g.caps.length}` : `${tab}:${g.alley}`;
  const list = $('list');
  if (key !== listKey) {
    listKey = key;
    stopRepeat();
    list.replaceChildren();
    if (tab === 'stalls') buildStalls(list); else if (tab === 'alley') buildAlley(list); else if (tab === 'book') buildBook(list); else buildMove(list);
  }
  if (tab === 'stalls') updateStalls(); else if (tab === 'alley') updateAlley(); else if (tab === 'book') updateBook(); else updateMove();
}

// ---------- the top of the screen ----------

function refresh() {
  C.quests(g, today());
  $('coins').textContent = C.fmt(g.coins);
  $('rate').textContent = `초당 ${fmtRate(C.estimateRate(g))}${g.promo > 0 ? ` · 2배 ${Math.floor(g.promo / 60)}:${String(Math.floor(g.promo % 60)).padStart(2, '0')}` : ''}`;
  $('bookBadge').hidden = C.dailyDone(g, today()) && !newFind && !anyTale() && !g.quest.list.some((q) => C.questReady(g, q)) && !C.questAllReady(g);
  $('rumorText').textContent = `소문 ×${C.rumorMult(g).toFixed(2)}`;
  $('rumorChip').hidden = g.rumor === 0 && !C.canMove(g);
  $('moveBadge').hidden = !C.canMove(g);

  const goal = C.currentGoal(g), p = C.goalProgress(g, goal);
  $('goalText').textContent = C.goalText(goal, g);
  $('goalFill').style.width = `${(100 * p.cur) / p.need}%`;
  $('goalReward').textContent = p.done ? `받기 +${C.fmt(C.goalReward(g, goal))}` : `${Math.floor(p.cur).toLocaleString('ko-KR')}/${p.need.toLocaleString('ko-KR')}`;
  $('goal').classList.toggle('done', p.done);

  const cd = g.boostCd, on = g.boost > 0, btn = $('boostBtn');
  btn.classList.toggle('on', on);
  btn.classList.toggle('wait', !on && cd > 0);
  $('boostText').textContent = on ? `${Math.ceil(g.boost)}초` : cd > 0 ? `${Math.ceil(cd)}` : '호객';
  const ring = 2 * Math.PI * 16;
  const part = on ? g.boost / C.boostSec(g) : cd > 0 ? 1 - cd / C.RULES.boostCd : 1;
  $('boostRing').style.strokeDasharray = `${ring * part} ${ring}`;

  document.body.style.setProperty('--night', themeOf(g.alley).ground);     // the page shares the alley's asphalt
  refreshList();
}

// ---------- taps ----------

// Buttons in the list: a tap buys once; holding keeps buying.
let repeat = null;
function stopRepeat() {
  if (repeat) { clearTimeout(repeat.timer); clearInterval(repeat.loop); repeat = null; }
}
function runButton(b) {
  const ok = act(b.dataset.act, b.dataset.arg);
  if (!ok) shake(b);
  return ok;
}
$('list').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-act]');
  stopRepeat();
  if (!b || ['move', 'open', 'daily', 'ad', 'share', 'tale', 'quest', 'questall', 'swap', 'cut', 'ledger'].includes(b.dataset.act)) return;
  repeat = { b, x: e.clientX, y: e.clientY, held: false, timer: 0, loop: 0 };
  repeat.timer = setTimeout(() => {
    if (!repeat) return;
    repeat.held = true;
    repeat.loop = setInterval(() => { if (!repeat || !b.isConnected || !runButton(b)) stopRepeat(); }, 85);
  }, 380);
});
$('list').addEventListener('pointermove', (e) => {
  if (repeat && !repeat.held && Math.hypot(e.clientX - repeat.x, e.clientY - repeat.y) > 8) stopRepeat();
});
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => { if (repeat && !repeat.held) stopRepeat(); else if (repeat) setTimeout(stopRepeat, 0); });
$('list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  unlock();
  if (repeat && repeat.held) return;       // the hold already bought; this is its release
  runButton(b);
});

$('scene').addEventListener('pointerdown', (e) => {
  unlock();
  const box = $('scene').getBoundingClientRect();
  const hit = scene.hit(e.clientX - box.left, e.clientY - box.top);
  if (!hit) return;
  if (hit.type === 'bus') {
    if (C.welcomeBus(g)) { sfx.bus(); toast(`단체 손님 ${C.RULES.busSize}명이 내려요 · 값은 ${C.RULES.groupPay}배!`, 'gold'); refresh(); }
    return;
  }
  if (hit.type === 'gift') {
    const at = scene.giftAt, value = C.pickGift(g);
    if (!value) return;
    C.addCoins(g, value);
    sfx.goal(); scene.cheer();
    if (at) { scene.spray(at[0], at[1] - 8, 22, ['#ffd21f', '#fffaf0', '#d8342b'], 14); scene.float(at[0], at[1] - 16, `+${C.fmt(value)}`, '#fffaf0', 16, 16); }
    const cap = C.rollCap(g), capName = cap ? `${C.alleyOf(g).name.replace(' 골목', '')} ${CAP_TIER[cap.tier]} 병뚜껑` : '';
    if (cap) { sfx.find(); newFind = true; }
    if (Ads.ready) bonus({ title: '누가 두고 간 보따리', value, place: 'gift', times: 4, lines: ['풀어 보니 동전이 가득해요.', ...(cap ? [el('p', 'perk', `${capName}도 들어 있었어요!${cap.set ? ' 이 골목 세 개를 다 모았어요.' : ''}`)] : [])] });
    else {
      toast(`보따리를 풀었어요 +${C.fmt(value)}`, 'gold');
      if (cap) toast(`${capName} 발견!${cap.set ? ' 세 개 다 모음' : ''}`, 'gold');
    }
    save(); refresh();
    return;
  }
  if (hit.type === 'tale') { openTale(person(C.alleyOf(g).id, hit.k)); return; }
  if (hit.type === 'cat') { if (scene.pet()) { sfx.meow(); discover('cat'); } return; }
  if (hit.type === 'owner') { poke(); return; }
  if (hit.type === 'gate') { knock(); return; }
  if (hit.type === 'mark') {
    const id = C.alleyOf(g).id;
    if (scene.playSecret(id) && !discover(`mark-${id}`)) sfx.buy();
    return;
  }
  const i = hit.i, s = g.stalls[i];
  if (s.open) {
    scene.selected = i;
    if (C.helpStall(g, i)) { scene.tapStall(i); sfx.tap(); }
    if (tab !== 'stalls') setTab('stalls');
  } else if (C.canOpen(g, i)) {
    if (g.coins >= C.openCost(i)) act('open', i);
    else { sfx.deny(); toast(`${C.stallName(g, i)} 임대료까지 ${C.fmt(C.openCost(i) - g.coins)} 남았어요`); }
    if (tab !== 'stalls') setTab('stalls');
  } else return;
  refresh();
  const card = $('list').querySelector(`[data-stall="${i}"]`);
  if (card) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});

$('boostBtn').addEventListener('click', () => {
  unlock();
  if (C.useBoost(g)) sfx.boost(); else { sfx.deny(); shake($('boostBtn')); }
  refresh();
});
$('goal').addEventListener('click', () => { unlock(); claim(); });
$('purse').addEventListener('click', () => {
  unlock(); sfx.coin(false);
  if (tally('purse') < 10) return;
  taps.purse[0] = 0;
  scene.coinRain(); sfx.mile(); scene.say('짤랑짤랑!', 2);
  discover('purse');
});
for (const t of document.querySelectorAll('.tab')) t.addEventListener('click', () => setTab(t.dataset.tab));
$('rumorChip').addEventListener('click', () => setTab('move'));
$('amountBtn').addEventListener('click', () => {
  amount = amount === 1 ? 10 : amount === 10 ? 0 : 1;
  $('amountBtn').textContent = amount === 0 ? '최대' : `×${amount}`;
  refresh();
});

function setSound() {
  setMuted(muted);
  Ads.sound(!muted);
  $('soundBtn').classList.toggle('off', muted);
  $('soundBtn').textContent = '♪';
}
$('soundBtn').addEventListener('click', () => { muted = !muted; setSound(); if (!muted) { unlock(); sfx.buy(); } save(); });

$('helpBtn').addEventListener('click', () => {
  const ul = el('ul', 'help');
  for (const line of [
    '손님은 알아서 찾아와 줄을 서고, 음식을 받으면 돈을 내요.',
    '맛을 올리면 값이 오르고, 10·25·50단계마다 2배가 돼요.',
    '빨간 느낌표는 손님을 놓치고 있다는 뜻이에요. 손놀림과 줄을 늘려 주세요.',
    '가게를 누르면 거들어서 더 빨리 내줘요. 호객과 관광버스도 놓치지 마세요.',
    '게임을 꺼 두어도 절반의 속도로 돈이 모여요.',
    '골목은 모두 여덟 곳이고 저마다 특징이 달라요. 다 돌고 나면 이야기의 끝을 볼 수 있어요.',
    '수첩에서 날마다 출석 도장을 찍어요. 골목에는 눌러 봐야 아는 것들도 숨어 있어요.',
  ]) ul.append(el('li', '', line));
  const lines = [ul];
  const privacy = el('a', 'small-link', '개인정보 처리 안내');
  privacy.href = 'privacy.html';
  lines.push(privacy);
  if (g.seenEnd) {
    const again = el('button', 'btn wide', '에필로그 다시 보기');
    again.addEventListener('click', () => showEpilogue(true));
    lines.push(again);
  }
  showModal({
    title: '북적 — 야시장 골목 키우기',
    lines,
    buttons: [
      { label: '처음부터 다시', danger: true, keep: true, run: () => showModal({
        title: '정말 처음부터 다시 할까요?',
        lines: ['코인, 가게, 소문이 모두 사라지고 되돌릴 수 없어요.'],
        buttons: [{ label: '취소' }, { label: '모두 지우기', danger: true, run: () => { g = C.newGame(); scene.selected = -1; listKey = ''; save(); refresh(); toast('새 골목에서 다시 시작해요'); } }],
      }) },
      { label: '닫기', primary: true },
    ],
  });
});
$('modal').addEventListener('click', (e) => { if (e.target === $('modal')) hideModal(); });

// ---------- time away ----------

function comeBack(seconds) {
  C.away(g, seconds);
  if (seconds < 60) return;
  const off = C.offlineEarnings(g, seconds);
  if (off.coins <= 0) return;
  C.addCoins(g, off.coins);
  const capped = seconds > off.seconds;
  bonus({
    title: '자리를 비운 동안', value: off.coins, place: 'away', times: 2,
    lines: [`${C.fmtTime(off.seconds)} 동안 알바생들이 가게를 지켰어요.${capped ? ` (최대 ${C.fmtTime(C.offlineCap(g))} — 야간 알바를 올리면 늘어요)` : ''}`],
  });
  refresh();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); save(); }
  else if (hiddenAt) { comeBack((Date.now() - hiddenAt) / 1000); hiddenAt = 0; last = performance.now(); }
});
window.addEventListener('pagehide', save);

// ---------- the loop ----------

let last = performance.now();
let uiClock = 0, saveClock = 0;
let talkClock = 9;        // seconds until the owner next says something
const events = [];

// One step of everything: the rules, the sounds and bubbles they set off, and the drawing.
let ledgerCalled = 0;
let taleCalled = '', taleWas = { alley: 0, ready: [0, 0, 0] };
function advance(dt) {
  events.length = 0;
  C.step(g, dt, events);
  for (const e of events) {
    if (e.k === 'pay') { scene.onPay(e); sfx.coin(e.v.vip || e.v.group); }
    else if (e.k === 'lost') scene.onLost(e);
    else if (e.k === 'bus') { sfx.bus(); scene.say('버스 왔어요! 얼른 맞이해요', 4); }
    else if (e.k === 'gift') { sfx.buy(); scene.say('누가 보따리를 두고 갔어요!', 3.4); }
    else if (e.k === 'rare') {
      scene.hail(e.v); scene.say(RARE_SAY[e.id.slice(5)], 3.6); sfx.mile();
      if (e.reward) found(e.id, e.reward);
      else toast(`${FINDS[e.id].name} 손님이 ${C.RULES.rarePay}배를 내고 갔어요`, 'gold');
    }
  }
  const ready = [C.storyReady(g), C.sideReady(g, 0), C.sideReady(g, 1)], calling = `${g.alley}:${ready.join('')}`;
  if (calling !== taleCalled) {
    taleCalled = calling;
    const was = taleWas.alley === g.alley ? taleWas.ready : [0, 0, 0], k = ready.findIndex((n, i) => n && n !== was[i]), here = C.alleyOf(g).id;
    taleWas = { alley: g.alley, ready };
    if (k >= 0 && $('modal').hidden) { scene.say(k ? neighbourCall(NEIGHBOURS[here][k - 1]) : taleCall(here), 4.4); sfx.find(); talkClock = Math.max(talkClock, 8); }
  }
  const page = C.ledgerReady(g);
  if (page !== ledgerCalled) {
    if (page && $('modal').hidden && !scene.owner.say) { ledgerCalled = page; scene.say('장부에 적을 게 생겼어요', 4.4); sfx.find(); talkClock = Math.max(talkClock, 8); }
    else if (!page) ledgerCalled = 0;
  }
  talkClock -= dt;
  if (talkClock <= 0) {
    talkClock = 16 + Math.random() * 14;
    if ($('modal').hidden && !scene.owner.say && g.boost <= 0) {
      scene.say(!C.dailyDone(g, today()) && Math.random() < 0.3 ? '수첩에 오늘 도장 찍었어요?' : chatter(g, C.stallFlow(g), Math.random()), 3.6);
    }
  }
  scene.draw(g, dt);
  $('coins').textContent = C.fmt(g.coins);
  uiClock += dt; saveClock += dt;
  if (uiClock >= 0.2) { uiClock = 0; refresh(); }
  if (saveClock >= 10) { saveClock = 0; save(); }
}

function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  advance(dt);
  requestAnimationFrame(frame);
}

// ---------- start ----------

// The signboard font is also drawn on the canvas, which will not fetch it by itself.
document.fonts?.load(`16px ${DISPLAY}`, '북적 야시장 임대 맛 단체 손님 눌러요 개업 가격 배 만억조경해자양 0123456789+·,.!?다 같이 춤춰요 전단지 돌리고 왔어요 쿵덕 푸우 펑 짤랑' + CANVAS_TEXT + C.STALLS.map((s) => s.name).join('') + C.ALLEYS.map((s) => s.name).join('')).catch(() => {});

Ads.init();
Ads.hooks.pause = () => setMuted(true);            // no game sound over an ad
Ads.hooks.resume = () => setMuted(muted);

const loaded = load();
g = loaded.state;
setSound();
refresh();
// What greets the player once the gate has lifted.
function greet() {
 if (loaded.fresh) {
  showModal({
    owner: 'smile',
    title: '북적에 오신 걸 환영해요',
    lines: [...WELCOME, el('p', '', '위쪽 쪽지에 적힌 목표를 따라가면 금방 익힐 수 있어요.')],
    buttons: [{ label: '장사 시작', primary: true, run: () => { unlock(); scene.cheer(); } }],
  });
 } else if (C.storyDone(g) && !g.seenEnd) {
  showEpilogue();
 } else if (loaded.at) {
  comeBack((Date.now() - loaded.at) / 1000);
 }
}

// The gate: the game runs behind it, and it lifts on the first tap, which also lets the sound start.
// A plain "?sandbox" skips it.
function openGate() {
  const gate = $('title');
  if (!gate) return;
  gate.classList.add('up');
  setTimeout(() => { gate.remove(); greet(); }, 520);
}
if (sandbox && !loaded.fresh) { $('title').remove(); greet(); } else {
  const here = C.alleyOf(g), lap = C.lapOf(g), go = $('titleGo');
  const met = [here.id, ...C.ALLEYS.map((a) => a.id).filter((id) => id !== here.id)].flatMap((id) => [id, C.sideId(id, 0), C.sideId(id, 1)])
    .filter((who) => (who.includes('-') ? g.side[who] : g.story[who]) > 0);
  const d = new Date();
  const paintGate = gateScene($('titlePic'), { cast: met, gold: g.seenEnd, xmas: d.getMonth() === 11 && d.getDate() >= 24 && d.getDate() <= 25 });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gateTick = (ms) => { if (!$('title')) return; paintGate(still ? 0.3 : ms / 1000); if (!still) requestAnimationFrame(gateTick); };
  gateTick(0); requestAnimationFrame(gateTick);
  $('titlePic').classList.add('on');
  if (!loaded.fresh) $('titleNote').textContent = `${here.name}${lap > 1 ? ` · ${lap}바퀴째` : ''}${met.length ? ` · 만난 사람 ${met.length}명` : ''}`;
  const ready = () => { if (!go.disabled) return; go.disabled = false; go.textContent = loaded.fresh ? '장사 시작' : '이어서 장사하기'; };
  (document.fonts?.ready || Promise.resolve()).then(ready);
  setTimeout(ready, 2500);               // never wait long for a font
  go.addEventListener('click', () => { unlock(); sfx.open(); openGate(); }, { once: true });
}
requestAnimationFrame((now) => { last = now; frame(now); });
// The day's surprises wait until no pop-up is in the way.
const seasonWait = setInterval(() => { if ($('modal').hidden && !$('title')) { clearInterval(seasonWait); season(); } }, 900);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// For looking at the game from the browser console while developing.
window.__bukjeok = {
  get g() { return g; }, C, scene, save, Ads, discover,
  wipe() { wiped = true; localStorage.removeItem(SAVE_KEY); location.reload(); },
  away(seconds) { comeBack(seconds); },
  arrive() { showArrival(); }, ending() { showEpilogue(true); },
  run(seconds) { for (let t = 0; t < seconds; t += 0.05) advance(0.05); refresh(); },     // plays on even in a hidden tab
};
