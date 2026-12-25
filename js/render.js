// 북적 — draws the alley on a canvas: a web of lanes, eight different stalls that grow as they
// are upgraded, walking visitors, the owner, and the weather.
// The look is flat colour with an ink outline, like a printed sticker sheet: no gradients, no glow.
// It only reads the game state; nothing here changes the rules.
import * as C from './core.js';
import { SHOPS } from './shops.js';

export const W = 390, H = 528;
const TAU = Math.PI * 2, CX = W / 2;
const ROW = 104;                    // from one pair of stalls up to the next
const ROAD = H - 34;                // top edge of the big road that runs along the bottom
const SW = 112, SH = 88;            // a stall: its width, and its height above the ground line
const INK = '#1d1a16';
const PAPER = '#fffaf0';
const SIGN = '#ffd21f';
const RED = '#d8342b';
const IRON = '#3b3f48';
// Signboard lettering. 도현체 has one weight, so it is never asked for in bold.
export const DISPLAY = '"Do Hyeon", "Jua", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';

// Each stall's own colours: main, darker, and the wall of the shop it grows into.
const KIND = [
  { a: '#f2681f', b: '#c44d10', wall: '#f6e7c8' }, { a: '#2a62c9', b: '#1c478f', wall: '#e3e9f2' },
  { a: '#d8342b', b: '#a32219', wall: '#fbeee0' }, { a: '#f5b921', b: '#c48d0d', wall: '#fff6dc' },
  { a: '#2f9e6b', b: '#1f744c', wall: '#e9dcc0' }, { a: '#efe6cf', b: '#a8443a', wall: '#f4ead5' },
  { a: '#58b7e0', b: '#2f8bb5', wall: '#f2f8fb' }, { a: '#1f8a8a', b: '#136363', wall: '#f6e7c8' },
];

// One theme per alley, in the order of C.ALLEYS. An alley is told apart at a glance: its ground and
// paving, what falls through its air (`fall`) and lies about (`litter`), the landmark on its island,
// how its gate is dressed (`gate`), what hangs over its lanes (`lamp`), the big set piece in its corner,
// and the things standing in its gaps (`props`: name, row, side, then whatever that thing takes).
const THEMES = [
  { // 달밤: a still navy night, a full moon, fireflies
    id: 'moon', ground: '#1f2937', street: '#565d6b', block: '#646c7b', curb: '#131922', road: '#131922', pool: '255,225,150', tree: '#2f7d5b', planter: '#4a3a2c',
    fall: 'firefly', lamp: { kind: 'bulb', cols: ['#ffe27a'] }, gate: { board: PAPER, text: RED, trim: '#2a62c9', pole: '#8a909b' },
    props: [['crates', 0, 'L'], ['cones', 0, 'R'], ['jars', 1, 'L'], ['vending', 1, 'R'], ['bench', 2, 'L'], ['bike', 2, 'R'], ['stoneLantern', 3, 'L'], ['postbox', 3, 'R']],
  },
  { // 노을: the sky still orange, everyone on the way home
    id: 'dusk', ground: '#7a3f35', street: '#c98f66', block: '#d9a077', curb: '#4d241f', road: '#3a2422', pool: '255,170,90', tree: '#5d8f4a', planter: '#4a3a2c',
    fall: 'bird', wash: 'rgba(255,120,50,.09)', lamp: { kind: 'lantern', cols: ['#ff9a4a', '#ffd21f'] }, gate: { board: INK, text: '#ff9a4a', trim: '#ffd21f', pole: '#5d4a44' },
    props: [['scooter', 0, 'L'], ['cones', 0, 'R'], ['shrub', 1, 'L'], ['phoneBooth', 1, 'R'], ['bench', 2, 'L'], ['bike', 2, 'R', '#d8342b'], ['hydrant', 3, 'L'], ['vending', 3, 'R', '#2a62c9']],
  },
  { // 눈: everything under snow, paths shovelled through it
    id: 'snow', ground: '#b7c7d8', street: '#6d7d93', block: '#7c8ca2', curb: '#eef3f7', road: '#4a586b', pool: '255,225,170', tree: '#2f6b55', planter: '#ffffff', light: true,
    fall: 'snow', litter: ['#ffffff', '#dfe8f0'], roofSnow: true, lamp: { kind: 'fairy', cols: ['#58b7e0', '#ffffff', '#d8342b', '#2f9e6b'] }, gate: { board: '#8a6a48', text: PAPER, trim: '#ffffff', pole: '#6b4f36' },
    props: [['snowman', 0, 'L'], ['snowPile', 0, 'R'], ['sled', 1, 'L'], ['vending', 1, 'R'], ['bench', 2, 'L', false, true], ['snowPile', 2, 'R'], ['firewood', 3, 'L'], ['snowman', 3, 'R', 0.8]],
  },
  { // 벚꽃: a spring lawn, pale pink paving, petals everywhere
    id: 'blossom', ground: '#46614f', street: '#e2cbc4', block: '#efdcd6', curb: '#8a6f6a', road: '#3a3f4a', pool: '255,200,190', tree: '#f6b6c8', planter: '#4a3a2c',
    fall: 'petal', litter: ['#f6b6c8', '#fbd3dd', '#ffffff'], roofBits: ['#f6b6c8', '#fde3ea'], lamp: { kind: 'lantern', cols: ['#f8c1d0', '#fffaf0'] }, gate: { board: '#f8c1d0', text: '#a32219', trim: '#ffffff', pole: '#7a5a3c' },
    props: [['flowerPots', 0, 'L'], ['shrub', 0, 'R', '#e88aa0', '#f6b6c8'], ['picnic', 1, 'L'], ['vending', 1, 'R', '#e88aa0'], ['bench', 2, 'L'], ['bike', 2, 'R', '#e88aa0'], ['flowerPots', 3, 'L', '#f5b921'], ['postbox', 3, 'R']],
  },
  { // 비: wet and dark, lights doubled in the puddles
    id: 'rain', ground: '#17232b', street: '#3f4f58', block: '#4a5b65', curb: '#0d151a', road: '#0d151a', pool: '255,215,150', glow: 0.2, tree: '#2c6e5a', planter: '#27505c',
    fall: 'rain', puddles: true, drip: true, wash: 'rgba(60,120,160,.07)', lamp: { kind: 'bulb', cols: ['#bfe3f5', '#ffe27a'] }, gate: { board: '#2a62c9', text: PAPER, trim: SIGN, pole: '#5d626c' },
    props: [['umbrellaStand', 0, 'L'], ['boots', 0, 'R'], ['frog', 1, 'L'], ['vending', 1, 'R', '#2a62c9'], ['bench', 2, 'L', false], ['bike', 2, 'R', '#2a62c9'], ['hydrant', 3, 'L'], ['umbrellaStand', 3, 'R']],
  },
  { // 바닷가: sand, boardwalks, a lighthouse, gulls
    id: 'sea', ground: '#dcc48f', street: '#b08050', block: '#c0905c', curb: '#7d5a36', road: '#3f4854', pool: '255,220,150', tree: '#3f9a6a', planter: '#58b7e0', light: true,
    fall: 'gull', planks: true, litter: ['#fffaf0', '#f2a08e', '#f4ead5'], lamp: { kind: 'buoy', cols: [RED, PAPER, '#2a62c9'] }, gate: { board: PAPER, text: '#1c478f', trim: '#2a62c9', pole: '#b98a5a' },
    props: [['fishCrates', 0, 'L'], ['buoys', 0, 'R'], ['boat', 1, 'L'], ['gullPost', 1, 'R'], ['lifeRing', 2, 'L'], ['anchor', 2, 'R'], ['buoys', 3, 'L'], ['fishCrates', 3, 'R']],
  },
  { // 단풍: brown earth, ochre paving, red and gold leaves
    id: 'maple', ground: '#4b2f22', street: '#b58a55', block: '#c49a63', curb: '#2b1a12', road: '#2b1a12', pool: '255,200,120', tree: '#e0662a', planter: '#4a3a2c',
    fall: 'leaf', litter: ['#d8342b', '#f2681f', '#f5b921'], roofBits: ['#d8342b', '#f2681f', '#f5b921'], lamp: { kind: 'lantern', cols: [RED, '#f5b921'] }, gate: { board: '#7a2a22', text: SIGN, trim: '#f5b921', pole: '#5a3a28' },
    props: [['leafPile', 0, 'L', true], ['persimmons', 0, 'R'], ['shrub', 1, 'L', '#e0662a', '#f5b921'], ['vending', 1, 'R'], ['bench', 2, 'L'], ['leafPile', 2, 'R'], ['jars', 3, 'L'], ['postbox', 3, 'R']],
  },
  { // 축제: red brick under a deep blue night, flags, balloons, a stage
    id: 'fest', ground: '#1b2a52', street: '#a8483c', block: '#b9574a', curb: '#5c211c', road: '#131b33', pool: '255,215,140', tree: '#2f9e6b', planter: '#4a3a2c',
    fall: 'confetti', flags: true, lamp: { kind: 'bulb', cols: [RED, SIGN, '#58b7e0', '#2f9e6b', PAPER] }, gate: { board: RED, text: SIGN, trim: PAPER, pole: '#f5b921' },
    props: [['balloons', 0, 'L'], ['drum', 0, 'R'], ['goldfish', 1, 'L'], ['lanternStand', 1, 'R'], ['lanternStand', 2, 'L'], ['balloons', 2, 'R'], ['crates', 3, 'L'], ['drum', 3, 'R']],
  },
].map((t, n) => ({ ...t, name: C.ALLEYS[n].name }));
export const themeOf = (alley) => THEMES[(alley - 1) % THEMES.length];

const COATS = ['#d8342b', '#f2681f', '#f5b921', '#2a62c9', '#2f9e6b', '#fffaf0', '#58b7e0', '#e88aa0', '#3c4a63', '#b98a5a'];
const SKINS = ['#ffd9b8', '#f5c9a0', '#e8b48a', '#fbe0c8'];
const HAIRS = ['#1d1a16', '#4a3326', '#2a2a36', '#6b4a2b'];

// ---------- where things are ----------
// A trunk lane winds up from the gate. Every pair of stalls has a junction on it, and a twig runs
// from the junction to each stall's forecourt, where its customers line up along the counter.

const baseY = (d) => H - 112 - d * ROW;
// Where the middle of a stall's front meets the ground. Left stalls sit a little higher than right ones.
function anchor(i) {
  const left = C.sideOf(i) === 0;
  return { x: left ? 62 : W - 62, y: baseY(C.rowOf(i)) + (left ? -7 : 7), left };
}
export function stallBox(i) {
  const a = anchor(i);
  return { x: a.x - SW / 2, y: a.y - SH, w: SW, h: SH + 14, left: a.left };
}
const JUNC = [0, 1, 2, 3].map((d) => ({ x: CX + (d % 2 ? 10 : -10), y: baseY(d) + 22 }));
const ISLE = { x: CX, y: (JUNC[1].y + JUNC[2].y) / 2 };      // the trunk splits in two round a planted island
const twigEnd = (i) => { const a = anchor(i); return { x: a.x + (a.left ? 1 : -1) * (SW / 2), y: a.y + 7 }; };
// Where the k-th customer stands: the first at the trunk end of the counter, the rest outward.
function queueSpot(i, k, places) {
  const a = anchor(i), gap = Math.min(11, 96 / Math.max(1, places - 1));
  return { x: a.x + (a.left ? 1 : -1) * (48 - k * gap), y: a.y + 9 + (k % 2) * 3 };
}
// The trunk from one depth to another (-1 is the gate), as points to walk through.
function trunk(from, to, lane, alt) {
  const pts = [], step = to >= from ? 1 : -1;
  for (let d = from; ; d += step) {
    pts.push(d < 0 ? [CX + lane, ROAD - 8] : [JUNC[d].x + lane, JUNC[d].y]);
    if (d === to) break;
    if (Math.min(d, d + step) === 1) pts.push([ISLE.x + (alt ? 21 : -21), ISLE.y]);      // one side of the island or the other
  }
  return pts;
}
// The ways in and out: up from the bottom, or along the big road from either side.
const DOORS = [[CX, H + 20], [CX, H + 20], [-16, ROAD + 7], [W + 16, ROAD + 7]];
const BUS = { x: 16, y: ROAD - 9, w: 92, h: 40 };
const TALE = { x: 150, y: ROAD - 60 };           // where the alley's own person stands
const SIDE_AT = [{ x: 119, y: ROAD - 49 }, { x: 262, y: ROAD - 64 }];      // and its two neighbours
const GIFT = [[178, ROAD - 76], [232, ROAD - 78], [196, ROAD - 92], [214, ROAD - 100]];      // where a bundle may be left, just inside the gate
const HOME = { x: CX + 98, y: ROAD - 6 };          // where the owner stands when not helping at a stall

// ---------- drawing helpers: every shape is a flat fill with an ink line ----------

function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
// Fills the current path and, unless lw is 0, outlines it.
function paint(c, fill, lw = 1.4) {
  c.fillStyle = fill; c.fill();
  if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); }
}
const box = (c, x, y, w, h, r, fill, lw) => { rr(c, x, y, w, h, r); paint(c, fill, lw); };
const disc = (c, x, y, r, fill, lw) => { c.beginPath(); c.arc(x, y, r, 0, TAU); paint(c, fill, lw); };
const ell = (c, x, y, rx, ry, fill, lw, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); paint(c, fill, lw); };
function label(c, text, x, y, size, color) {
  c.font = `${size}px ${DISPLAY}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = color; c.fillText(text, x, y);
}

// ---------- the eight foods, each drawn around (0, 0) in a box of about 40 ----------

const FOOD = [
  (c) => { // 붕어빵
    c.beginPath(); c.moveTo(8, 0); c.lineTo(19, -9); c.lineTo(16, 0); c.lineTo(19, 9); c.closePath(); paint(c, '#d98a35', 1.3);
    ell(c, -3, 0, 14, 9, '#eeb055', 1.3);
    c.strokeStyle = INK; c.lineWidth = 1.1; c.lineCap = 'round';
    for (const x of [-5, 1, 7]) { c.beginPath(); c.arc(x - 5, 0, 6, -0.7, 0.7); c.stroke(); }
    disc(c, -11.5, -2, 1.5, INK, 0);
  },
  (c) => { // 어묵
    c.lineCap = 'round'; c.lineJoin = 'round';
    const stick = () => { c.beginPath(); c.moveTo(-3, 17); c.lineTo(3, -18); c.stroke(); };
    const cake = () => { c.beginPath(); c.moveTo(-9, 9); c.lineTo(9, 5); c.lineTo(-7, -1); c.lineTo(10, -6); c.lineTo(-5, -12); c.stroke(); };
    c.strokeStyle = INK; c.lineWidth = 4.6; stick();
    c.strokeStyle = '#d9b98a'; c.lineWidth = 2.2; stick();
    c.strokeStyle = INK; c.lineWidth = 10.6; cake();
    c.strokeStyle = '#eec88f'; c.lineWidth = 8; cake();
  },
  (c) => { // 떡볶이
    box(c, -9, 10, 18, 5, 2, '#d9d2c2', 1.2);
    box(c, -16, -3, 32, 15, 7, PAPER, 1.3);
    ell(c, 0, -3, 15, 6.5, RED, 1.3);
    for (const [x, y, r] of [[-7, -4, 0.5], [1, -6, -0.4], [6, -2, 0.3], [-2, -1, -0.2]]) { c.save(); c.translate(x, y); c.rotate(r); box(c, -5, -2.2, 10, 4.4, 2.2, PAPER, 0.8); c.restore(); }
    disc(c, 3, -4, 1.3, '#4fae4f', 0); disc(c, -5, -1, 1.2, '#4fae4f', 0);
  },
  (c) => { // 호떡
    c.save(); c.rotate(-0.12); box(c, -15, -2, 30, 18, 2, PAPER, 1.2); c.restore();
    ell(c, 0, -3, 14, 12.5, '#e8a94c', 1.3);
    disc(c, -4, -6, 2.2, '#b06a22', 0); disc(c, 3, -2, 2.6, '#b06a22', 0); disc(c, -2, 2, 1.6, '#b06a22', 0); disc(c, 5, -9, 1.4, '#b06a22', 0);
  },
  (c) => { // 닭꼬치
    c.save(); c.rotate(-0.6);
    c.lineCap = 'round';
    c.strokeStyle = INK; c.lineWidth = 4.2; c.beginPath(); c.moveTo(-20, 0); c.lineTo(20, 0); c.stroke();
    c.strokeStyle = '#d9b98a'; c.lineWidth = 2; c.beginPath(); c.moveTo(-20, 0); c.lineTo(20, 0); c.stroke();
    ['m', 'g', 'm', 'g', 'm'].forEach((kind, n) => {
      if (kind === 'g') box(c, -15 + n * 6.4, -3.4, 5.6, 6.8, 2, '#7fbf5a', 1);
      else box(c, -15 + n * 6.4, -5.5, 5.6, 11, 2.4, '#b5622a', 1);
    });
    c.restore();
  },
  (c) => { // 만두
    ell(c, 0, 3, 17, 11, '#b98a4d', 1.3);
    ell(c, 0, 0, 17, 10, '#d9ad6c', 1.3);
    ell(c, 0, 0, 13.5, 7.5, '#8a6233', 1);
    for (const [x, y] of [[-6, 0], [5, -1], [-1, -5]]) ell(c, x, y, 5.4, 4, PAPER, 1);
    c.strokeStyle = INK; c.lineWidth = 0.8; c.lineCap = 'round';
    for (const [x, y] of [[-6, 0], [5, -1], [-1, -5]]) { c.beginPath(); c.arc(x, y + 1.5, 3.2, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); }
  },
  (c) => { // 팥빙수
    box(c, -9, 12, 18, 4, 1.7, '#8cc6e4', 1.2);
    c.beginPath(); c.moveTo(-15, -1); c.lineTo(15, -1); c.lineTo(8, 14); c.lineTo(-8, 14); c.closePath(); paint(c, '#bfe3f5', 1.3);
    const ice = [[0, -3, 14, 9], [-4, -8, 8, 6], [5, -8, 7, 5.5]];
    c.strokeStyle = INK; c.lineWidth = 2.6;
    for (const [x, y, rx, ry] of ice) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.stroke(); }
    for (const [x, y, rx, ry] of ice) ell(c, x, y, rx, ry, '#ffffff', 0);
    ell(c, 1, -11, 7.5, 4.5, '#8c3b3b', 1.1);
    disc(c, 8, -4, 2.3, SIGN, 0.9); disc(c, -8, -3, 2.3, '#e88aa0', 0.9);
  },
  (c) => { // 통닭
    ell(c, -13, 6, 5.5, 4, '#c97a2b', 1.2, 0.5); ell(c, 13, 6, 5.5, 4, '#c97a2b', 1.2, -0.5);
    box(c, -19.5, 8, 4, 4, 2, PAPER, 0.9); box(c, 15.5, 8, 4, 4, 2, PAPER, 0.9);
    ell(c, 0, 1, 15, 11, '#d98a35', 1.3);
    c.strokeStyle = '#b5651f'; c.lineWidth = 1.4; c.lineCap = 'round';
    c.beginPath(); c.arc(-3, 0, 7, -1.9, -0.9); c.stroke();
    ell(c, -9, 13, 4, 1.8, '#4fae4f', 0, 0.2); ell(c, 8, 13.5, 4, 1.8, '#4fae4f', 0, -0.2);
  },
];

// ---------- the owner ----------

// 붕 사장님, standing on (0, 0), facing right and about 44 tall. The same drawing is used small
// in the alley and large in the pop-ups, so it keeps the details a portrait needs.
function drawOwner(c, { mood = 'smile', horn = false, wave = false, step = 0, gold = false, t = 0 } = {}) {
  const NAVY = '#27406e', SKIN = '#f8cfa8', HAIR = '#2b211c', scarf = gold ? SIGN : RED;
  // legs, one lifted when walking
  box(c, -5.6, -8 - Math.max(0, step) * 2, 4.6, 8, 1.6, '#3b4250', 1.1);
  box(c, 1, -8 - Math.max(0, -step) * 2, 4.6, 8, 1.6, '#3b4250', 1.1);
  // the arm behind
  box(c, -11.6, -22, 4.6, 11.5, 2.3, NAVY, 1.1); disc(c, -9.3, -10.4, 2.2, SKIN, 1);
  // body, apron, pocket
  box(c, -8.6, -24, 17.2, 18.5, 6, NAVY, 1.3);
  c.beginPath(); c.moveTo(-5.2, -20); c.lineTo(5.2, -20); c.lineTo(7.2, -5.8); c.lineTo(-7.2, -5.8); c.closePath(); paint(c, RED, 1.1);
  box(c, -3.4, -13.4, 6.8, 4.6, 1.2, SIGN, 0.9);
  // head: bun, face, fringe, and the headscarf knotted at the side
  disc(c, 0, -40.6, 3.4, HAIR, 1.1);
  disc(c, 0, -30.5, 9, SKIN, 1.3);
  c.beginPath(); c.arc(0, -30.5, 9, Math.PI * 1.12, Math.PI * 1.88); c.closePath(); paint(c, HAIR, 1.1);
  c.beginPath(); c.moveTo(7, -36.6); c.lineTo(12.8, -39.6); c.lineTo(11.6, -33.4); c.closePath(); paint(c, scarf, 1.1);
  c.beginPath(); c.arc(0, -30.5, 9.2, Math.PI * 1.2, Math.PI * 1.8); c.closePath(); paint(c, scarf, 1.2);
  for (const x of [-3.6, 0.4, 4.2]) disc(c, x, -37.7 + Math.abs(x) * 0.18, 0.8, gold ? RED : PAPER, 0);
  // face
  c.fillStyle = '#f2a08e'; c.beginPath(); c.arc(-5.4, -27, 1.8, 0, TAU); c.arc(5.4, -27, 1.8, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = 1.1; c.lineCap = 'round';
  if (mood === 'cheer') {
    for (const x of [-3.2, 3.2]) { c.beginPath(); c.arc(x, -29.2, 1.7, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
    c.beginPath(); c.arc(0, -27.6, 2.9, 0, Math.PI); c.closePath(); paint(c, '#8c2f25', 1);
  } else {
    disc(c, -3.2, -30, 1.05, INK, 0); disc(c, 3.2, -30, 1.05, INK, 0);
    c.strokeStyle = INK; c.lineWidth = 1.1;
    c.beginPath(); c.arc(0, -28, mood === 'moved' ? 2 : 2.6, Math.PI * 0.14, Math.PI * 0.86); c.stroke();
    if (mood === 'moved') { ell(c, -3.4, -27.2, 0.95, 1.6, '#7cc4ea', 0.6); ell(c, 3.4, -27.2, 0.95, 1.6, '#7cc4ea', 0.6); }
  }
  // the arm in front: holding the megaphone, waving, or at rest
  if (horn) {
    c.beginPath(); c.moveTo(9.6, -29); c.lineTo(9.6, -26); c.lineTo(20.6, -22.4); c.lineTo(20.6, -33); c.closePath(); paint(c, SIGN, 1.2);
    box(c, 20, -34, 2.6, 12.6, 1.2, RED, 1.1);
    c.save(); c.translate(8.2, -20.6); c.rotate(-2.05); box(c, -2.3, 0, 4.6, 8.5, 2.3, NAVY, 1.1); c.restore();
    disc(c, 15.2, -25.2, 2.3, SKIN, 1);
  } else if (wave) {
    c.save(); c.translate(8.4, -21.4); c.rotate(-2.6 + Math.sin(t * 12) * 0.35);
    box(c, -2.3, 0, 4.6, 11, 2.3, NAVY, 1.1); disc(c, 0, 12, 2.3, SKIN, 1);
    c.restore();
  } else {
    box(c, 7, -22, 4.6, 11.5, 2.3, NAVY, 1.1); disc(c, 9.3, -10.4, 2.2, SKIN, 1);
  }
}

// A head-and-shoulders portrait for the pop-ups. mood: smile, cheer or moved.
const ownerCache = new Map();
export function ownerURL(mood = 'smile', gold = false) {
  const key = `${mood}:${gold}`;
  if (!ownerCache.has(key)) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 176;
    const c = cv.getContext('2d');
    c.translate(84, 238); c.scale(4.3, 4.3);
    drawOwner(c, { mood, gold, wave: mood === 'cheer', t: 0.05 });
    ownerCache.set(key, cv.toDataURL());
  }
  return ownerCache.get(key);
}

const iconCache = new Map();
export function iconURL(i, alleyId = 'moon') {
  const key = alleyId + i;
  if (!iconCache.has(key)) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 96;
    const c = cv.getContext('2d');
    c.translate(48, 50); c.scale(1.95, 1.95);
    dishOf(alleyId, i)(c);
    iconCache.set(key, cv.toDataURL());
  }
  return iconCache.get(key);
}

// ---------- the stalls: eight kinds, each its own little building ----------

function poly(c, pts, fill, lw) {
  c.beginPath();
  pts.forEach(([x, y], n) => (n ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath(); paint(c, fill, lw);
}
// Steam or smoke: soft blobs that rise and thin out.
function puff(c, x, y, t, n = 3) {
  for (let k = 0; k < n; k++) {
    const f = (t * 0.55 + k / n) % 1;
    c.globalAlpha = 0.5 * (1 - f);
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + Math.sin((f + k) * 5) * 3, y - f * 16, 2.2 + f * 3, 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}

// What each stall cooks with, drawn standing on the counter at (0, 0). It moves while there are customers.
const GEAR = [
  (c, t, busy) => { // 붕어빵: an iron mould, one bun flipping
    box(c, -15, -8, 30, 8, 2, IRON, 1.2);
    c.fillStyle = '#5a606b'; c.fillRect(-13, -6.5, 26, 1.4);
    for (let k = 0; k < 3; k++) {
      const up = busy && k === Math.floor(t * 2) % 3 ? 3.5 : 0;
      ell(c, -9 + k * 9, -8.5 - up, 3.8, 2.4, '#eeb055', 0.9);
      c.beginPath(); c.moveTo(-5.6 + k * 9, -8.5 - up); c.lineTo(-3.4 + k * 9, -10.3 - up); c.lineTo(-3.4 + k * 9, -6.7 - up); c.closePath(); paint(c, '#d98a35', 0.7);
    }
  },
  (c, t) => { // 어묵: skewers standing in a pot of broth
    c.lineCap = 'round';
    for (const x of [-8, -3, 2.5, 7.5]) {
      c.strokeStyle = '#d9b98a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, -8); c.lineTo(x + 1, -25); c.stroke();
      c.strokeStyle = INK; c.lineWidth = 5.4; c.beginPath(); c.moveTo(x + 0.4, -13); c.lineTo(x + 0.9, -20); c.stroke();
      c.strokeStyle = '#eec88f'; c.lineWidth = 3.6; c.beginPath(); c.moveTo(x + 0.4, -13); c.lineTo(x + 0.9, -20); c.stroke();
    }
    box(c, -14, -11, 28, 11, 3, '#c9ced6', 1.2);
    c.fillStyle = '#aab0ba'; c.fillRect(-12, -4.5, 24, 1.3);
    ell(c, 0, -11, 13, 2.8, '#e8c27a', 1);
    puff(c, 0, -24, t);
  },
  (c, t, busy) => { // 떡볶이: a wide red pan and a ladle going round
    ell(c, 0, -5, 17, 6.8, IRON, 1.2); ell(c, 0, -6.2, 14.2, 4.9, RED, 0.9);
    for (const [x, y, w] of [[-8, -6.5, 6], [-1, -8.4, 6], [6, -5.8, 6], [-2, -4.6, 5], [9, -7.6, 4]]) box(c, x - w / 2, y - 1.2, w, 2.4, 1.2, PAPER, 0.6);
    disc(c, 3, -6.6, 1, '#4fae4f', 0); disc(c, -5, -4.8, 1, '#4fae4f', 0);
    const a = busy ? t * 5 : 0.6, lx = Math.cos(a) * 6, ly = -6 + Math.sin(a) * 2;
    c.strokeStyle = INK; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + 5, -21); c.stroke();
    if (busy) puff(c, -4, -12, t, 2);
  },
  (c, t, busy) => { // 호떡: a griddle, and the press coming down
    box(c, -16, -6, 32, 6, 2, IRON, 1.2);
    for (const x of [-10, 0, 10]) { ell(c, x, -6.6, 4.4, 2.1, '#e8a94c', 0.9); disc(c, x - 1, -6.9, 0.8, '#b06a22', 0); }
    const y = busy ? -15 + Math.abs(Math.sin(t * 6)) * 6.4 : -16;
    box(c, -1, y - 8, 2.2, 8, 1, '#8a6a48', 0.8); box(c, -5, y, 10, 3, 1, '#c9ced6', 1);
  },
  (c, t, busy) => { // 닭꼬치: skewers over glowing charcoal
    box(c, -16, -8, 32, 8, 2, IRON, 1.2);
    c.fillStyle = busy && Math.sin(t * 20) > 0 ? '#ffb347' : '#f2681f'; c.fillRect(-13.5, -6.4, 27, 2.4);
    for (const x of [-10, -3.5, 3, 9.5]) {
      c.fillStyle = '#d9b98a'; c.fillRect(x - 0.6, -20, 1.2, 12);
      box(c, x - 2, -16.5, 4, 3.4, 1.2, '#b5622a', 0.8); box(c, x - 1.7, -13, 3.4, 2.4, 1, '#7fbf5a', 0.7); box(c, x - 2, -10.5, 4, 3.2, 1.2, '#b5622a', 0.8);
    }
    puff(c, 5, -20, t, 2);
  },
  (c, t) => { // 만두: bamboo steamers stacked high
    for (let k = 0; k < 3; k++) {
      box(c, -13, -8 - k * 7, 26, 7, 2, k % 2 ? '#c99a58' : '#d9ad6c', 1.1);
      c.fillStyle = '#a87a3e'; c.fillRect(-11, -5 - k * 7, 22, 1);
    }
    ell(c, 0, -22.5, 13, 3, '#e9c98a', 1); disc(c, 0, -24.8, 1.7, '#8a6233', 0);
    puff(c, 0, -27, t);
  },
  (c, t, busy) => { // 팥빙수: an ice shaver over a heaped bowl
    box(c, -9, -27, 18, 13, 2, '#58b7e0', 1.2);
    c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-6.5, -24.5, 5, 8);
    c.save(); c.translate(11.5, -20.5); c.rotate(busy ? t * 7 : 0.4);
    c.strokeStyle = INK; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-4, 0); c.lineTo(4, 0); c.moveTo(0, -4); c.lineTo(0, 4); c.stroke();
    c.restore();
    box(c, -1.6, -14, 3.2, 3.4, 0.5, '#c9ced6', 0.8);
    c.beginPath(); c.arc(0, -5, 7.4, Math.PI, 0); c.closePath(); paint(c, '#ffffff', 1);
    c.beginPath(); c.moveTo(-9.5, -5); c.lineTo(9.5, -5); c.lineTo(5.5, 0); c.lineTo(-5.5, 0); c.closePath(); paint(c, '#bfe3f5', 1.1);
    ell(c, 0, -10.6, 3.6, 1.9, '#8c3b3b', 0.7); disc(c, 3.6, -7.8, 1.1, SIGN, 0); disc(c, -3.6, -7.6, 1.1, '#e88aa0', 0);
  },
  (c, t) => { // 통닭: a glowing rotisserie, the birds going round
    box(c, -15, -27, 30, 27, 2.5, IRON, 1.2);
    box(c, -12, -24, 24, 19, 1.5, '#f5b921', 0.9);
    c.save(); c.beginPath(); c.rect(-12, -24, 24, 19); c.clip();
    c.fillStyle = '#ffd96b'; c.fillRect(-12, -24, 24, 5);
    for (let k = 0; k < 3; k++) { const y = -27 + ((t * 5 + k * 8.4) % 25); ell(c, k % 2 ? 4.4 : -4.4, y, 5.2, 3.5, '#c97a2b', 0.9); }
    c.restore();
    disc(c, -9, -2.6, 1.2, RED, 0); disc(c, -5, -2.6, 1.2, '#7fbf5a', 0);
  },
];

// The roof each stall gets once it is a proper shop. Eaves at y = -56, nothing above -80.
const ROOF = [
  (c, k) => { // 붕어빵: a tiled gable
    poly(c, [[-58, -55], [-42, -76], [42, -76], [58, -55]], k.a, 1.5);
    c.strokeStyle = k.b; c.lineWidth = 1.2;
    for (const [y, x] of [[-69, 46], [-62, 51.5]]) { c.beginPath(); c.moveTo(-x, y); c.lineTo(x, y); c.stroke(); }
    for (let x = -36; x <= 36; x += 12) { c.beginPath(); c.moveTo(x, -75); c.lineTo(x * 1.18, -57); c.stroke(); }
    box(c, -44, -79, 88, 4.5, 2, k.b, 1.2);
  },
  (c, k) => { // 어묵: a flat roof over a split curtain
    box(c, -57, -73, 114, 13, 2, k.a, 1.5);
    c.fillStyle = k.b; c.fillRect(-55, -64, 110, 2.4);
    for (let n = 0; n < 5; n++) {
      box(c, -51 + n * 20.6, -60, 19, 14, 1, n % 2 ? PAPER : k.b, 1.1);
      disc(c, -41.5 + n * 20.6, -53, 2.6, n % 2 ? k.a : PAPER, 0);
    }
  },
  (c, k) => { // 떡볶이: a striped awning with a scalloped edge
    for (let n = 0; n < 8; n++) { const x0 = -52 + n * 13, x1 = x0 + 13; poly(c, [[x0, -76], [x1, -76], [x1 * 1.1, -56], [x0 * 1.1, -56]], n % 2 ? PAPER : k.a, 1); }
    for (let n = 0; n < 8; n++) { c.beginPath(); c.arc(-50.05 + n * 14.3, -56, 7.15, 0, Math.PI); c.closePath(); paint(c, n % 2 ? PAPER : k.a, 1); }
    box(c, -53, -78.5, 106, 3.6, 1.5, k.b, 1.1);
  },
  (c, k) => { // 호떡: a round roof
    c.beginPath(); c.moveTo(-57, -55); c.bezierCurveTo(-52, -85, 52, -85, 57, -55); c.closePath(); paint(c, k.a, 1.5);
    c.strokeStyle = k.b; c.lineWidth = 1.2;
    for (const x of [-34, -17, 0, 17, 34]) { c.beginPath(); c.moveTo(x * 0.72, -76 + Math.abs(x) * 0.16); c.lineTo(x * 1.2, -57); c.stroke(); }
    box(c, -58, -58.5, 116, 5, 2, k.b, 1.2);
  },
  (c, k, t) => { // 닭꼬치: a steep roof with a smoking chimney
    box(c, 28, -86, 11, 18, 1.5, '#8a6a48', 1.2); box(c, 26.5, -88, 14, 4, 1.5, '#6b4f36', 1.1);
    puff(c, 33.5, -90, t, 2);
    poly(c, [[-58, -55], [-30, -77], [30, -77], [58, -55]], k.a, 1.5);
    poly(c, [[-58, -55], [-30, -77], [-18, -77], [-43, -55]], k.b, 1);
    c.strokeStyle = k.b; c.lineWidth = 1.1; for (const y of [-70, -63]) { c.beginPath(); c.moveTo(-16, y); c.lineTo(30 + (y + 77) * 1.27, y); c.stroke(); }
  },
  (c, k) => { // 만두: a tiled roof with upturned eaves
    c.beginPath(); c.moveTo(-61, -61); c.quadraticCurveTo(-50, -58, -40, -76); c.lineTo(40, -76); c.quadraticCurveTo(50, -58, 61, -61); c.lineTo(57, -54); c.lineTo(-57, -54); c.closePath(); paint(c, k.b, 1.5);
    c.strokeStyle = INK; c.lineWidth = 0.8; for (let x = -36; x <= 36; x += 9) { c.beginPath(); c.moveTo(x, -75); c.lineTo(x * 1.28, -55); c.stroke(); }
    box(c, -42, -79.5, 84, 4.6, 2, k.a, 1.2);
    disc(c, -58, -59, 2.6, SIGN, 1); disc(c, 58, -59, 2.6, SIGN, 1);
  },
  (c, k) => { // 팥빙수: an awning hung with icicles
    box(c, -56, -76, 112, 15, 3, k.a, 1.5);
    c.fillStyle = 'rgba(255,255,255,.5)'; for (let n = 0; n < 4; n++) c.fillRect(-45 + n * 26, -75, 12, 13);
    for (let n = 0; n < 9; n++) poly(c, [[-56 + n * 12.45, -61.5], [-43.55 + n * 12.45, -61.5], [-49.8 + n * 12.45, -61.5 + (n % 2 ? 8 : 13)]], '#ffffff', 1);
  },
  (c, k, t) => { // 통닭: a marquee with running lights
    box(c, -57, -78, 114, 22, 3, k.a, 1.5);
    box(c, -51, -73, 102, 12, 2, k.b, 1);
    for (let n = 0; n < 11; n++) disc(c, -50 + n * 10, -67, 2.3, (Math.floor(t * 4) + n) % 3 ? '#ffe27a' : '#9a8a55', 0.8);
  },
];

// ---------- visitors ----------
// A visitor is a couple of dozen outlined shapes and there can be well over a hundred of them, so there are
// 120 looks, each painted once into a sheet (standing, and the two strides of a walk) and stamped from there.
const LOOKS = 120, CELL_W = 26, CELL_H = 46, FOOT_X = 13, FOOT_Y = 43;
const LEGS = ['#3b4250', '#2a3350', '#5a4a3a', '#44506a', '#2b2b33', '#6b6f7a'];
const lookCache = new Map();
function lookOf(n) {
  let L = lookCache.get(n);
  if (!L) {
    const h = Math.imul(n + 7, 2654435761) >>> 0;
    L = {
      coat: COATS[n % COATS.length], skin: SKINS[(h >>> 3) % 4], hair: HAIRS[(h >>> 6) % 4], legs: LEGS[(h >>> 9) % LEGS.length],
      style: (h >>> 12) % 6,                 // short, bobbed, bun, cap, long, grey
      top: (h >>> 15) % 5,                   // plain, striped, padded, open jacket, hooded
      gear: (h >>> 18) % 6,                  // 1 shoulder bag, 2 backpack, 3 glasses, 4 phone in hand
      collar: (h >>> 21) & 1, skirt: ((h >>> 22) & 3) === 0,
      scarf: (h >>> 24) & 1 ? ((h >>> 25) & 1 ? RED : '#2f9e6b') : null,
      extra: COATS[(h >>> 26) % COATS.length], brolly: (h >>> 29) % 4 !== 0, kid: n % 12 === 11,
    };
    lookCache.set(n, L);
  }
  return L;
}
// One visitor standing on (0, 0) and facing right. step: 0 standing, 1 and 2 the two strides.
function paintVisitor(c, L, step, weather) {
  c.save();
  if (L.kid) c.scale(0.8, 0.8);
  const up1 = step === 1 ? 2 : 0, up2 = step === 2 ? 2 : 0, hair = L.style === 5 ? '#c4beb2' : L.hair;
  if (L.style === 4) box(c, -6.2, -26, 12.4, 12.5, 4, hair, 0.9);                           // long hair, down the back
  if (L.gear === 2) box(c, -9, -17.4, 5, 10.4, 2.2, L.extra, 0.9);                          // a backpack
  // legs and shoes
  box(c, -4.2, -6.6 - up1, 3.4, 5.4, 1.2, L.legs, 0.9); box(c, -4.4, -1.9 - up1, 4.6, 1.9, 0.9, '#2b211c', 0);
  box(c, 0.8, -6.6 - up2, 3.4, 5.4, 1.2, L.legs, 0.9); box(c, 0.6, -1.9 - up2, 4.6, 1.9, 0.9, '#2b211c', 0);
  if (L.skirt) poly(c, [[-5.6, -8], [5.6, -8], [6.8, -3.4], [-6.8, -3.4]], L.extra, 0.9);
  // the top: plain, striped, padded, an open jacket or a hood
  box(c, -6, -18, 12, 13.5, 4.6, L.coat, 1.1);
  if (L.top === 1) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-5.3, -14.8, 10.6, 1.5); c.fillRect(-5.3, -11.4, 10.6, 1.5); c.fillRect(-5.3, -8, 10.6, 1.5); }
  else if (L.top === 2) { c.fillStyle = 'rgba(0,0,0,.2)'; for (const y of [-14.8, -11.6, -8.4]) c.fillRect(-5.4, y, 10.8, 0.9); }
  else if (L.top === 3) { c.fillStyle = PAPER; c.fillRect(-1.6, -17.2, 3.2, 12); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-2.1, -17.2, 0.7, 12); c.fillRect(1.4, -17.2, 0.7, 12); }
  else if (L.top === 4) { box(c, -5, -19.4, 10, 4, 2, L.coat, 0.9); c.fillStyle = PAPER; c.fillRect(-1.6, -15.6, 0.8, 4); c.fillRect(0.8, -15.6, 0.8, 4); }
  else { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-5, -9.4, 10, 1.1); }
  if (L.collar && L.top < 3) { c.fillStyle = PAPER; c.beginPath(); c.moveTo(-2.4, -17.6); c.lineTo(0, -14.6); c.lineTo(2.4, -17.6); c.closePath(); c.fill(); }
  if (weather === 'snow' && L.scarf) { box(c, 2, -17, 2.8, 7, 1, L.scarf, 0.7); box(c, -5.6, -18.8, 11.2, 3.4, 1.7, L.scarf, 0.8); }
  if (L.gear === 1) { // a bag across the shoulder
    c.strokeStyle = INK; c.lineWidth = 1.1; c.lineCap = 'round'; c.beginPath(); c.moveTo(-4.4, -17); c.lineTo(4.2, -8.8); c.stroke();
    box(c, 2.2, -9.8, 5.6, 4.8, 1.3, L.extra, 0.9);
  }
  // the near arm and its hand
  if (L.gear === 4) { box(c, 2.6, -16, 3, 6, 1.5, L.coat, 0.9); box(c, 4.6, -15.4, 2.6, 4.4, 0.7, '#22262e', 0.7); c.fillStyle = '#9fd8f5'; c.fillRect(5.1, -14.8, 1.6, 3); disc(c, 4.6, -11, 1.4, L.skin, 0.7); }
  else { box(c, 3.1, -16, 3, 8, 1.5, L.coat, 0.9); disc(c, 4.6, -7.4, 1.4, L.skin, 0.7); }
  // head, hair, face
  disc(c, 0, -22.6, 5.6, L.skin, 1.1);
  if (L.style === 3) { box(c, -5.8, -29, 11.6, 5.4, 2.6, L.extra, 0.9); c.fillStyle = INK; c.fillRect(3.6, -24.6, 5, 1.3); }
  else {
    c.fillStyle = hair; c.beginPath(); c.arc(0, -23.6, 5.9, Math.PI, TAU); c.closePath(); c.fill();
    c.beginPath(); c.arc(-2.6, -23.4, 2.6, 0, Math.PI); c.fill();                                             // a fringe, swept back
    if (L.style === 1 || L.style === 4) { c.fillRect(-6.2, -24, 2.6, 6.4); c.fillRect(3.6, -24, 2.6, 5); }
    if (L.style === 2) disc(c, -0.6, -30.2, 2.7, hair, 0.8);
  }
  c.fillStyle = INK; c.beginPath(); c.arc(0.6, -22, 0.85, 0, TAU); c.arc(3.8, -22, 0.85, 0, TAU); c.fill();
  c.fillStyle = '#f2a08e'; c.beginPath(); c.arc(-1.2, -20.4, 0.95, 0, TAU); c.arc(5, -20.4, 0.75, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = 0.8; c.lineCap = 'round'; c.beginPath(); c.arc(2.2, -20.6, 1.3, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
  if (L.gear === 3) { c.lineWidth = 0.7; c.beginPath(); c.arc(0.6, -22, 1.7, 0, TAU); c.moveTo(5.5, -22); c.arc(3.8, -22, 1.7, 0, TAU); c.moveTo(2.3, -22); c.lineTo(2.1, -22); c.stroke(); }
  if (weather === 'rain' && L.brolly) { // an umbrella in the rain
    c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(1.5, -30); c.lineTo(1.5, -13); c.stroke();
    c.beginPath(); c.arc(1.5, -29, 10, Math.PI, 0); c.closePath(); paint(c, L.extra, 1.1);
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-3, -29); c.lineTo(-1.1, -38); c.moveTo(6, -29); c.lineTo(4.1, -38); c.stroke();
    disc(c, 1.5, -39.2, 0.9, INK, 0);
  }
  c.restore();
}

// ---------- the special visitors ----------
// Painted fresh each frame like the golden ones, standing on (0, 0) and facing right.
function rareLegs(c, step, col, shoe = '#2b211c') {
  const up1 = step === 1 ? 2 : 0, up2 = step === 2 ? 2 : 0;
  box(c, -4.2, -6.6 - up1, 3.4, 5.4, 1.2, col, 0.9); box(c, -4.4, -1.9 - up1, 4.6, 1.9, 0.9, shoe, 0);
  box(c, 0.8, -6.6 - up2, 3.4, 5.4, 1.2, col, 0.9); box(c, 0.6, -1.9 - up2, 4.6, 1.9, 0.9, shoe, 0);
}
const RARE = [
  null,
  (c, step) => { // somebody inside a 붕어빵 costume
    rareLegs(c, step, '#3b4250');
    poly(c, [[-7.5, -8], [-11.5, -3.6], [-4, -5.4]], '#c97a35', 1); poly(c, [[7.5, -8], [11.5, -3.6], [4, -5.4]], '#c97a35', 1);       // the tail, split at the feet
    ell(c, 0, -19, 9, 13.4, '#e8a54b', 1.3);
    c.strokeStyle = '#b9692a'; c.lineWidth = 1; c.lineCap = 'round';
    for (const [sx, sy] of [[-3.5, -15], [2.5, -15], [-0.5, -10.5], [-5, -10.5], [4.5, -10.5]]) { c.beginPath(); c.arc(sx, sy, 2.6, Math.PI * 0.1, Math.PI * 0.9); c.stroke(); }
    disc(c, 3, -25, 2.9, PAPER, 0.9); disc(c, 3.6, -25, 1.3, INK, 0);
    c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.arc(6, -20.4, 2.2, Math.PI * 0.55, Math.PI * 1.25); c.stroke();
    box(c, 6.6, -17, 3, 6.4, 1.5, '#e8a54b', 0.9); box(c, -9.6, -17, 3, 6.4, 1.5, '#e8a54b', 0.9);
  },
  (c, step, t) => { // a dokkaebi, club over the shoulder
    rareLegs(c, step, '#d8574a', '#d8574a');
    box(c, -6, -18, 12, 11, 4.6, '#d8574a', 1.1);
    poly(c, [[-6.4, -10], [6.4, -10], [7.4, -4.6], [3.4, -6], [0, -4], [-3.4, -6], [-7.4, -4.6]], SIGN, 1);
    c.fillStyle = INK; for (const sx of [-4, -0.6, 2.8]) c.fillRect(sx, -9.4, 1.3, 3);
    c.save(); c.translate(4.6, -11); c.rotate(-0.5 + Math.sin(t * 3) * 0.12);
    box(c, -1.1, -4, 2.2, 6, 1, '#7a5a3c', 0.8); box(c, -2.7, -18, 5.4, 14.6, 2.6, '#9a7448', 1.1);
    c.fillStyle = PAPER; for (const [sx, sy] of [[-1.3, -15], [1.3, -12], [-1.3, -9], [1.3, -6.6]]) { c.beginPath(); c.arc(sx, sy, 0.9, 0, TAU); c.fill(); }
    c.restore();
    disc(c, 4.6, -9.4, 1.5, '#d8574a', 0.7);
    poly(c, [[-3.6, -27], [-2.2, -32.4], [-0.6, -27.4]], PAPER, 0.8); poly(c, [[1.4, -27.4], [3.2, -32.4], [4.4, -27]], PAPER, 0.8);
    disc(c, 0, -22.6, 5.8, '#d8574a', 1.1);
    c.fillStyle = '#3c2a1e'; c.beginPath(); c.arc(0, -24, 5.9, Math.PI * 1.1, Math.PI * 1.9); c.closePath(); c.fill();
    disc(c, 0.8, -22, 1.5, PAPER, 0.6); disc(c, 4, -22, 1.4, PAPER, 0.6); disc(c, 1.2, -22, 0.7, INK, 0); disc(c, 4.2, -22, 0.7, INK, 0);
    c.strokeStyle = INK; c.lineWidth = 0.9; c.beginPath(); c.arc(2.4, -19.6, 2, Math.PI * 0.1, Math.PI * 0.9); c.stroke();
    poly(c, [[0.8, -18.6], [1.8, -18.6], [1.3, -16.6]], PAPER, 0.5);
  },
  (c, step, t) => { // filming every bite
    paintVisitor(c, { kid: false, style: 2, hair: '#c8402f', gear: 0, extra: '#58b7e0', legs: '#2b2b33', skirt: false, coat: PAPER, top: 1, collar: false, scarf: null, skin: SKINS[0], brolly: false }, step, '');
    stick(c, 4.6, -8, 12, -27, '#9aa0aa', 1.1);
    box(c, 8.6, -37, 7.4, 11, 1.4, '#22262e', 1); c.fillStyle = '#9fd8f5'; c.fillRect(9.6, -35.8, 5.4, 8.2);
    if (Math.sin(t * 6) > 0) disc(c, 14, -34.6, 1, RED, 0);
    c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.arc(0, -23.4, 6.6, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    box(c, -7.6, -24.6, 2.6, 4.6, 1.2, RED, 0.7);
  },
  (c, step) => { // the king, out to see how his people eat
    rareLegs(c, step, '#3b4250');
    poly(c, [[-6.6, -18], [6.6, -18], [8, -3], [-8, -3]], RED, 1.2);
    disc(c, 0, -12.4, 3.3, SIGN, 0.9); c.strokeStyle = '#b9692a'; c.lineWidth = 0.8; c.beginPath(); c.arc(0, -12.4, 1.7, 0, TAU); c.stroke();
    c.fillStyle = INK; c.fillRect(-7.2, -7.8, 14.4, 1.5); c.fillStyle = SIGN; c.fillRect(-1.5, -8.2, 3, 2.3);
    box(c, 3.6, -16.4, 3.4, 8.6, 1.6, RED, 0.9); disc(c, 5.3, -7.4, 1.4, SKINS[1], 0.7);
    box(c, -3.6, -33.6, 2.8, 4.4, 1.4, INK, 0); box(c, 0.8, -33.6, 2.8, 4.4, 1.4, INK, 0);       // the two wings of the hat
    disc(c, 0, -22.6, 5.6, SKINS[1], 1.1);
    box(c, -5.9, -29.6, 11.8, 5.6, 2, INK, 0);
    c.fillStyle = '#3c2a1e'; c.beginPath(); c.moveTo(0.4, -19); c.lineTo(4.6, -19); c.lineTo(2.5, -15.4); c.closePath(); c.fill();
    c.fillStyle = INK; c.beginPath(); c.arc(0.6, -22, 0.85, 0, TAU); c.arc(3.8, -22, 0.85, 0, TAU); c.fill();
  },
  (c, step, t) => { // a tourist from very far away
    rareLegs(c, step, '#c9d2dc', '#7b808a');
    box(c, -4.6, -17, 9.2, 11.4, 3.6, '#c9d2dc', 1.1); c.fillStyle = '#58b7e0'; c.fillRect(-1.4, -14, 2.8, 2.8);
    box(c, 3, -15.4, 2.6, 7.4, 1.3, '#c9d2dc', 0.9); box(c, 3.6, -10, 5, 3.8, 0.8, '#22262e', 0.7); disc(c, 6.1, -8.1, 1.1, '#9fd8f5', 0);
    stick(c, -1.6, -29, -3.4, -35 + Math.sin(t * 5) * 0.6, '#7ed957', 0.9); disc(c, -3.4, -35.6 + Math.sin(t * 5) * 0.6, 1.5, SIGN, 0.7);
    ell(c, 0, -23, 7.6, 6.6, '#7ed957', 1.2);
    c.save(); c.translate(-0.4, -22.6); c.rotate(0.35); c.beginPath(); c.ellipse(0, 0, 1.6, 2.7, 0, 0, TAU); c.fillStyle = INK; c.fill(); c.restore();
    c.save(); c.translate(4.2, -22.6); c.rotate(-0.35); c.beginPath(); c.ellipse(0, 0, 1.5, 2.6, 0, 0, TAU); c.fillStyle = INK; c.fill(); c.restore();
    c.strokeStyle = INK; c.lineWidth = 0.8; c.beginPath(); c.arc(2, -19.4, 1.2, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
  },
  (c, step) => { // Santa, on a break from his rounds
    box(c, -11, -19, 7, 13, 3.4, '#b98a5a', 1.1); c.strokeStyle = INK; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-7.4, -19); c.lineTo(-5.4, -21.4); c.stroke();
    rareLegs(c, step, RED, INK);
    box(c, -6.4, -18.4, 12.8, 13.6, 4.6, RED, 1.2);
    c.fillStyle = '#ffffff'; c.fillRect(-1.1, -17.6, 2.2, 12); c.fillRect(-5.8, -7.4, 11.6, 2.2);
    c.fillStyle = INK; c.fillRect(-5.8, -11.4, 11.6, 2); c.fillStyle = SIGN; c.fillRect(-1.6, -11.8, 3.2, 2.8);
    box(c, 3.2, -16, 3.2, 8, 1.6, RED, 0.9); disc(c, 4.8, -7.4, 1.5, '#ffffff', 0.7);
    disc(c, 0, -22.6, 5.6, SKINS[0], 1.1);
    c.beginPath(); c.arc(1, -20.6, 5.4, -0.1, Math.PI * 1.02); c.closePath(); paint(c, '#ffffff', 1);
    c.fillStyle = INK; c.beginPath(); c.arc(0.6, -23, 0.85, 0, TAU); c.arc(3.8, -23, 0.85, 0, TAU); c.fill(); disc(c, 2.4, -21.4, 1, '#f2a08e', 0);
    poly(c, [[-5.6, -26.4], [5.6, -26.4], [-4.6, -35.6]], RED, 1.1); box(c, -6.4, -28.2, 12.8, 3.4, 1.7, '#ffffff', 0.9); disc(c, -5, -36, 2, '#ffffff', 0.8);
  },
];

// ---------- the people of the stories ----------
// Drawn to the owner's proportions, standing on (0, 0) and facing the viewer.
function folkFace(c, mood) {
  c.fillStyle = '#f2a08e'; c.beginPath(); c.arc(-5.4, -27, 1.8, 0, TAU); c.arc(5.4, -27, 1.8, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = 1.1; c.lineCap = 'round';
  if (mood === 'joy') {
    for (const x of [-3.2, 3.2]) { c.beginPath(); c.arc(x, -29.2, 1.7, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
    c.beginPath(); c.arc(0, -27.6, 2.9, 0, Math.PI); c.closePath(); paint(c, '#8c2f25', 1);
  } else if (mood === 'sad') {
    disc(c, -3.2, -29.6, 1.05, INK, 0); disc(c, 3.2, -29.6, 1.05, INK, 0);
    c.strokeStyle = INK; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(-5.4, -32); c.lineTo(-2, -33.2); c.moveTo(5.4, -32); c.lineTo(2, -33.2); c.stroke();
    c.beginPath(); c.arc(0, -24.4, 2.4, Math.PI * 1.18, Math.PI * 1.82); c.stroke();
  } else {
    disc(c, -3.2, -30, 1.05, INK, 0); disc(c, 3.2, -30, 1.05, INK, 0);
    c.strokeStyle = INK; c.lineWidth = 1.1; c.beginPath(); c.arc(0, -28, 2.6, Math.PI * 0.14, Math.PI * 0.86); c.stroke();
  }
}
const hairTop = (c, col, a = 1.1, b = 1.9) => { c.beginPath(); c.arc(0, -30.5, 9.1, Math.PI * a, Math.PI * b); c.closePath(); paint(c, col, 1.1); };
const beard = (c) => { c.beginPath(); c.arc(0, -27.4, 6.8, Math.PI * 0.08, Math.PI * 0.92); c.closePath(); paint(c, '#ffffff', 1); };
const shirtV = (c, w = 3.4, d = 7) => poly(c, [[-w, -24], [w, -24], [0, -24 + d]], PAPER, 0.9);
const FOLK = {
  moon: { // 하늘: school blazer, bob, round glasses, a backpack
    size: 0.94, coat: '#27406e', legs: '#6b7280', shoes: PAPER,
    back: (c) => box(c, -11, -23, 22, 15, 4, '#f2681f', 1.2),
    hairBack: (c) => box(c, -10.4, -40, 20.8, 17.4, 8, '#2b211c', 1.2),
    hair: (c) => hairTop(c, '#2b211c', 1.06, 1.94),
    front: (c) => { shirtV(c); poly(c, [[-1.5, -22], [1.5, -22], [0, -16.4]], RED, 0.8); disc(c, 5, -17, 1.2, SIGN, 0.6); },
    face: (c) => { c.strokeStyle = INK; c.lineWidth = 0.9; c.beginPath(); c.arc(-3.3, -29.8, 2.7, 0, TAU); c.moveTo(6, -29.8); c.arc(3.3, -29.8, 2.7, 0, TAU); c.moveTo(-0.6, -29.8); c.lineTo(0.6, -29.8); c.stroke(); },
  },
  dusk: { // 김 대리: a grey suit, the tie pulled loose, a briefcase
    coat: '#6b7280', legs: '#4b5563', shoes: '#2b211c',
    hair: (c) => hairTop(c, '#2b211c', 1.08, 1.92),
    front: (c) => { shirtV(c, 4.2, 8.6); poly(c, [[-1.3, -22], [1.9, -21.6], [3, -12], [1, -9.4], [-0.6, -12]], RED, 0.9); },
    face: (c, mood) => { if (mood !== 'joy') { c.strokeStyle = 'rgba(29,26,22,.5)'; c.lineWidth = 0.8; c.beginPath(); c.arc(-3.2, -28.6, 1.7, Math.PI * 0.2, Math.PI * 0.8); c.arc(3.2, -28.6, 1.7, Math.PI * 0.2, Math.PI * 0.8); c.stroke(); } },
    hold: (c) => { c.strokeStyle = INK; c.lineWidth = 1.1; c.beginPath(); c.arc(11, -8.6, 2, Math.PI, 0); c.stroke(); box(c, 5.8, -8.6, 10.4, 7.6, 1.2, '#7a5a3c', 1.1); c.fillStyle = SIGN; c.fillRect(10.2, -6.4, 1.6, 1.8); },
  },
  snow: { // 최 영감: a fur hat with flaps, a quilted vest, a scarf and a white beard
    coat: '#8a6a48', legs: '#3b4250', shoes: '#2b211c',
    front: (c) => { c.fillStyle = 'rgba(0,0,0,.2)'; for (const y of [-18, -14, -10]) c.fillRect(-7.6, y, 15.2, 0.9); box(c, -7.4, -25.6, 14.8, 4.6, 2.3, RED, 1); box(c, 3, -23.4, 3.6, 8.6, 1.4, RED, 0.9); },
    face: (c) => { beard(c); c.fillStyle = '#ffffff'; c.fillRect(-5.2, -33.4, 3.6, 1.5); c.fillRect(1.6, -33.4, 3.6, 1.5); },
    hat: (c) => { box(c, -11.2, -37, 4.2, 8.4, 2, '#5a4636', 1); box(c, 7, -37, 4.2, 8.4, 2, '#5a4636', 1); box(c, -9.8, -42.6, 19.6, 8.8, 4.2, '#5a4636', 1.2); box(c, -9.2, -36.6, 18.4, 2.8, 1.4, '#c9b79a', 0.8); },
  },
  blossom: { // 준호: a denim jacket over a white tee, and a small bouquet
    coat: '#5b8fc7', legs: '#c9b79a', shoes: PAPER,
    hair: (c) => { hairTop(c, '#4a3326', 1.08, 1.92); disc(c, 3.4, -39.6, 2.7, '#4a3326', 1); },
    front: (c) => { c.fillStyle = PAPER; c.fillRect(-2.8, -23.4, 5.6, 17); c.strokeStyle = INK; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-2.8, -23.4); c.lineTo(-2.8, -6.4); c.moveTo(2.8, -23.4); c.lineTo(2.8, -6.4); c.stroke(); },
    hold: (c) => { stick(c, 9.4, -10, 12.4, -19, '#2f9e6b', 1.2); poly(c, [[7.6, -12], [11.6, -10], [14.6, -17.4], [9.8, -19]], PAPER, 0.9); disc(c, 10, -21, 2.5, '#f6b6c8', 0.8); disc(c, 14, -20.4, 2.5, '#fde3ea', 0.8); disc(c, 12.2, -23.6, 2.5, '#e88aa0', 0.8); disc(c, 12, -21.4, 0.9, SIGN, 0); },
  },
  rain: { // 솔이: six years old, in a yellow raincoat with the hood up, and blue boots
    size: 0.76, coat: SIGN, legs: '#2a62c9', long: true,
    hairBack: (c) => disc(c, 0, -31, 11, SIGN, 1.3),
    hair: (c) => hairTop(c, '#2b211c', 1.2, 1.8),
    front: (c) => { for (const y of [-18.6, -13.4, -8.2]) disc(c, 0, y, 1, INK, 0); },
  },
  sea: { // 마 선장: a captain's cap, a navy coat with brass buttons, a white beard
    coat: '#22304f', legs: '#3b4250', shoes: '#2b211c',
    front: (c) => { shirtV(c, 2.6, 4.4); for (const [x, y] of [[-3, -17.4], [3, -17.4], [-3, -11.6], [3, -11.6]]) disc(c, x, y, 1.15, SIGN, 0.6); },
    face: (c) => beard(c),
    hat: (c) => { box(c, -9.6, -42, 19.2, 6.6, 3, PAPER, 1.2); c.fillStyle = '#22304f'; c.fillRect(-9, -37.8, 18, 2.4); box(c, -8.4, -35.8, 16.8, 2.6, 1.3, INK, 0); disc(c, 0, -39.4, 1.7, SIGN, 0.7); },
  },
  maple: { // 순자 할머니: a grey bun, a maroon vest over an ivory collar, an apron and a cane
    size: 0.86, coat: '#8c2f3a', legs: '#5a4a3a', shoes: '#2b211c',
    hairBack: (c) => disc(c, 0, -41, 3.7, '#b9b4aa', 1.1),
    hair: (c) => hairTop(c, '#b9b4aa', 1.1, 1.9),
    front: (c) => { shirtV(c, 4.4, 7.6); poly(c, [[-5, -15.6], [5, -15.6], [6.6, -5.8], [-6.6, -5.8]], PAPER, 1); box(c, -2.6, -11.6, 5.2, 3.6, 1, '#f6b6c8', 0.7); },
    face: (c) => { c.strokeStyle = 'rgba(29,26,22,.45)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-7, -30.6); c.lineTo(-5.6, -29.8); c.moveTo(7, -30.6); c.lineTo(5.6, -29.8); c.stroke(); },
    hold: (c) => { stick(c, 9.6, -12, 11.4, -0.6, '#7a5a3c', 1.5); c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.arc(8, -12.4, 1.8, Math.PI, 0); c.stroke(); c.strokeStyle = '#7a5a3c'; c.lineWidth = 1.3; c.stroke(); },
  },
  fest: { // 나래: a staff vest, a headset, a ponytail and a clipboard
    coat: PAPER, legs: '#27406e', shoes: RED,
    hairBack: (c) => ell(c, 8.8, -35.4, 3, 6.2, '#4a3326', 1.1, -0.5),
    hair: (c) => hairTop(c, '#4a3326', 1.08, 1.92),
    front: (c) => { box(c, -8.2, -23.6, 6.2, 17.6, 3, SIGN, 1); box(c, 2, -23.6, 6.2, 17.6, 3, SIGN, 1); c.fillStyle = RED; c.fillRect(3.4, -19.6, 3.4, 2.2); },
    face: (c) => { c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.arc(0, -30.5, 10.2, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); box(c, -11.6, -32.6, 3.2, 5.4, 1.2, INK, 0); c.lineWidth = 1; c.beginPath(); c.moveTo(-10, -28); c.lineTo(-4.6, -25.2); c.stroke(); disc(c, -4.2, -25, 1.1, INK, 0); },
    hold: (c) => { box(c, 5.4, -17, 8.6, 10.6, 1, '#b98a5a', 1); c.fillStyle = PAPER; c.fillRect(6.4, -15.4, 6.6, 8); c.fillStyle = INK; for (const y of [-13.8, -11.8, -9.8]) c.fillRect(7.2, y, 5, 0.7); },
  },
};
function drawFolk(c, id, mood = 'smile') {
  const P = FOLK[id], skin = '#f8cfa8', s = P.size || 1;
  c.save(); c.scale(s, s);
  if (P.back) P.back(c);
  box(c, -5.6, -8, 4.6, 8, 1.6, P.legs, 1.1); box(c, 1, -8, 4.6, 8, 1.6, P.legs, 1.1);
  if (P.shoes) { box(c, -6.4, -2.4, 5.8, 2.6, 1.2, P.shoes, 0.9); box(c, 0.6, -2.4, 5.8, 2.6, 1.2, P.shoes, 0.9); }
  box(c, -11.6, -22, 4.6, 11.5, 2.3, P.coat, 1.1); disc(c, -9.3, -10.4, 2.2, skin, 1);
  box(c, 7, -22, 4.6, 11.5, 2.3, P.coat, 1.1); disc(c, 9.3, -10.4, 2.2, skin, 1);
  if (P.long) poly(c, [[-8.6, -14], [8.6, -14], [10.4, -3.6], [-10.4, -3.6]], P.coat, 1.3);
  box(c, -8.6, -24, 17.2, 18.5, 6, P.coat, 1.3);
  if (P.front) P.front(c);
  if (P.hairBack) P.hairBack(c);
  disc(c, 0, -30.5, 9, skin, 1.3);
  if (P.hair) P.hair(c);
  folkFace(c, mood);
  if (P.face) P.face(c, mood);
  if (P.hat) P.hat(c);
  if (P.hold) P.hold(c, mood);
  c.restore();
}

// What each of them leaves behind, drawn about (0, 0) within a dozen units.
const KEEP = {
  moon: (c) => { box(c, -8, -10, 16, 20, 2, PAPER, 1.3); c.fillStyle = '#2a62c9'; c.fillRect(-7.3, -9.3, 3.4, 18.6); c.fillStyle = INK; for (const y of [-6, -2, 2, 6]) c.fillRect(-9.4, y, 3, 1.1); c.fillStyle = SIGN; c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? 2.2 : 5; c.lineTo(2 + Math.cos(a) * q, -1 + Math.sin(a) * q); } c.closePath(); paint(c, SIGN, 1); },
  dusk: (c) => { c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-4, -12); c.lineTo(0, -5); c.lineTo(4, -12); c.stroke(); c.strokeStyle = RED; c.lineWidth = 1.3; c.stroke(); box(c, -7, -6, 14, 17, 1.6, PAPER, 1.3); c.fillStyle = '#2a62c9'; c.fillRect(-6.3, -5.3, 12.6, 4); disc(c, -2.4, 3.4, 2.6, '#f8cfa8', 0.8); c.fillStyle = INK; c.fillRect(1.6, 1.6, 4, 0.9); c.fillRect(1.6, 4, 4, 0.9); c.fillRect(-5, 8, 10, 0.9); },
  snow: (c) => { box(c, 3.4, -3, 6, 7, 3, RED, 1.2); box(c, -6, -9, 11, 15, 5, RED, 1.3); box(c, -6.6, 4.4, 12.2, 5.4, 2, '#ffffff', 1.2); c.fillStyle = PAPER; for (const [x, y] of [[-2.6, -4], [1.4, -1], [-1.6, 1.4]]) { c.beginPath(); c.arc(x, y, 0.9, 0, TAU); c.fill(); } },
  blossom: (c) => { box(c, -4.6, -11, 9.2, 19, 1.4, PAPER, 1.3); for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU - Math.PI / 2; disc(c, Math.cos(a) * 2.5, -3 + Math.sin(a) * 2.5, 2.1, '#f6b6c8', 0.7); } disc(c, 0, -3, 1.2, SIGN, 0); stick(c, 0, 8, 0, 12.4, RED, 1); disc(c, 0, 12.4, 1.5, RED, 0.7); },
  rain: (c) => { box(c, -10, -8, 20, 16, 1.2, PAPER, 1.3); c.beginPath(); c.arc(-1, -0.4, 6, Math.PI, 0); c.closePath(); paint(c, SIGN, 1); c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(-1, -0.4); c.lineTo(-1, 5); c.stroke(); disc(c, 5.6, 3.4, 1.8, '#f2a04a', 0.7); c.fillStyle = '#58b7e0'; c.fillRect(-8, -6, 1, 2.4); c.fillRect(7, -6.4, 1, 2.4); c.fillRect(-6.6, 3, 1, 2.4); },
  sea: (c) => { disc(c, 0, 0, 10, '#c79a3a', 1.4); disc(c, 0, 0, 7.6, PAPER, 1); poly(c, [[0, -6.4], [2, 0], [-2, 0]], RED, 0.7); poly(c, [[0, 6.4], [2, 0], [-2, 0]], '#3b4250', 0.7); disc(c, 0, 0, 1, INK, 0); box(c, -1.6, -13, 3.2, 3.6, 1.2, '#c79a3a', 1); },
  maple: (c) => { stick(c, -1, 3, 10, 9.6, '#7a5a3c', 2); c.save(); c.rotate(-0.25); ell(c, -2, -1.6, 9.4, 6, '#3b3f48', 1.4); poly(c, [[-11, -1.6], [-14.6, -5.4], [-14.6, 2.2]], '#3b3f48', 1.2); c.strokeStyle = '#8a909b'; c.lineWidth = 0.9; c.beginPath(); c.ellipse(-2, -1.6, 6.6, 3.6, 0, 0, TAU); c.stroke(); disc(c, 2.4, -2.6, 0.9, '#8a909b', 0); for (const x of [-4.6, -2, 0.6]) { c.beginPath(); c.arc(x, -1, 1.6, Math.PI * 0.2, Math.PI * 0.8); c.stroke(); } c.restore(); },
  fest: (c) => { box(c, -10, -6, 20, 12, 3, RED, 1.4); c.fillStyle = SIGN; c.fillRect(-9.2, -3.4, 18.4, 1.4); c.fillRect(-9.2, 2, 18.4, 1.4); c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? 1.4 : 3.2; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fillStyle = PAPER; c.fill(); },
};
// ---------- the neighbours: two more to an alley ----------
const dome = (c, col, r = 10.2, y = -31.5) => { c.beginPath(); c.arc(0, y, r, Math.PI, 0); c.closePath(); paint(c, col, 1.2); };
const capHat = (c, col, badge) => { box(c, -9.4, -41.2, 18.8, 6.8, 3, col, 1.2); box(c, -10.8, -36, 21.6, 2.6, 1.3, INK, 0); if (badge) disc(c, 0, -38.4, 1.5, badge, 0.6); };
const bucket = (c, col) => { box(c, -7.6, -42.4, 15.2, 7.4, 3, col, 1.2); box(c, -12, -36.6, 24, 3, 1.5, col, 1.1); };
Object.assign(FOLK, {
  'moon-a': { // 오 기사: a red helmet, a dark jacket with bright stripes, a delivery box on the back
    coat: '#3b3f48', legs: '#22262e', shoes: '#22262e',
    back: (c) => box(c, -12.6, -25, 25.2, 16, 2, '#2f9e6b', 1.2),
    front: (c) => { c.fillStyle = SIGN; c.fillRect(-7.6, -16.6, 15.2, 1.8); c.fillRect(-7.6, -12.4, 15.2, 1.8); },
    hat: (c) => { dome(c, RED, 10.6, -31); box(c, -10.6, -33, 21.2, 3, 1.2, '#22262e', 0.9); c.fillStyle = PAPER; c.fillRect(-2, -40.6, 4, 6); },
  },
  'moon-b': { // 박 반장: a guard's cap and uniform, a torch in his hand
    coat: '#3f5a86', legs: '#22304f', shoes: '#22262e',
    hair: (c) => hairTop(c, '#8a8f98', 1.1, 1.9),
    front: (c) => { shirtV(c, 2.6, 4.6); disc(c, -4.4, -17, 1.6, SIGN, 0.7); c.fillStyle = INK; c.fillRect(-7.8, -9.6, 15.6, 1.6); },
    hat: (c) => capHat(c, '#22304f', SIGN),
    hold: (c) => { poly(c, [[15, -13.4], [23, -17], [23, -5.4], [15, -9]], 'rgba(255,226,122,.75)', 0); box(c, 7.4, -13, 8, 3.8, 1, '#5d626c', 1); },
  },
  'dusk-a': { // 황 씨: a flat cap, a grey moustache, a leather apron
    size: 0.94, coat: '#8a7a66', legs: '#4b5563', shoes: '#2b211c',
    front: (c) => { poly(c, [[-6, -21], [6, -21], [7.4, -6], [-7.4, -6]], '#6b4a30', 1); box(c, -3.4, -13.6, 6.8, 4.4, 1, '#55381f', 0.8); },
    face: (c) => { box(c, -4.6, -27.6, 4.4, 1.9, 0.9, '#d9d5cc', 0.6); box(c, 0.2, -27.6, 4.4, 1.9, 0.9, '#d9d5cc', 0.6); },
    hat: (c) => { box(c, -9.6, -41.6, 19.2, 6.4, 3.2, '#7a5a3c', 1.2); box(c, -11.6, -36.8, 14, 2.6, 1.3, '#7a5a3c', 1); },
    hold: (c) => { box(c, 6.6, -12.4, 9.6, 3.2, 1, '#b98a5a', 1); c.fillStyle = INK; for (let k = 0; k < 5; k++) c.fillRect(7.4 + k * 1.8, -9.2, 1, 2.6); },
  },
  'dusk-b': { // 도윤: a mustard beanie, a teal hoodie, a guitar across the front
    coat: '#3f8f8a', legs: '#3b4250', shoes: PAPER,
    hair: (c) => hairTop(c, '#2b211c', 1.02, 1.98),
    hat: (c) => { dome(c, '#d9a521', 9.8, -33.6); box(c, -10, -36, 20, 3.6, 1.6, '#b9861a', 1); },
    hold: (c) => { c.save(); c.rotate(-0.5); stick(c, 6, -8, 22, -8, '#7a5a3c', 2.2); ell(c, 2, -8, 7.4, 6, '#e3b06a', 1.2); disc(c, 2, -8, 2.2, '#2b211c', 0); box(c, 21, -10, 4, 4, 1, '#2b211c', 0.8); c.restore(); },
  },
  'snow-a': { // 강 집배원: a red cap, a blue coat, a mail bag across the chest
    coat: '#2a62c9', legs: '#22304f', shoes: '#2b211c',
    hair: (c) => hairTop(c, '#2b211c', 1.1, 1.9),
    front: (c) => { c.save(); c.rotate(0.5); c.fillStyle = '#7a5a3c'; c.fillRect(-14, -17, 20, 2.2); c.restore(); box(c, 3, -13.6, 9.6, 8.4, 1.4, '#b9703a', 1.1); poly(c, [[3, -13.6], [12.6, -13.6], [7.8, -9.4]], PAPER, 0.8); },
    hat: (c) => capHat(c, RED, PAPER),
  },
  'snow-b': { // 다은: a bobble hat and mittens
    size: 0.74, coat: '#58b7e0', legs: '#8c2f3a', long: true,
    hairBack: (c) => { box(c, -11, -34, 4, 12, 2, '#2b211c', 1); box(c, 7, -34, 4, 12, 2, '#2b211c', 1); },
    front: (c) => { box(c, -8, -25.4, 16, 4.4, 2.2, SIGN, 1); disc(c, -9.3, -10.4, 2.8, RED, 1); disc(c, 9.3, -10.4, 2.8, RED, 1); },
    hat: (c) => { dome(c, '#f6b6c8', 10, -32.6); box(c, -10.4, -35.4, 20.8, 4, 2, PAPER, 1); disc(c, 0, -44, 3, PAPER, 1); },
  },
  'blossom-a': { // 한 작가: a beret, a trench coat, a camera on its strap
    coat: '#c9b79a', legs: '#4b5563', shoes: '#2b211c', long: true,
    hairBack: (c) => box(c, -10, -38, 20, 14, 7, '#4a3326', 1.1),
    hair: (c) => hairTop(c, '#4a3326', 1.1, 1.9),
    front: (c) => { c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(-5, -23); c.lineTo(0, -14); c.lineTo(5, -23); c.stroke(); box(c, -5.4, -15.6, 10.8, 7.4, 1.4, '#22262e', 1); disc(c, 0, -11.9, 2.6, '#8a909b', 0.8); disc(c, 0, -11.9, 1.1, '#bfe3f5', 0); },
    hat: (c) => { ell(c, 1.4, -39.6, 10.6, 4.6, '#3b3f48', 1.2, -0.12); disc(c, 2, -44.2, 1.1, '#3b3f48', 0.8); },
  },
  'blossom-b': { // 봄 선생님: a pink cardigan, a yellow apron with a chick, hair tied up
    size: 0.96, coat: '#f29bb0', legs: '#6b7280', shoes: PAPER,
    hairBack: (c) => disc(c, 0, -41.4, 4, '#4a3326', 1.1),
    hair: (c) => hairTop(c, '#4a3326', 1.06, 1.94),
    front: (c) => { poly(c, [[-5.6, -20], [5.6, -20], [6.8, -6], [-6.8, -6]], SIGN, 1); disc(c, 0, -12.6, 2.6, PAPER, 0.7); poly(c, [[2.2, -12.8], [4.4, -12], [2.2, -11.4]], '#f2681f', 0); disc(c, 0.6, -13.4, 0.5, INK, 0); },
  },
  'rain-a': { // 우 사장: a rain hat and a green poncho, a sheaf of umbrellas under one arm
    coat: '#2f9e6b', legs: '#3b4250', long: true,
    front: (c) => { c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -23); c.lineTo(0, -5); c.stroke(); },
    hat: (c) => bucket(c, '#2f9e6b'),
    hold: (c) => { [[RED, -0.2], [SIGN, 0], ['#58b7e0', 0.2]].forEach(([col, a]) => { c.save(); c.translate(11, -8); c.rotate(a); poly(c, [[-1.8, 0], [1.8, 0], [0.6, -19], [-0.6, -19]], col, 0.9); c.restore(); }); },
  },
  'rain-b': { // 정 기사: a white shirt and a dark waistcoat, grey hair, glasses, white gloves
    coat: PAPER, legs: '#3b4250', shoes: '#2b211c',
    hair: (c) => hairTop(c, '#b9b4aa', 1.1, 1.9),
    front: (c) => { box(c, -8.2, -22.6, 5.6, 16.6, 2.6, '#3b4250', 1); box(c, 2.6, -22.6, 5.6, 16.6, 2.6, '#3b4250', 1); poly(c, [[-1.3, -22], [1.3, -22], [0, -15]], '#22304f', 0.7); disc(c, -9.3, -10.4, 2.5, '#ffffff', 1); disc(c, 9.3, -10.4, 2.5, '#ffffff', 1); },
    face: (c) => { c.strokeStyle = INK; c.lineWidth = 0.9; c.strokeRect(-6, -31.6, 5, 3.4); c.strokeRect(1, -31.6, 5, 3.4); c.beginPath(); c.moveTo(-1, -30); c.lineTo(1, -30); c.stroke(); },
  },
  'sea-a': { // 옥순 이모: a black wetsuit and hood, goggles pushed up, an orange float
    size: 0.92, coat: '#22262e', legs: '#22262e', shoes: '#f2681f',
    hairBack: (c) => disc(c, 0, -31, 10.8, '#22262e', 1.2),
    front: (c) => { c.fillStyle = '#f2681f'; c.fillRect(-8, -14.6, 16, 1.8); },
    hat: (c) => { box(c, -8.6, -41, 17.2, 5.4, 2.4, '#8a909b', 1.1); box(c, -7.2, -40, 6.2, 3.4, 1.4, '#bfe3f5', 0.7); box(c, 1, -40, 6.2, 3.4, 1.4, '#bfe3f5', 0.7); },
    hold: (c) => { disc(c, 12, -9, 4.6, '#f2681f', 1.1); c.strokeStyle = INK; c.lineWidth = 0.8; c.beginPath(); c.moveTo(7.4, -9); c.lineTo(16.6, -9); c.moveTo(12, -13.6); c.lineTo(12, -4.4); c.stroke(); },
  },
  'sea-b': { // 허 씨: a floppy hat, a vest full of pockets, a rod
    coat: '#8a8f5a', legs: '#5a4a3a', shoes: '#2f7d5b',
    front: (c) => { shirtV(c, 3, 5); box(c, -7, -14.6, 5, 4.6, 1, '#757a48', 0.8); box(c, 2, -14.6, 5, 4.6, 1, '#757a48', 0.8); },
    hat: (c) => bucket(c, '#c9b79a'),
    hold: (c) => { stick(c, 10, -8, 17, -44, '#7a5a3c', 1.3); c.strokeStyle = 'rgba(255,250,240,.8)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(17, -44); c.lineTo(19.6, -20); c.stroke(); ell(c, 19.6, -18, 1.4, 2.4, RED, 0.7); },
  },
  'maple-a': { // 문 총무: a red jacket, a sun visor, a pack and a pole
    coat: RED, legs: '#22262e', shoes: '#7a5a3c',
    back: (c) => box(c, -10.6, -26, 21.2, 16, 4, '#2a62c9', 1.2),
    hair: (c) => hairTop(c, '#2b211c', 1.1, 1.9),
    front: (c) => { c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -24); c.lineTo(0, -6); c.stroke(); c.fillStyle = SIGN; c.fillRect(-8, -20, 16, 1.6); },
    hat: (c) => { box(c, -9.6, -39.4, 19.2, 3.6, 1.6, '#2f9e6b', 1); box(c, -11.6, -37, 23.2, 2.6, 1.3, '#2f9e6b', 0.9); },
    hold: (c) => { stick(c, 11.6, -18, 12.6, 0, '#8a909b', 1.3); box(c, 10, -20, 3.2, 3.6, 1, INK, 0); },
  },
  'maple-b': { // 밤톨이: a bowl cut, a russet vest, pockets full of chestnuts
    size: 0.72, coat: '#c97a35', legs: '#5a4a3a', shoes: '#2b211c',
    hair: (c) => { c.beginPath(); c.arc(0, -30.5, 9.4, Math.PI * 0.98, Math.PI * 2.02); c.closePath(); paint(c, '#4a3326', 1.1); },
    front: (c) => { shirtV(c, 3, 5); for (const x of [-5.4, 4]) { disc(c, x + 0.8, -9.6, 2.4, '#7a4a25', 0.8); c.fillStyle = '#d9b383'; c.fillRect(x - 0.6, -8.4, 2.8, 1); } },
  },
  'fest-a': { // 봉봉: a clown: a tri-colour wig, a red nose, a ruff, a balloon
    coat: '#58b7e0', legs: SIGN, shoes: RED,
    hairBack: (c) => { disc(c, -9, -34, 5, RED, 1.1); disc(c, 9, -34, 5, '#2a62c9', 1.1); disc(c, 0, -40, 5, SIGN, 1.1); },
    front: (c) => { for (let k = -2; k <= 2; k++) disc(c, k * 3.6, -23.4, 2.6, PAPER, 0.8); disc(c, 0, -16, 1.7, SIGN, 0.7); disc(c, 0, -10.4, 1.7, RED, 0.7); },
    face: (c) => disc(c, 0, -28.6, 2.2, RED, 0.8),
    hold: (c) => { c.strokeStyle = PAPER; c.lineWidth = 0.8; c.beginPath(); c.moveTo(9.6, -11); c.quadraticCurveTo(14, -22, 12, -32); c.stroke(); ell(c, 12, -38, 5, 6.4, '#f6b6c8', 1.1); },
  },
  'fest-b': { // 한 상쇠: white clothes with three sashes, a black hat with a white tuft, a small gong
    coat: PAPER, legs: PAPER, shoes: '#2b211c',
    front: (c) => { c.save(); c.beginPath(); rr(c, -8.6, -24, 17.2, 18.5, 6); c.clip(); c.lineWidth = 3; [[RED, -9, -24, 9, -9], ['#2a62c9', 9, -24, -9, -9]].forEach(([col, x0, y0, x1, y1]) => { c.strokeStyle = col; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }); c.fillStyle = SIGN; c.fillRect(-9, -11, 18, 3); c.restore(); },
    hat: (c) => { box(c, -6.4, -43.6, 12.8, 7.4, 2, '#22262e', 1.1); box(c, -11.4, -37.4, 22.8, 2.6, 1.3, '#22262e', 0.9); disc(c, 0, -46.4, 3, PAPER, 0.9); },
    hold: (c) => { disc(c, 12, -11, 4.6, '#d9a521', 1.1); disc(c, 12, -11, 2.4, '#f5c64a', 0); },
  },
});

const star5 = (c, x, y, r, col, lw = 0.8) => { c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); paint(c, col, lw); };
Object.assign(KEEP, {
  'moon-a': (c) => { disc(c, 0, 0, 9.6, '#22304f', 1.3); star5(c, 0, 0.4, 7, '#c8f25a'); disc(c, 5.6, -6, 1, '#c8f25a', 0); disc(c, -6.4, 4.6, 0.8, '#c8f25a', 0); },
  'moon-b': (c) => { box(c, -1, -5.4, 11, 4.6, 1.2, '#c9ced6', 1.2); disc(c, -3, 1, 6.4, '#c9ced6', 1.3); disc(c, -3, 1, 2.2, '#3b3f48', 0); c.strokeStyle = INK; c.lineWidth = 1.1; c.beginPath(); c.arc(-9.4, -5, 2.2, 0, TAU); c.stroke(); },
  'dusk-a': (c) => { c.save(); c.rotate(-0.2); box(c, -10, -5, 20, 5.4, 2, '#b98a5a', 1.3); c.fillStyle = '#2b211c'; for (let k = 0; k < 9; k++) c.fillRect(-9 + k * 2.1, 0.6, 1.3, 5.4 - (k % 3) * 0.7); c.restore(); },
  'dusk-b': (c) => { c.beginPath(); c.moveTo(-8, -7); c.quadraticCurveTo(0, -11, 8, -7); c.quadraticCurveTo(6, 4, 0, 10); c.quadraticCurveTo(-6, 4, -8, -7); paint(c, '#3f8f8a', 1.4); c.strokeStyle = PAPER; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-3.4, -3); c.lineTo(3.4, -3); c.moveTo(-2.4, 0.4); c.lineTo(2.4, 0.4); c.stroke(); },
  'snow-a': (c) => { box(c, -8, -9.6, 16, 19.2, 0.6, PAPER, 1.3); c.fillStyle = INK; for (let k = 0; k < 5; k++) { c.fillRect(-8.6, -8 + k * 4, 1.2, 1.6); c.fillRect(7.4, -8 + k * 4, 1.2, 1.6); } box(c, -5.6, -7.2, 11.2, 14.4, 0.4, '#2f7d5b', 0.8); poly(c, [[0, -5.4], [3.6, 0.4], [-3.6, 0.4]], PAPER, 0); poly(c, [[0, -1.6], [4.4, 4.4], [-4.4, 4.4]], PAPER, 0); disc(c, 0, -5.6, 1, RED, 0); },
  'snow-b': (c) => { disc(c, 0, 0, 9.4, '#2a62c9', 1.4); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, 6.6, 0, TAU); c.stroke(); for (const [x, y] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) disc(c, x, y, 1.1, INK, 0); },
  'blossom-a': (c) => { c.save(); c.rotate(-0.1); box(c, -8.4, -10, 16.8, 20, 0.8, PAPER, 1.3); box(c, -6.4, -8, 12.8, 12, 0.4, '#f6b6c8', 0.8); disc(c, 0, -3.4, 2.2, '#f8cfa8', 0.6); box(c, -2.6, -1, 5.2, 4.6, 1, RED, 0.6); c.fillStyle = 'rgba(29,26,22,.5)'; c.fillRect(-4.6, 6, 9.2, 0.9); c.restore(); },
  'blossom-b': (c) => { poly(c, [[-9.6, 6], [-9.6, -4], [-5, 1], [0, -8], [5, 1], [9.6, -4], [9.6, 6]], SIGN, 1.4); for (const [x, col] of [[-5, RED], [0, '#2a62c9'], [5, '#2f9e6b']]) disc(c, x, 3, 1.3, col, 0); },
  'rain-a': (c) => { c.beginPath(); c.arc(0, -1, 10.4, Math.PI, 0); c.closePath(); paint(c, 'rgba(191,227,245,.85)', 1.3); c.strokeStyle = INK; c.lineWidth = 0.8; for (const x of [-5, 0, 5]) { c.beginPath(); c.moveTo(0, -11.4); c.quadraticCurveTo(x, -6, x * 1.9, -1); c.stroke(); } c.lineWidth = 1.3; c.beginPath(); c.moveTo(0, -1); c.lineTo(0, 7.4); c.arc(-2.2, 7.4, 2.2, 0, Math.PI); c.stroke(); },
  'rain-b': (c) => { box(c, -9, -3.4, 18, 10.4, 2.4, '#2f9e6b', 1.3); ell(c, 0, -3.4, 9, 2.8, '#8fd3ae', 1.1); disc(c, 0, 2.4, 3.4, PAPER, 0.8); c.strokeStyle = RED; c.lineWidth = 1; c.beginPath(); c.arc(0, 2.4, 2, 0.2, 2.2); c.stroke(); },
  'sea-a': (c) => { c.save(); c.rotate(-0.35); poly(c, [[-9, 3], [6, -8], [10, -2], [4, 8], [-4, 8]], '#f0c9a0', 1.4); c.strokeStyle = '#b9703a'; c.lineWidth = 1; for (const x of [-3, 1, 5]) { c.beginPath(); c.moveTo(x, -5 + (x + 3) * 0.2); c.lineTo(x - 2, 7); c.stroke(); } ell(c, 4, 3.4, 3, 4, '#f6b6c8', 0.8); c.restore(); },
  'sea-b': (c) => { stick(c, 0, -12, 0, 12, '#22262e', 1.1); ell(c, 0, 0, 4.6, 7.4, PAPER, 1.3); c.save(); c.beginPath(); c.rect(-6, -8, 12, 8); c.clip(); ell(c, 0, 0, 4.6, 7.4, RED, 1.3); c.restore(); c.fillStyle = INK; c.fillRect(-4.6, -0.6, 9.2, 1.2); },
  'maple-a': (c) => { c.save(); c.rotate(0.14); poly(c, [[-3, -11], [3, -11], [3, 7], [0, 4], [-3, 7]], '#f2681f', 1.3); c.restore(); poly(c, [[-9, -9], [-2, -11.6], [-2, -5.6]], '#f2681f', 1.2); poly(c, [[9, -9], [2, -11.6], [2, -5.6]], '#f2681f', 1.2); disc(c, 0, -8.6, 2.6, '#c9521a', 1.1); },
  'maple-b': (c) => { c.beginPath(); c.moveTo(0, -10.4); c.quadraticCurveTo(11.4, -4, 8.6, 5.4); c.quadraticCurveTo(0, 10.6, -8.6, 5.4); c.quadraticCurveTo(-11.4, -4, 0, -10.4); paint(c, '#7a4a25', 1.4); c.beginPath(); c.moveTo(-8.4, 4.6); c.quadraticCurveTo(0, 0.6, 8.4, 4.6); c.quadraticCurveTo(0, 10.2, -8.4, 4.6); paint(c, '#d9b383', 1); ell(c, -3.4, -4, 1.6, 2.6, 'rgba(255,255,255,.4)', 0, 0.5); },
  'fest-a': (c) => { const P = '#f29bb0'; ell(c, 0, 1, 7, 3, P, 1.2); ell(c, -5.6, 6, 1.8, 4, P, 1.1); ell(c, 5.6, 6, 1.8, 4, P, 1.1); ell(c, 8.4, -3, 1.8, 4.4, P, 1.1, 0.5); ell(c, -7.4, -4, 3.6, 3, P, 1.2); ell(c, -8.6, -9, 1.6, 3, P, 1, -0.3); ell(c, -5.4, -9, 1.6, 3, P, 1, 0.3); disc(c, -11.4, -3.6, 1.5, P, 1); },
  'fest-b': (c) => { c.save(); c.rotate(0.6); stick(c, 0, -6, 0, 11, '#b98a5a', 1.8); disc(c, 0, -8.4, 4, '#7a5a3c', 1.3); c.restore(); stick(c, -6.4, 9, -9.6, 13, RED, 1.2); stick(c, -6.4, 9, -5.4, 13.6, '#2a62c9', 1.2); },
});

// Bottle caps: the alley's colour and mark inside a crimped rim of tin, silver or gold.
const CAP_MARK = {
  moon: (c) => { c.beginPath(); c.arc(0, 0, 5.4, Math.PI * 0.35, Math.PI * 1.65); c.arc(2.6, 0, 4.2, Math.PI * 1.6, Math.PI * 0.4, true); c.closePath(); c.fill(); },
  dusk: (c) => { c.beginPath(); c.arc(0, 2, 4.6, Math.PI, 0); c.closePath(); c.fill(); c.fillRect(-6.4, 3.4, 12.8, 1.4); for (let k = 0; k < 5; k++) { const a = Math.PI + (k + 0.5) * (Math.PI / 5); c.fillRect(Math.cos(a) * 6.6 - 0.6, 2 + Math.sin(a) * 6.6 - 0.6, 1.3, 1.3); } },
  snow: (c) => { c.lineWidth = 1.4; c.lineCap = 'round'; for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3; c.beginPath(); c.moveTo(Math.cos(a) * 5.6, Math.sin(a) * 5.6); c.lineTo(-Math.cos(a) * 5.6, -Math.sin(a) * 5.6); c.stroke(); } },
  blossom: (c) => { for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU - Math.PI / 2; c.beginPath(); c.arc(Math.cos(a) * 3.2, Math.sin(a) * 3.2, 2.5, 0, TAU); c.fill(); } },
  rain: (c) => { c.beginPath(); c.moveTo(0, -6); c.quadraticCurveTo(5.6, 1, 0, 5.6); c.quadraticCurveTo(-5.6, 1, 0, -6); c.fill(); },
  sea: (c) => { c.lineWidth = 1.5; c.lineCap = 'round'; for (const y of [-3, 1, 5]) { c.beginPath(); c.moveTo(-5.6, y); c.quadraticCurveTo(-2.8, y - 3, 0, y); c.quadraticCurveTo(2.8, y + 3, 5.6, y); c.stroke(); } },
  maple: (c) => { c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? 2.8 : 6; c.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.94); } c.closePath(); c.fill(); c.fillRect(-0.6, 4, 1.2, 3); },
  fest: (c) => { c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? 2.4 : 6; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); },
};
const CAP_RIM = ['#b98a5a', '#c9ced6', '#f5b921'];
const CAP_FILL = { moon: '#27406e', dusk: '#f2681f', snow: '#58b7e0', blossom: '#e88aa0', rain: '#3f8f8a', sea: '#2a62c9', maple: '#b9401f', fest: '#8c2f3a' };
const capCache = new Map();
export function capURL(alleyId, tier, got = true) {
  const key = `${alleyId}:${tier}:${got}`;
  if (capCache.has(key)) return capCache.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = 80;
  const c = cv.getContext('2d'); c.scale(2, 2); c.translate(20, 20);
  c.beginPath();
  for (let k = 0; k < 42; k++) { const a = (k / 42) * TAU, q = k % 2 ? 15.4 : 17.6; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  c.closePath();
  if (got) {
    paint(c, CAP_RIM[tier], 1.6);
    disc(c, 0, 0, 12, CAP_FILL[alleyId], 1.3);
    c.fillStyle = c.strokeStyle = tier === 2 ? '#ffe27a' : PAPER; CAP_MARK[alleyId](c);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-5.6, -7, 4, 1.6, -0.7, 0, TAU); c.fill();
  } else {
    c.setLineDash([3, 2.4]); c.strokeStyle = 'rgba(29,26,22,.45)'; c.lineWidth = 1.4; c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(29,26,22,.2)'; c.beginPath(); c.arc(0, 0, 2 + tier, 0, TAU); c.fill();
  }
  const url = cv.toDataURL(); capCache.set(key, url);
  return url;
}

const keepCache = new Map();
// A keepsake as a round sticker for the notebook; `got` false draws it as a blank still to be earned.
export function keepURL(id, got = true) {
  const key = `${id}:${got}`;
  if (keepCache.has(key)) return keepCache.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = 88;
  const c = cv.getContext('2d'); c.scale(2, 2);
  disc(c, 22, 22, 20, got ? PAPER : '#e6dcc4', 2);
  c.translate(22, 22);
  if (got) { c.scale(1.25, 1.25); KEEP[id](c); } else label(c, '?', 0, 1, 20, 'rgba(29,26,22,.4)');
  const url = cv.toDataURL(); keepCache.set(key, url);
  return url;
}

// What lies between the two in a story picture.
const PROPS = {
  bag: (c) => { poly(c, [[-6, 0], [6, 0], [7.4, -11], [-7.4, -11]], PAPER, 1.2); ell(c, 0, -12.4, 5.6, 3.6, '#e8a54b', 1.1); poly(c, [[5, -12.4], [8.6, -15], [8.6, -10]], '#c97a35', 0.9); disc(c, -2.6, -13, 0.7, INK, 0); c.fillStyle = RED; c.fillRect(-4, -6.4, 8, 1.6); puff(c, 0, -19, 0.4, 2); },
  paper: (c) => { c.save(); c.rotate(-0.14); box(c, -7, -17, 14, 17, 1, PAPER, 1.2); c.fillStyle = 'rgba(29,26,22,.55)'; for (const y of [-13.6, -10.6, -7.6, -4.6]) c.fillRect(-4.8, y, 9.6, 0.9); c.strokeStyle = RED; c.lineWidth = 1.3; c.beginPath(); c.arc(2.6, -5.4, 3, 0, TAU); c.stroke(); c.restore(); },
  cup: (c) => { poly(c, [[-4.6, 0], [4.6, 0], [5.8, -10], [-5.8, -10]], PAPER, 1.2); c.fillStyle = RED; c.fillRect(-5.2, -6.4, 10.4, 2); ell(c, 0, -10, 5.8, 1.7, '#e3c08a', 1); puff(c, 0, -16, 1.1, 2); },
  fire: (c) => { box(c, -7.4, -13, 14.8, 13, 2, '#5d626c', 1.3); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-6.6, -9, 13.2, 1.1); c.fillRect(-6.6, -4.6, 13.2, 1.1); poly(c, [[-5, -13], [-2.6, -21], [0, -15.6], [2.6, -23], [5, -13]], '#f2681f', 1.1); poly(c, [[-2.4, -13], [0, -18], [2.4, -13]], SIGN, 0); },
  ring: (c) => { box(c, -6, -7, 12, 7, 1.4, '#8c2f3a', 1.2); poly(c, [[-6, -7], [6, -7], [5, -13.6], [-5, -13.6]], '#a83f4c', 1.1); c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.arc(0, -8.6, 2.6, 0, TAU); c.stroke(); c.strokeStyle = SIGN; c.lineWidth = 1.3; c.stroke(); poly(c, [[-1.6, -11.6], [1.6, -11.6], [0, -14.6]], '#bfe3f5', 0.7); },
  brolly: (c) => { c.beginPath(); c.arc(0, -8, 12, Math.PI, 0); c.closePath(); paint(c, SIGN, 1.3); c.strokeStyle = INK; c.lineWidth = 1.1; c.beginPath(); c.moveTo(0, -8); c.lineTo(0, 0); c.stroke(); disc(c, 0, -20.4, 1, INK, 0); ell(c, -3.4, -2.6, 4.6, 2.9, '#f2a04a', 1); disc(c, 1.4, -4.2, 2.7, '#f2a04a', 1); poly(c, [[-0.4, -6], [0.6, -8.4], [1.8, -6.2]], '#f2a04a', 0.7); poly(c, [[2, -6.2], [3.2, -8.4], [3.8, -5.8]], '#f2a04a', 0.7); c.fillStyle = INK; c.beginPath(); c.arc(0.6, -4.4, 0.5, 0, TAU); c.arc(2.6, -4.4, 0.5, 0, TAU); c.fill(); },
  heart: (c) => { for (const [x, y, s, col] of [[-5, -12, 4.4, RED], [5.4, -17, 3.2, '#e88aa0'], [1, -6, 2.6, RED]]) { c.beginPath(); c.moveTo(x, y + s); c.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.6, y - s * 1.3, x, y - s * 0.4); c.bezierCurveTo(x + s * 0.6, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s); paint(c, col, 1.1); } },
  letter: (c) => { c.save(); c.rotate(0.1); box(c, -9, -13, 18, 12, 1, PAPER, 1.3); c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(-9, -13); c.lineTo(0, -6); c.lineTo(9, -13); c.stroke(); disc(c, 0, -5.4, 2.2, RED, 0.8); c.restore(); },
  phone: (c) => { c.save(); c.rotate(-0.16); box(c, -4.4, -15, 8.8, 15, 1.6, '#22262e', 1.2); c.fillStyle = '#9fd8f5'; c.fillRect(-3.4, -13.4, 6.8, 10.4); disc(c, 0, -8.4, 2.2, '#2f9e6b', 0); c.restore(); c.strokeStyle = SIGN; c.lineWidth = 1.2; for (const r of [8, 11]) { c.beginPath(); c.arc(4, -15, r, -Math.PI * 0.5, -Math.PI * 0.1); c.stroke(); } },
  flag: (c) => { stick(c, 0, 0, 0, -22, '#b98a5a', 1.5); poly(c, [[0.8, -22], [13, -18.6], [0.8, -14.4]], RED, 1.2); disc(c, 4.6, -18.4, 1.4, SIGN, 0); },
};

const picCache = new Map();
// A picture for a page of story: the alley behind, the owner, and (when `folk`) the alley's own
// person facing them, with something between the two. `post` frames it as a card sent later.
export function talePic(id, { folk = true, who = id, mood = 'smile', owner = 'smile', prop = '', post = false, cast = [], gold = false, xmas = false } = {}) {
  const key = [id, folk, who, mood, owner, prop, post, cast.join('.'), gold, xmas].join('|');
  if (picCache.has(key)) return picCache.get(key);
  const theme = THEMES.find((t) => t.id === id) || THEMES[0], n = THEMES.indexOf(theme);
  const PW = 300, PH = 168, cv = document.createElement('canvas');
  cv.width = PW * 2; cv.height = PH * 2;
  const c = cv.getContext('2d'); c.scale(2, 2);
  let seed = 7 + n * 131;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  c.fillStyle = theme.ground; c.fillRect(0, 0, PW, PH);
  // two shops at the back, lit
  [[10, KIND[n % 8]], [212, KIND[(n + 3) % 8]]].forEach(([x, K]) => {
    c.fillStyle = `rgba(${theme.pool},.14)`; c.beginPath(); c.ellipse(x + 39, 102, 56, 16, 0, 0, TAU); c.fill();
    box(c, x + 4, 52, 70, 46, 2, K.wall || PAPER, 1.4);
    box(c, x + 10, 62, 58, 20, 1.5, '#fff3c4', 1.1);
    c.fillStyle = INK; c.fillRect(x + 10, 80, 58, 2.4);
    for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(x + 6.5 + k * 13, 52, 6.5, 0, Math.PI); c.closePath(); paint(c, k % 2 ? K.b : K.a, 1.1); }
    box(c, x, 38, 78, 14, 2, K.a, 1.4);
    box(c, x + 22, 26, 34, 12, 2, SIGN, 1.3);
  });
  // the lane
  c.fillStyle = theme.street; c.fillRect(0, 100, PW, PH - 100);
  c.fillStyle = theme.curb; c.fillRect(0, 98, PW, 4);
  c.fillStyle = 'rgba(0,0,0,.13)';
  for (let k = 0; k < 16; k++) c.fillRect(rnd() * PW, 108 + rnd() * 54, 10 + rnd() * 16, 1.1);
  c.fillStyle = `rgba(${theme.pool},.16)`; c.beginPath(); c.ellipse(150, 152, 118, 17, 0, 0, TAU); c.fill();
  // the alley's landmark, behind everybody
  c.save(); c.translate(150, 112); c.scale(1.4, 1.4); c.translate(-ISLE.x, -(ISLE.y + 4));
  Scene.prototype.drawTree.call({ t: 0.6, star: Scene.prototype.star }, c, theme);
  c.restore();
  // a string of the alley's lamps
  c.strokeStyle = INK; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-4, 8); c.quadraticCurveTo(150, 34, PW + 4, 8); c.stroke();
  for (let k = 0; k < 9; k++) { const f = (k + 0.5) / 9, lx = f * PW, ly = 8 + 52 * f * (1 - f) + 3; disc(c, lx, ly, 3.4, theme.lamp.cols[k % theme.lamp.cols.length], 1); }
  // those who came along, in a row behind
  const SPOT = folk ? [[150, 117], [20, 126], [280, 126], [131, 130], [169, 130], [50, 122], [250, 122]]
    : [[100, 126], [200, 126], [62, 122], [238, 122], [24, 128], [276, 128], [150, 114]];
  cast.map((who, k) => [who, ...SPOT[k % SPOT.length]]).sort((a, b) => a[2] - b[2]).forEach(([who, x, y]) => {
    c.fillStyle = 'rgba(0,0,0,.26)'; c.beginPath(); c.ellipse(x, y + 1, 12, 3, 0, 0, TAU); c.fill();
    c.save(); c.translate(x, y); c.scale(1.3, 1.3); drawFolk(c, who, 'joy'); c.restore();
  });
  // the two of them
  const ox = folk ? 206 : 150;
  for (const x of folk ? [94, ox] : [ox]) { c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, 154, 21, 5, 0, 0, TAU); c.fill(); }
  if (folk) { c.save(); c.translate(94, 153); c.scale(2.15, 2.15); drawFolk(c, who, mood); c.restore(); }
  c.save(); c.translate(ox, 153); c.scale(folk ? -2.15 : 2.15, 2.15);
  drawOwner(c, { mood: owner, gold, wave: owner === 'cheer', t: 0.1 });
  if (xmas) { poly(c, [[-8.6, -36.2], [8.6, -36.2], [9.8, -50.4]], RED, 1.2); box(c, -9.8, -38.8, 19.6, 4.6, 2.3, '#ffffff', 1.1); disc(c, 10.6, -51, 2.7, '#ffffff', 1); }
  c.restore();
  if (prop === 'gift' && KEEP[who]) {
    c.fillStyle = SIGN; Scene.prototype.star.call(null, c, 136, 112, 4, 0.3); Scene.prototype.star.call(null, c, 166, 106, 3, 1.2);
    c.save(); c.translate(150, 128); c.scale(1.5, 1.5); KEEP[who](c); c.restore();
  } else if (PROPS[prop]) { c.save(); c.translate(folk ? 150 : 196, 153); c.scale(1.7, 1.7); PROPS[prop](c); c.restore(); }
  // the weather
  const fall = theme.fall;
  for (let k = 0; k < 38; k++) {
    const x = rnd() * PW, y = rnd() * PH, r = rnd();
    if (fall === 'snow') { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y, 1 + r * 1.6, 0, TAU); c.fill(); }
    else if (fall === 'rain') { c.strokeStyle = 'rgba(191,227,245,.75)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2.4, y + 9); c.stroke(); }
    else if (fall === 'petal' || fall === 'leaf' || fall === 'confetti') {
      const cols = fall === 'petal' ? ['#f6b6c8', '#fde3ea'] : fall === 'leaf' ? [RED, '#f2681f', '#f5b921'] : [RED, SIGN, '#58b7e0', PAPER];
      if (k % 2) continue;
      c.save(); c.translate(x, y); c.rotate(r * 6); c.fillStyle = cols[k % cols.length]; c.beginPath(); c.ellipse(0, 0, 3, 1.7, 0, 0, TAU); c.fill(); c.restore();
    } else if (fall === 'firefly' && k % 3 === 0 && y < 120) { c.fillStyle = 'rgba(255,243,150,.28)'; c.beginPath(); c.arc(x, y, 4.4, 0, TAU); c.fill(); c.fillStyle = '#fff39a'; c.beginPath(); c.arc(x, y, 1.4, 0, TAU); c.fill(); }
  }
  if (theme.wash) { c.fillStyle = theme.wash; c.fillRect(0, 0, PW, PH); }
  if (post) { // a card that came in the post: a stamp, and the postmark across it
    box(c, PW - 40, 8, 30, 36, 1, PAPER, 1.4); box(c, PW - 36.6, 11.4, 23.2, 29.2, 0.6, theme.ground, 0.8);
    c.save(); c.translate(PW - 25, 28); c.scale(0.8, 0.8); if (KEEP[id]) KEEP[id](c); c.restore();
    c.strokeStyle = 'rgba(255,250,240,.85)'; c.lineWidth = 1.2;
    c.beginPath(); c.arc(PW - 52, 28, 13, 0, TAU); c.stroke();
    for (const dy of [-6, 0, 6]) { c.beginPath(); c.moveTo(PW - 66, 28 + dy); c.quadraticCurveTo(PW - 56, 24 + dy, PW - 46, 28 + dy); c.quadraticCurveTo(PW - 36, 32 + dy, PW - 28, 28 + dy); c.stroke(); }
  }
  const url = cv.toDataURL('image/png'); picCache.set(key, url);
  return url;
}

// ---------- things that stand about ----------
// Each is drawn standing on the ground at (x, y). Which of them an alley gets is part of its theme.
const shade = (c, x, y, w) => { c.fillStyle = 'rgba(0,0,0,.26)'; c.beginPath(); c.ellipse(x, y, w, 2.6, 0, 0, TAU); c.fill(); };
const stick = (c, x0, y0, x1, y1, col, lw = 1.6) => {
  c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = lw + 1.4; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  c.strokeStyle = col; c.lineWidth = lw; c.stroke();
};
const PROP = {
  crates(c, x, y) {
    shade(c, x + 2, y, 15);
    for (const [dx, dy, col] of [[-12, -11, SIGN], [-10, -21.5, '#2a62c9'], [1, -10, RED]]) {
      box(c, x + dx, y + dy, 17, 11, 1.5, col, 1.1);
      c.fillStyle = 'rgba(0,0,0,.28)'; for (let n = 0; n < 3; n++) c.fillRect(x + dx + 2.4 + n * 4.6, y + dy + 3, 3, 3.6);
    }
  },
  cones(c, x, y) {
    for (const [dx, dy] of [[-5, 0], [5, -6]]) {
      const px = x + dx, py = y + dy;
      shade(c, px, py + 1, 6); poly(c, [[px - 4.5, py], [px + 4.5, py], [px + 1.3, py - 12], [px - 1.3, py - 12]], '#f2681f', 1);
      c.fillStyle = PAPER; c.fillRect(px - 2.6, py - 7, 5.2, 2.2); box(c, px - 6, py - 1, 12, 2.6, 1, '#f2681f', 0.9);
    }
  },
  vending(c, x, y, col = RED) {
    shade(c, x, y + 1, 12); box(c, x - 10, y - 36, 20, 36, 2, col, 1.3);
    box(c, x - 7.5, y - 33, 15, 15, 1, '#bfe3f5', 0.9);
    for (let n = 0; n < 6; n++) disc(c, x - 5 + (n % 3) * 5, y - 29.5 + Math.floor(n / 3) * 7, 1.7, [SIGN, '#2f9e6b', '#f2681f'][n % 3], 0);
    box(c, x - 7, y - 15, 8, 2.2, 0.8, PAPER, 0.6); box(c, x - 6, y - 8, 12, 5, 1, IRON, 0.8);
  },
  shrub(c, x, y, a = '#2f7d5b', b = '#3f9a6a') {
    shade(c, x, y + 1, 9); poly(c, [[x - 7, y - 9], [x + 7, y - 9], [x + 5, y], [x - 5, y]], '#b5622a', 1.1);
    disc(c, x - 3.5, y - 14, 5.5, a, 1.1); disc(c, x + 3.5, y - 14, 5.5, a, 1.1); disc(c, x, y - 19, 6, b, 1.1);
  },
  bench(c, x, y, cat = true, snow = false) {
    shade(c, x, y, 17);
    box(c, x - 13, y - 7, 2.4, 7, 0.8, IRON, 0.8); box(c, x + 10.6, y - 7, 2.4, 7, 0.8, IRON, 0.8);
    box(c, x - 16, y - 11, 32, 4.6, 1.5, '#b98a5a', 1.2); box(c, x - 16, y - 18, 32, 3.6, 1.5, '#b98a5a', 1.2);
    if (snow) box(c, x - 15, y - 20.8, 30, 3.6, 1.8, '#ffffff', 0.9);
    if (!cat) return;
    stick(c, x + 10, y - 14, x + 13.4, y - 19.4, '#f2a23a', 0.9);
    ell(c, x + 5, y - 14.5, 5.4, 3.6, '#f2a23a', 1); disc(c, x, y - 17, 3.3, '#f2a23a', 1);
    poly(c, [[x - 2.6, y - 19], [x - 1.6, y - 22.4], [x, y - 19.6]], '#f2a23a', 0.8); poly(c, [[x + 0.2, y - 19.6], [x + 1.8, y - 22.4], [x + 2.6, y - 19]], '#f2a23a', 0.8);
  },
  bike(c, x, y, col = '#2f9e6b') {
    shade(c, x, y + 1, 15);
    c.strokeStyle = INK; c.lineWidth = 1.5; for (const dx of [-9, 9]) { c.beginPath(); c.arc(x + dx, y - 6, 6, 0, TAU); c.stroke(); }
    c.strokeStyle = col; c.lineWidth = 1.8; c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 9, y - 6); c.lineTo(x - 3, y - 15); c.lineTo(x + 6, y - 15); c.lineTo(x + 9, y - 6); c.moveTo(x - 3, y - 15); c.lineTo(x + 1, y - 6); c.lineTo(x + 6, y - 15); c.stroke();
    c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - 5, y - 17.5); c.lineTo(x - 0.5, y - 17.5); c.moveTo(x + 6, y - 15); c.lineTo(x + 7, y - 19); c.lineTo(x + 10, y - 19.5); c.stroke();
  },
  postbox(c, x, y) {
    shade(c, x, y + 1, 8); box(c, x - 1.5, y - 8, 3, 8, 0.8, IRON, 0.8); box(c, x - 7.5, y - 25, 15, 18, 3, RED, 1.2);
    box(c, x - 5, y - 21, 10, 2, 0.8, INK, 0); c.fillStyle = PAPER; c.fillRect(x - 4.5, y - 16, 9, 5);
  },
  hydrant(c, x, y) { shade(c, x, y + 1, 6); box(c, x - 3.5, y - 11, 7, 11, 2, RED, 1.1); box(c, x - 5.5, y - 8, 11, 3, 1.2, RED, 1); disc(c, x, y - 12, 3, RED, 1); },
  jars(c, x, y) { // crocks of sauce, the kind every yard used to have
    shade(c, x, y, 16);
    for (const [dx, r, h] of [[-8, 7, 16], [7, 8.5, 20], [-1, 5.4, 11]]) {
      ell(c, x + dx, y - h / 2, r, h / 2, '#6b4a36', 1.2); box(c, x + dx - r * 0.72, y - h - 1.4, r * 1.44, 3, 1.3, '#4f3527', 1);
      c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(x + dx - r * 0.55, y - h * 0.78, 1.6, h * 0.42);
    }
  },
  stoneLantern(c, x, y) {
    shade(c, x, y, 8); box(c, x - 6, y - 3, 12, 3, 1, '#8f949c', 1); box(c, x - 2.4, y - 13, 4.8, 10.4, 1, '#a3a8b0', 1);
    box(c, x - 5.5, y - 23, 11, 10, 1.5, '#a3a8b0', 1.1); box(c, x - 2.8, y - 21, 5.6, 6, 1, '#ffe27a', 0.8);
    poly(c, [[x - 9.5, y - 23], [x + 9.5, y - 23], [x + 3, y - 30], [x - 3, y - 30]], '#8f949c', 1.1); disc(c, x, y - 31.4, 1.9, '#8f949c', 0.9);
  },
  scooter(c, x, y) { // the delivery scooter, parked for a quick bite
    shade(c, x, y, 16);
    for (const dx of [-10, 10]) { disc(c, x + dx, y - 5, 5, IRON, 1.2); disc(c, x + dx, y - 5, 1.8, '#c9ced6', 0); }
    box(c, x - 10, y - 13, 17, 6.4, 2.6, RED, 1.1); box(c, x - 6, y - 16, 10, 3.4, 1.6, INK, 0);
    box(c, x - 16, y - 25, 12, 11, 1.5, PAPER, 1.1); c.fillStyle = RED; c.fillRect(x - 14, y - 21.6, 8, 1.8);
    poly(c, [[x + 4, y - 8], [x + 9.5, y - 8], [x + 11.5, y - 21], [x + 8.5, y - 21]], RED, 1.1);
    stick(c, x + 6.5, y - 23, x + 13, y - 22, '#5d626c', 1.2); disc(c, x + 12.6, y - 16.6, 1.7, '#ffe27a', 0.8);
  },
  phoneBooth(c, x, y) {
    shade(c, x, y + 1, 11); box(c, x - 9, y - 38, 18, 38, 2, '#2f9e6b', 1.3); box(c, x - 6.5, y - 31, 13, 24, 1, '#bfe3f5', 0.9);
    box(c, x - 10, y - 41, 20, 5, 1.5, PAPER, 1.1); c.fillStyle = INK; c.fillRect(x - 5, y - 39.2, 10, 1.4);
    box(c, x - 2.8, y - 27, 5.6, 9, 1, IRON, 0.8); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x - 5.4, y - 30, 2, 21);
  },
  snowman(c, x, y, s = 1) {
    shade(c, x, y, 9 * s); disc(c, x, y - 7 * s, 8 * s, '#ffffff', 1.2);
    stick(c, x - 5 * s, y - 13 * s, x - 12 * s, y - 19 * s, '#6b4a2b', 1); stick(c, x + 5 * s, y - 13 * s, x + 12 * s, y - 20 * s, '#6b4a2b', 1);
    disc(c, x, y - 18.5 * s, 5.8 * s, '#ffffff', 1.2);
    box(c, x - 5.6 * s, y - 15.4 * s, 11.2 * s, 2.8 * s, 1.3, RED, 0.8); box(c, x + 1.6 * s, y - 14.6 * s, 2.6 * s, 6 * s, 1, RED, 0.7);
    box(c, x - 4 * s, y - 30 * s, 8 * s, 7 * s, 1, IRON, 0.9); box(c, x - 6.4 * s, y - 24.4 * s, 12.8 * s, 2 * s, 0.9, IRON, 0.8);
    c.fillStyle = INK; c.beginPath(); c.arc(x - 2 * s, y - 19.6 * s, 0.9 * s, 0, TAU); c.arc(x + 2 * s, y - 19.6 * s, 0.9 * s, 0, TAU); c.fill();
    c.beginPath(); c.arc(x, y - 9 * s, 0.9 * s, 0, TAU); c.arc(x, y - 5.4 * s, 0.9 * s, 0, TAU); c.fill();
    poly(c, [[x, y - 18.4 * s], [x + 5 * s, y - 17.4 * s], [x, y - 16.6 * s]], '#f2681f', 0.7);
  },
  snowPile(c, x, y) {
    c.beginPath(); c.moveTo(x - 15, y); c.quadraticCurveTo(x - 11, y - 13, x - 2, y - 10); c.quadraticCurveTo(x + 6, y - 17, x + 14, y); c.closePath(); paint(c, '#ffffff', 1.2);
    c.fillStyle = '#cfdcea'; c.fillRect(x - 9, y - 4, 6, 1.2); c.fillRect(x + 1, y - 7, 5, 1.2);
    stick(c, x + 9, y - 7, x + 15, y - 25, '#b98a5a', 1.5); box(c, x + 5.4, y - 10, 7.4, 7.4, 1.5, RED, 1);
  },
  sled(c, x, y) {
    shade(c, x, y, 13);
    c.strokeStyle = INK; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 12, y - 1); c.lineTo(x + 9, y - 1); c.quadraticCurveTo(x + 14.5, y - 1, x + 13, y - 7); c.stroke();
    box(c, x - 11, y - 7.4, 20, 4, 1.5, RED, 1.1); c.fillStyle = INK; c.fillRect(x - 8, y - 3.6, 1.3, 2.6); c.fillRect(x + 4, y - 3.6, 1.3, 2.6);
    box(c, x - 7, y - 16, 10, 8.6, 1, '#2f9e6b', 1); c.fillStyle = SIGN; c.fillRect(x - 2.8, y - 16, 1.8, 8.6); c.fillRect(x - 7, y - 12.4, 10, 1.6);
  },
  firewood(c, x, y) {
    shade(c, x, y, 13);
    for (const [dx, dy] of [[-8, -4], [0, -4], [8, -4], [-4, -11], [4, -11], [0, -18]]) { disc(c, x + dx, y + dy, 4, '#b98a5a', 1); disc(c, x + dx, y + dy, 1.6, '#8a6233', 0); }
    box(c, x - 5.5, y - 24.6, 11, 3.6, 1.8, '#ffffff', 0.9);
  },
  flowerPots(c, x, y, col = '#f6b6c8') {
    shade(c, x, y, 15);
    for (const dx of [-9.5, 0, 9.5]) {
      poly(c, [[x + dx - 4, y - 7], [x + dx + 4, y - 7], [x + dx + 3, y], [x + dx - 3, y]], '#b5622a', 1); disc(c, x + dx, y - 11.4, 4.8, '#3f9a6a', 1);
      for (const [fx, fy] of [[-2.4, -12.8], [2.3, -11.2], [0, -15]]) disc(c, x + dx + fx, y + fy, 1.7, dx ? col : PAPER, 0);
    }
  },
  picnic(c, x, y) { // a checked mat, a basket, rice cakes in three colours
    poly(c, [[x - 16, y - 10], [x + 13, y - 12], [x + 17, y - 1], [x - 13, y + 1]], PAPER, 1.1);
    c.save(); c.beginPath(); c.moveTo(x - 16, y - 10); c.lineTo(x + 13, y - 12); c.lineTo(x + 17, y - 1); c.lineTo(x - 13, y + 1); c.closePath(); c.clip();
    c.fillStyle = 'rgba(216,52,43,.45)'; for (let n = 0; n < 5; n++) c.fillRect(x - 15 + n * 7.4, y - 13, 3.4, 15); for (let n = 0; n < 2; n++) c.fillRect(x - 17, y - 9 + n * 5.4, 35, 2.2);
    c.restore();
    box(c, x - 2, y - 15, 11, 8, 1.6, '#b98a5a', 1); c.strokeStyle = INK; c.lineWidth = 1.1; c.beginPath(); c.arc(x + 3.5, y - 15, 4, Math.PI, 0); c.stroke();
    disc(c, x - 9, y - 5.4, 2.4, '#f6b6c8', 0.8); disc(c, x - 5, y - 3.6, 2.4, PAPER, 0.8); disc(c, x - 9.6, y - 1.6, 2.4, '#7fbf5a', 0.8);
    box(c, x + 10.4, y - 9, 3, 6, 1, '#2f9e6b', 0.8);
  },
  umbrellaStand(c, x, y) {
    shade(c, x, y, 8);
    for (const [dx, col, a] of [[-4, RED, -0.25], [0, SIGN, 0.05], [4, '#2a62c9', 0.3]]) {
      c.save(); c.translate(x + dx, y - 8); c.rotate(a); box(c, -1.9, -17, 3.8, 17, 1.9, col, 0.9);
      c.strokeStyle = INK; c.lineWidth = 1.1; c.beginPath(); c.arc(1.7, -18.6, 1.8, Math.PI, 0); c.stroke(); c.restore();
    }
    poly(c, [[x - 7, y - 11], [x + 7, y - 11], [x + 5.5, y], [x - 5.5, y]], '#5d626c', 1.1); c.fillStyle = '#7b808a'; c.fillRect(x - 6, y - 7, 12, 1.2);
  },
  boots(c, x, y) { // yellow boots left standing in a puddle
    c.fillStyle = 'rgba(150,195,215,.32)'; c.beginPath(); c.ellipse(x, y - 1, 16, 5, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(210,235,245,.5)'; c.lineWidth = 1; c.beginPath(); c.ellipse(x + 5, y - 1, 6, 2, 0, 0, TAU); c.stroke();
    for (const dx of [-7, 0]) { box(c, x + dx - 2.4, y - 14, 4.8, 11, 1.5, SIGN, 1); box(c, x + dx - 2.4, y - 5.6, 7.6, 4.6, 1.9, SIGN, 1); c.fillStyle = INK; c.fillRect(x + dx - 2.4, y - 12.4, 4.8, 1.2); }
  },
  frog(c, x, y) {
    ell(c, x, y - 1, 10, 4, '#3f9a6a', 0.9);
    ell(c, x, y - 5, 6, 4.2, '#7fbf5a', 1); disc(c, x - 3, y - 9, 2.2, '#7fbf5a', 0.9); disc(c, x + 3, y - 9, 2.2, '#7fbf5a', 0.9);
    c.fillStyle = INK; c.beginPath(); c.arc(x - 3, y - 9.2, 0.9, 0, TAU); c.arc(x + 3, y - 9.2, 0.9, 0, TAU); c.fill();
    c.strokeStyle = INK; c.lineWidth = 0.8; c.beginPath(); c.arc(x, y - 5.6, 2.6, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
  },
  boat(c, x, y, afloat = false) {
    if (!afloat) shade(c, x, y, 19);
    c.beginPath(); c.moveTo(x - 19, y - 11); c.lineTo(x + 19, y - 11); c.quadraticCurveTo(x + 16, y, x + 9, y); c.lineTo(x - 11, y); c.quadraticCurveTo(x - 17, y - 2, x - 19, y - 11); c.closePath(); paint(c, '#2a62c9', 1.3);
    c.fillStyle = PAPER; c.fillRect(x - 17.6, y - 10.4, 35.4, 2.6); c.fillStyle = RED; c.fillRect(x - 13.5, y - 3.6, 24, 1.5);
    box(c, x - 6, y - 13.6, 12, 2.8, 1, '#b98a5a', 0.9);
    stick(c, x - 13, y - 21, x + 12, y - 12, '#b98a5a', 1.4); ell(c, x - 14.5, y - 21.6, 3.6, 2, '#b98a5a', 0.9, 0.35);
    if (afloat) { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 15, y + 1.8); c.lineTo(x + 13, y + 1.8); c.stroke(); }
  },
  fishCrates(c, x, y) {
    shade(c, x, y, 15);
    for (const [dx, dy] of [[-13, -9], [1, -9], [-6, -18]]) {
      box(c, x + dx, y + dy, 13, 9, 1.2, '#f2f8fb', 1.1); c.fillStyle = '#58b7e0'; c.fillRect(x + dx + 1.4, y + dy + 1.4, 10.2, 3);
      for (let n = 0; n < 2; n++) ell(c, x + dx + 4 + n * 5, y + dy + 3, 2.4, 1.2, '#9aa0aa', 0.6);
    }
  },
  buoys(c, x, y) { // a heap of net and its floats
    shade(c, x, y, 13);
    c.beginPath(); c.moveTo(x - 13, y); c.quadraticCurveTo(x - 7, y - 13, x + 2, y - 9); c.quadraticCurveTo(x + 10, y - 10, x + 13, y); c.closePath(); paint(c, '#3f7a66', 1.1);
    c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 0.8; for (let n = 0; n < 4; n++) { c.beginPath(); c.moveTo(x - 10 + n * 6, y - 1); c.lineTo(x - 6 + n * 6, y - 8); c.stroke(); }
    for (const [dx, dy, col] of [[-7, -8, '#f2681f'], [1, -11, PAPER], [8, -5.6, '#f2681f']]) disc(c, x + dx, y + dy, 3.3, col, 1);
  },
  gullPost(c, x, y) { // a mooring post, and the gull that owns it
    shade(c, x, y, 5); box(c, x - 2.8, y - 20, 5.6, 20, 1.2, '#8a6a48', 1.1); c.fillStyle = '#d9c7a0'; c.fillRect(x - 2.8, y - 14, 5.6, 1.4); c.fillRect(x - 2.8, y - 11.4, 5.6, 1.4);
    ell(c, x - 0.6, y - 24, 5.6, 3.7, '#ffffff', 1); ell(c, x - 2.4, y - 24.4, 3.6, 2, '#9aa0aa', 0.7); disc(c, x + 3.8, y - 27.6, 2.7, '#ffffff', 1);
    poly(c, [[x + 6, y - 28.4], [x + 9.6, y - 27.4], [x + 6, y - 26.6]], SIGN, 0.7); disc(c, x + 4.4, y - 28.2, 0.7, INK, 0);
  },
  lifeRing(c, x, y) {
    shade(c, x, y, 6); box(c, x - 1.6, y - 22, 3.2, 22, 1, '#8a6a48', 1); box(c, x - 6, y - 2.4, 12, 2.6, 1, '#6b4f36', 0.9);
    disc(c, x, y - 22, 8.4, RED, 1.2);
    c.fillStyle = PAPER; c.fillRect(x - 1.8, y - 30.2, 3.6, 4.4); c.fillRect(x - 1.8, y - 18.2, 3.6, 4.4); c.fillRect(x - 8.2, y - 23.8, 4.4, 3.6); c.fillRect(x + 3.8, y - 23.8, 4.4, 3.6);
    disc(c, x, y - 22, 3.8, '#dcc48f', 1);
  },
  anchor(c, x, y) {
    shade(c, x, y, 10);
    for (const [col, lw] of [[INK, 4.6], ['#7b808a', 2.4]]) {
      c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y - 23); c.lineTo(x, y - 3); c.moveTo(x - 6, y - 18); c.lineTo(x + 6, y - 18); c.moveTo(x + 9, y - 10); c.arc(x, y - 10, 9, 0, Math.PI); c.stroke();
      c.beginPath(); c.arc(x, y - 26, 2.8, 0, TAU); c.stroke();
    }
  },
  leafPile(c, x, y, rake = false) {
    c.beginPath(); c.moveTo(x - 14, y); c.quadraticCurveTo(x - 9, y - 12, x, y - 10); c.quadraticCurveTo(x + 9, y - 14, x + 14, y); c.closePath(); paint(c, '#e0662a', 1.2);
    for (let n = 0; n < 9; n++) { c.fillStyle = [RED, '#f5b921', '#b5622a'][n % 3]; c.beginPath(); c.ellipse(x - 10 + n * 2.6, y - 2.4 - ((n * 5) % 7), 2, 1.2, n, 0, TAU); c.fill(); }
    if (rake) { stick(c, x + 8, y - 4, x + 16, y - 27, '#b98a5a', 1.4); box(c, x + 3, y - 6, 9, 2.4, 1, IRON, 0.8); c.fillStyle = INK; for (let n = 0; n < 4; n++) c.fillRect(x + 4 + n * 2.2, y - 4, 0.9, 3); }
  },
  persimmons(c, x, y) { // a basket heaped with persimmons
    shade(c, x, y, 11); poly(c, [[x - 10, y - 9], [x + 10, y - 9], [x + 7.5, y], [x - 7.5, y]], '#b98a5a', 1.1);
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.8; for (let n = 0; n < 4; n++) { c.beginPath(); c.moveTo(x - 6 + n * 4, y - 8); c.lineTo(x - 5 + n * 3.4, y - 1); c.stroke(); }
    for (const [dx, dy] of [[-6, -11], [0, -12.6], [6, -11], [-3, -15.6], [3, -15.6]]) { disc(c, x + dx, y + dy, 3.4, '#f2681f', 0.9); c.fillStyle = '#2f7d5b'; c.fillRect(x + dx - 1.2, y + dy - 3.6, 2.4, 1.3); }
  },
  balloons(c, x, y) {
    shade(c, x, y, 6); box(c, x - 4, y - 5, 8, 5, 1.2, IRON, 0.9);
    for (const [dx, dy, col] of [[-8, -27, RED], [0, -33, SIGN], [8, -26, '#58b7e0'], [-2, -22, '#2f9e6b']]) {
      c.strokeStyle = INK; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + dx, y + dy + 6.4); c.stroke();
      ell(c, x + dx, y + dy, 5.4, 6.4, col, 1.1); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(x + dx - 1.8, y + dy - 2.2, 1.1, 1.9, 0.4, 0, TAU); c.fill();
    }
  },
  drum(c, x, y) { // the big drum on its stand
    shade(c, x, y, 12); stick(c, x - 8, y - 9, x - 11, y, '#8a6a48', 1.6); stick(c, x + 8, y - 9, x + 11, y, '#8a6a48', 1.6);
    disc(c, x, y - 17, 11.5, '#b3261e', 1.3); disc(c, x, y - 17, 8.6, PAPER, 1);
    c.fillStyle = RED; c.beginPath(); c.arc(x, y - 17, 4.4, Math.PI, 0); c.fill(); c.fillStyle = '#2a62c9'; c.beginPath(); c.arc(x, y - 17, 4.4, 0, Math.PI); c.fill();
    c.fillStyle = SIGN; for (let n = 0; n < 8; n++) { c.beginPath(); c.arc(x + Math.cos((n * Math.PI) / 4) * 10, y - 17 + Math.sin((n * Math.PI) / 4) * 10, 0.9, 0, TAU); c.fill(); }
    stick(c, x + 9, y - 30, x + 15, y - 22, '#d9b98a', 1.2);
  },
  lanternStand(c, x, y, top = RED, bottom = '#2a62c9') { // a silk lantern on a pole
    shade(c, x, y, 6); box(c, x - 1.4, y - 34, 2.8, 34, 1, '#7a5a3c', 1); box(c, x - 5, y - 2.4, 10, 2.6, 1, '#5a3a28', 0.9);
    stick(c, x, y - 33, x + 9, y - 35, '#7a5a3c', 1.2);
    c.strokeStyle = INK; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x + 8.6, y - 35); c.lineTo(x + 8.6, y - 31); c.stroke();
    box(c, x + 4, y - 31, 9.2, 13, 3, bottom, 1.1);
    c.save(); c.beginPath(); c.rect(x + 3, y - 32, 12, 7); c.clip(); box(c, x + 4, y - 31, 9.2, 13, 3, top, 1.1); c.restore();
    c.fillStyle = SIGN; c.fillRect(x + 7.8, y - 18, 1.6, 5);
  },
  goldfish(c, x, y) { // scoop a goldfish, win a prize
    shade(c, x, y, 16); ell(c, x, y - 5, 15, 6.4, '#2a62c9', 1.2); ell(c, x, y - 6.4, 12.4, 4.4, '#9fd8f5', 0.9);
    for (const [dx, dy, col] of [[-6, -7, '#f2681f'], [2, -5.6, RED], [7, -7.6, '#f2681f']]) { ell(c, x + dx, y + dy, 2.4, 1.3, col, 0.6); poly(c, [[x + dx - 2.2, y + dy], [x + dx - 4.4, y + dy - 1.4], [x + dx - 4.4, y + dy + 1.4]], col, 0.5); }
    stick(c, x + 12, y - 9, x + 17, y - 19, '#d9b98a', 1); disc(c, x + 11, y - 8.4, 3, PAPER, 0.8);
  },
};

// The pavement along the big road, from x0 to x1: slabs, then a line of kerb stones.
function pavement(c, theme, x0, x1) {
  c.fillStyle = theme.street; c.fillRect(x0, ROAD - 1, x1 - x0, 15);
  c.fillStyle = theme.block; c.globalAlpha = 0.5;
  for (let x = Math.floor(x0 / 15) * 15 - 6; x < x1; x += 15) { c.fillRect(x + 0.8, ROAD - 0.2, 13.4, 6); c.fillRect(x + 8.3, ROAD + 6.6, 13.4, 5.6); }
  c.globalAlpha = 1;
  c.fillStyle = '#b9b3a6'; c.fillRect(x0, ROAD + 12.6, x1 - x0, 2.8);
  c.fillStyle = 'rgba(29,26,22,.6)'; for (let x = Math.floor(x0 / 22) * 22; x < x1; x += 22) c.fillRect(x, ROAD + 12.6, 0.9, 2.8);
}

const PIC_X = 66, PIC_Y = 112, PIC_W = 132, PIC_H = 120;      // a stall's picture: where (0, 0) is in it, and its size

// ---------- the scene ----------

export class Scene {
  constructor(canvas) {
    this.cv = canvas;
    this.c = canvas.getContext('2d');
    this.vis = new Map();
    this.floaters = [];
    this.parts = [];
    this.snow = [];
    this.bounce = new Array(C.STALLS.length).fill(9);
    this.payAcc = C.STALLS.map(() => ({ sum: 0, vip: false, wait: 0 }));
    this.selected = -1;
    this.t = 0;
    this.scale = 1; this.ox = 0; this.oy = 0;
    this.viewH = 0;            // how much of the alley (from the big road upward) the camera shows
    this.bg = null; this.bgKey = '';
    this.frameNo = 0;
    this.pics = [];                     // one picture per stall
    this.sheet = null; this.sheetKey = ''; this.sheetK = 1; this.sheetDone = null;   // the sheet of visitor looks
    this.owner = { x: HOME.x, y: HOME.y, tx: HOME.x, ty: HOME.y, hold: 0, at: -1, face: -1, moving: false, say: null, cheer: 0, dizzy: 0 };
    this.cat = null; this.catIn = 18 + Math.random() * 25;      // the cat, and how long until it next comes by
    this.secret = null;                 // what the landmark is doing after a tap
    this.disco = 0;                     // seconds of dancing left
    this.giftAt = null; this.taleAt = [];
    this.xmas = false;                  // the owner wears a Santa hat
    for (let n = 0; n < 46; n++) this.snow.push({ x: Math.random() * W, y: Math.random() * H, r: 0.9 + Math.random() * 1.5, v: 12 + Math.random() * 20, p: Math.random() * TAU });
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = this.cv.clientWidth, h = this.cv.clientHeight;
    if (!w || !h) return false;
    if (this.cv.width !== Math.round(w * dpr) || this.cv.height !== Math.round(h * dpr)) {
      this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    }
    this.dpr = dpr;
    // Fit the part of the alley that is in use; the gate stays at the bottom while it grows upward.
    this.scale = Math.min(w / W, h / (this.viewH || H));
    this.ox = (w - W * this.scale) / 2;
    this.oy = H * this.scale >= h ? h - H * this.scale : (h - H * this.scale) / 2;
    return true;
  }

  // The camera shows the rows that have a stall or the next plot for rent, and widens as the alley grows.
  frameAlley(g, dt) {
    let top = 0;
    g.stalls.forEach((s, i) => { if (s.open || C.canOpen(g, i)) top = Math.max(top, C.rowOf(i)); });
    const want = Math.min(H, H - baseY(top) + SH + 16);
    this.viewH = this.viewH ? this.viewH + (want - this.viewH) * (1 - Math.exp(-2.5 * dt)) : want;
  }

  // What is under a tap, in screen pixels relative to the canvas.
  hit(px, py) {
    const x = (px - this.ox) / this.scale, y = (py - this.oy) / this.scale;
    if (this.busShown && x > BUS.x - 12 && x < BUS.x + BUS.w + 14 && y > BUS.y - 32 && y < BUS.y + BUS.h + 10) return { type: 'bus' };
    if (this.giftAt && Math.hypot(x - this.giftAt[0], y - (this.giftAt[1] - 7)) < 18) return { type: 'gift' };
    if (this.cat && Math.hypot(x - this.cat.x, y - (this.cat.y - 7)) < 15) return { type: 'cat' };
    for (const p of [...(this.taleAt || [])].sort((a, b) => b.y - a.y)) if (Math.abs(x - p.x) < 12 && y > p.y - 50 && y < p.y + 4) return { type: 'tale', k: p.k };
    const o = this.owner;
    if (o.at < 0 && !o.moving && Math.abs(x - o.x) < 11 && y > o.y - 40 && y < o.y + 4) return { type: 'owner' };
    if (Math.abs(x - ISLE.x) < 18 && y > ISLE.y - 62 && y < ISLE.y + 8) return { type: 'mark' };
    if (Math.abs(x - CX) < 59 && y > ROAD - 52 && y < ROAD - 30) return { type: 'gate' };
    for (let i = 0; i < C.STALLS.length; i++) {
      const b = stallBox(i);
      if (x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 4 && y <= b.y + b.h + 2) return { type: 'stall', i };
    }
    return null;
  }

  // ----- effects the app asks for -----
  float(x, y, text, color = SIGN, size = 14, rise = 20) { this.floaters.push({ x, y, text, color, size, rise, age: 0, life: 1.1 }); }
  // The owner says something, in a bubble over their head.
  say(text, life = 3) { this.owner.say = { text, t: 0, life }; }
  cheer(sec = 1.4) { this.owner.cheer = sec; }
  tapStall(i) {
    this.bounce[i] = 0;
    const a = anchor(i), e = twigEnd(i), o = this.owner;
    o.tx = e.x + (a.left ? 9 : -9); o.ty = a.y + 13; o.hold = 2.4; o.at = i;       // the owner runs over to help
    for (let n = 0; n < 5; n++) this.confetti(a.x + (Math.random() - 0.5) * 50, a.y - 34);
  }
  confetti(x, y) {
    const a = Math.random() * TAU, v = 30 + Math.random() * 50;
    const color = [SIGN, RED, PAPER, '#58b7e0'][(Math.random() * 4) | 0];
    this.parts.push({ kind: 'bit', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, age: 0, life: 0.5 + Math.random() * 0.3, color, r: 2 + Math.random() * 1.6, spin: Math.random() * 6 });
  }
  burst(i) {
    const a = anchor(i);
    for (let n = 0; n < 28; n++) this.confetti(a.x + (Math.random() - 0.5) * 80, a.y - 50 + (Math.random() - 0.5) * 40);
    this.bounce[i] = 0;
  }
  onPay(e) {
    const acc = this.payAcc[e.stall];
    acc.sum += e.amount; acc.vip = acc.vip || e.v.vip || e.v.group;
    const r = this.vis.get(e.v.id);
    if (r && (e.v.vip || Math.random() < 0.35)) this.parts.push({ kind: 'heart', x: r.x, y: r.y - 30, vx: (Math.random() - 0.5) * 8, vy: -22, age: 0, life: 0.8, r: e.v.vip ? 4.2 : 3, color: e.v.vip ? SIGN : RED });
  }
  onLost(e) {
    const r = this.vis.get(e.v.id);
    if (r) this.parts.push({ kind: 'sigh', x: r.x, y: r.y - 31, vx: 0, vy: -10, age: 0, life: 0.9, r: 3 });
  }

  // ----- hidden things -----
  // A puff of scraps: petals, snow, leaves, coins.
  spray(x, y, n, cols, spread) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU, v = 20 + Math.random() * 60;
      this.parts.push({ kind: 'bit', x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, age: 0, life: 0.9 + Math.random() * 0.8, color: cols[k % cols.length], r: 1.8 + Math.random() * 1.6, spin: Math.random() * 6 });
    }
  }
  coinRain() { this.spray(CX, H - this.viewH + 30, 70, ['#e39a12', SIGN, '#f5b921'], 320); }
  hearts(x, y, n = 3) {
    for (let k = 0; k < n; k++) this.parts.push({ kind: 'heart', x: x + (Math.random() - 0.5) * 14, y: y - k * 4, vx: (Math.random() - 0.5) * 10, vy: -20 - Math.random() * 8, age: 0, life: 0.9, r: 3.4, color: RED });
  }
  spin(sec = 2.6) { this.owner.dizzy = sec; }
  dance(sec = 16) { this.disco = sec; }
  // The special visitor that was just served gets a shower of scraps.
  hail(v) { const r = this.vis.get(v.id); if (r) this.spray(r.x, r.y - 24, 26, [SIGN, PAPER, RED, '#58b7e0'], 20); }
  // The cat lets itself be stroked. Returns false when there is no cat.
  pet() {
    const k = this.cat;
    if (!k) return false;
    k.love = 1.6; k.sit = Math.max(k.sit, 2.6); k.sat = true;
    this.hearts(k.x, k.y - 14);
    this.float(k.x, k.y - 20, '야옹', PAPER, 13, 12);
    return true;
  }
  // What the alley's landmark does when tapped. Returns false while it is still at it.
  playSecret(id) {
    if (this.secret) return false;
    const x = ISLE.x, y = ISLE.y + 4;
    this.secret = { id, t: 0, life: { moon: 5, dusk: 4, snow: 5.5, blossom: 2.5, rain: 6, sea: 5, maple: 5, fest: 4.6 }[id] || 3 };
    if (id === 'blossom') this.spray(x, y - 34, 64, ['#f6b6c8', '#fde3ea', '#e88aa0'], 46);
    if (id === 'snow') this.spray(x, y - 36, 34, ['#ffffff', '#eef3f7'], 34);
    if (id === 'maple') this.spray(x, y - 34, 34, [RED, '#f2681f', '#f5b921'], 34);
    if (id === 'dusk') this.float(x + 24, y - 66, '뻐꾹!', PAPER, 14, 12);
    if (id === 'moon') this.float(x + 28, y - 62, '쿵덕!', PAPER, 14, 12);
    if (id === 'sea') this.float(80, 446, '푸우', PAPER, 14, 14);
    if (id === 'fest') this.float(x, y - 66, '펑!', SIGN, 16, 14);
    return true;
  }

  drawSecret(c, dt) {
    const s = this.secret;
    if (!s) return;
    s.t += dt;
    if (s.t >= s.life) { this.secret = null; return; }
    const x = ISLE.x, y = ISLE.y + 4, t = s.t;
    const io = Math.min(1, t / 0.4, (s.life - t) / 0.4);            // comes in and goes out over 0.4 s
    c.lineCap = 'round';
    if (s.id === 'moon') { // the rabbit in the moon comes up to pound rice cake
      const ry = y - 58 + (1 - io) * 27;
      c.save(); c.beginPath(); c.rect(x - 34, y - 96, 68, 39); c.clip();
      poly(c, [[x + 4.6, ry], [x + 13.4, ry], [x + 11.8, ry - 6.4], [x + 6.2, ry - 6.4]], '#8a6a48', 1.1);
      ell(c, x - 3.4, ry - 16.6, 1.5, 4.6, PAPER, 1); ell(c, x - 0.2, ry - 16.6, 1.5, 4.6, PAPER, 1);
      ell(c, x - 4.4, ry - 4.4, 5.6, 5, PAPER, 1.1); disc(c, x - 1.6, ry - 10.4, 4.2, PAPER, 1.1);
      disc(c, x + 0.2, ry - 11, 0.8, INK, 0); disc(c, x - 0.6, ry - 9, 1, '#f2a08e', 0);
      c.save(); c.translate(x + 0.6, ry - 6.4); c.rotate(-1.25 + Math.abs(Math.sin(t * 7)) * 1.05);
      box(c, 0, -0.9, 9.4, 1.8, 0.9, '#b98a5a', 0.8); box(c, 7.6, -3.6, 4.2, 7.2, 1.2, '#7a5a3c', 0.9);
      c.restore(); c.restore();
    } else if (s.id === 'dusk') { // the hands race round and a cuckoo calls time
      disc(c, x, y - 49, 9.6, PAPER, 1);
      c.fillStyle = INK; for (let n = 0; n < 12; n++) { const a = (n * Math.PI) / 6, w = n % 3 ? 0.9 : 1.7; c.fillRect(x + Math.cos(a) * 7.6 - w / 2, y - 49 + Math.sin(a) * 7.6 - w / 2, w, w); }
      c.strokeStyle = INK; c.lineWidth = 1.7; c.beginPath(); c.moveTo(x, y - 49); c.lineTo(x + Math.cos(t * 1.1) * 4.6, y - 49 + Math.sin(t * 1.1) * 4.6); c.stroke();
      c.lineWidth = 1.1; c.beginPath(); c.moveTo(x, y - 49); c.lineTo(x + Math.cos(t * 13) * 6.8, y - 49 + Math.sin(t * 13) * 6.8); c.stroke(); disc(c, x, y - 49, 1.3, RED, 0);
      const bx = x + 2 + io * (4 + 4 * Math.abs(Math.sin(t * 6)));
      disc(c, bx, y - 67, 3, SIGN, 1); poly(c, [[bx + 2.6, y - 68], [bx + 6, y - 67], [bx + 2.6, y - 66]], '#f2681f', 0.8); disc(c, bx + 0.9, y - 67.7, 0.6, INK, 0);
      box(c, x - 4.8, y - 71.6, 9.6, 9.4, 1.4, '#24483a', 1.1); poly(c, [[x - 6.4, y - 71], [x + 6.4, y - 71], [x, y - 77.4]], RED, 1.1);
    } else if (s.id === 'snow') { // presents drop out of the branches
      [[-15, 1, RED, SIGN], [13, 2, '#2a62c9', PAPER], [-2, 6, '#2f9e6b', RED]].forEach(([dx, dy, col, rib], n) => {
        const f = Math.min(1, Math.max(0, (t - n * 0.2) / 0.5));
        if (f <= 0) return;
        const hop = f < 1 ? 0 : Math.sin(Math.min(1, (t - n * 0.2 - 0.5) / 0.3) * Math.PI) * 3;
        const gx = x + dx, gy = y + dy - (1 - f * f) * 34 - hop;
        c.globalAlpha = Math.min(1, (s.life - t) / 0.4);
        box(c, gx - 5, gy - 8, 10, 8, 1, col, 1.1); c.fillStyle = rib; c.fillRect(gx - 1, gy - 7.4, 2, 6.8); c.fillRect(gx - 4.4, gy - 5, 8.8, 1.6);
        disc(c, gx - 1.7, gy - 9, 1.5, rib, 0.7); disc(c, gx + 1.7, gy - 9, 1.5, rib, 0.7);
      });
      c.globalAlpha = 1;
    } else if (s.id === 'rain') { // the rain lets up for a moment
      c.globalAlpha = Math.min(1, t / 0.8, (s.life - t) / 0.8) * 0.9; c.lineCap = 'butt'; c.lineWidth = 3.2;
      [RED, '#f2681f', SIGN, '#2f9e6b', '#58b7e0', '#2a62c9'].forEach((col, n) => { c.strokeStyle = col; c.beginPath(); c.arc(x, y - 26, 54 - n * 3, Math.PI, TAU); c.stroke(); });
      c.globalAlpha = 1; c.lineCap = 'round';
    } else if (s.id === 'sea') { // a whale surfaces in the harbour and blows
      const wx = 80, wy = 473 - io * 6, h = 11 + Math.sin(t * 9) * 2;
      c.globalAlpha = io;
      poly(c, [[wx - 13, wy - 2], [wx - 21, wy - 9], [wx - 17, wy - 2.4], [wx - 22, wy + 1]], '#3f5f8a', 1.1);
      c.beginPath(); c.ellipse(wx, wy, 14.5, 7.6, 0, Math.PI, TAU); c.closePath(); paint(c, '#3f5f8a', 1.3);
      disc(c, wx + 8.6, wy - 2.8, 0.9, INK, 0);
      c.strokeStyle = '#eaf7fd'; c.lineWidth = 1.8;
      for (const d of [-1, 0, 1]) { c.beginPath(); c.moveTo(wx + 2, wy - 7.6); c.quadraticCurveTo(wx + 2 + d * 3, wy - 7.6 - h, wx + 2 + d * 8, wy - 7.6 - h * 0.55); c.stroke(); }
      c.lineWidth = 1.1; c.beginPath(); c.ellipse(wx, wy + 0.6, 17 + Math.sin(t * 4) * 1.5, 2.2, 0, 0, TAU); c.stroke();
      c.globalAlpha = 1;
    } else if (s.id === 'maple') { // a squirrel comes down the trunk with an acorn
      const down = Math.min(1, t / 1.1), over = Math.min(1, Math.max(0, (t - 1.1) / 0.4));
      const sx = x + 3.4 + over * 9, sy = y - 25 + down * 24 - Math.sin(over * Math.PI) * 4;
      c.globalAlpha = Math.min(1, (s.life - t) / 0.4);
      ell(c, sx - 3.8, sy - 6 + Math.sin(t * 8) * 0.6, 2.8, 5.2, '#b9692a', 1, -0.25);
      ell(c, sx, sy - 2.8, 3.8, 3.1, '#c97a35', 1); disc(c, sx + 3.2, sy - 6, 2.7, '#c97a35', 1);
      disc(c, sx + 2.2, sy - 8.6, 1, '#c97a35', 0.7); disc(c, sx + 4, sy - 6.4, 0.6, INK, 0);
      disc(c, sx + 6, sy - 3.4, 1.8, '#8a5a2b', 0.7); c.fillStyle = '#5a3a1e'; c.fillRect(sx + 4.2, sy - 5.4, 3.6, 1.3);
      c.globalAlpha = 1;
    } else if (s.id === 'fest') { // fireworks over the festival
      [[-44, -62, SIGN, 0], [40, -78, '#ff7a8a', 0.7], [-6, -100, '#7fd6f5', 1.4], [30, -40, PAPER, 2.1], [-30, -30, SIGN, 2.8]].forEach(([dx, dy, col, at]) => {
        const f = (t - at) / 1.5;
        if (f <= 0 || f >= 1) return;
        const rad = 30 * (1 - (1 - f) ** 3);
        c.globalAlpha = 1 - f * f; c.fillStyle = col;
        for (let n = 0; n < 14; n++) {
          const a = (n / 14) * TAU;
          for (const q of [1, 0.6]) { c.beginPath(); c.arc(x + dx + Math.cos(a) * rad * q, y + dy + Math.sin(a) * rad * q + f * f * 8, (q === 1 ? 2.1 : 1.4) * (1 - f * 0.5), 0, TAU); c.fill(); }
        }
      });
      c.globalAlpha = 1;
    }
  }

  // The alley's people stand about inside the gate once their stories have begun: its main person
  // (k -1) and two neighbours (k 0 and 1), with a mark over the head while a chapter waits.
  drawTale(c, g, theme) {
    const t = this.t;
    this.taleAt = [];
    const all = [[-1, C.storyAt(g), C.storyReady(g), 3, theme.id], ...[0, 1].map((k) => [k, C.sideAt(g, k), C.sideReady(g, k), C.SIDE_CH, C.sideId(theme.id, k)])];
    for (const [k, at, ready, full, who] of all) {
      if (!at && !ready) continue;
      const { x, y } = k < 0 ? TALE : SIDE_AT[k], hop = ready ? Math.abs(Math.sin(t * 4 + k)) : 0;
      this.taleAt.push({ x, y, k });
      shade(c, x, y + 0.6, 8.6);
      c.save(); c.translate(x, y - hop * 1.6); c.scale(0.76, 0.76);
      drawFolk(c, who, at >= full || this.disco > 0 ? 'joy' : 'smile');
      c.restore();
      if (ready) {
        const by = y - 47 - hop * 3, col = k < 0 ? SIGN : PAPER;
        c.beginPath(); c.moveTo(x - 4, by + 13); c.lineTo(x + 4, by + 13); c.lineTo(x, by + 18); c.closePath(); paint(c, col, 1.3);
        box(c, x - 8, by - 2, 16, 16, 3.4, col, 1.4);
        label(c, '!', x, by + 6.6, 13, RED);
      }
    }
  }

  // The bundle somebody left in the lane, knotted at the top, with a ring that runs down while it waits.
  drawGift(c, g) {
    this.giftAt = null;
    if (!g.gift) return;
    const [x, y0] = GIFT[g.gift.spot % GIFT.length], t = this.t, y = y0 - Math.abs(Math.sin(t * 3.2)) * 3;
    this.giftAt = [x, y0];
    shade(c, x, y0 + 1, 9);
    poly(c, [[x - 2.4, y - 12], [x - 8.4, y - 18.4], [x - 5.4, y - 11]], '#e88aa0', 1.1); poly(c, [[x + 2.4, y - 12], [x + 8.4, y - 18.4], [x + 5.4, y - 11]], '#e88aa0', 1.1);
    c.beginPath(); c.moveTo(x - 9.4, y - 1); c.quadraticCurveTo(x - 11, y - 11, x, y - 12.6); c.quadraticCurveTo(x + 11, y - 11, x + 9.4, y - 1); c.quadraticCurveTo(x, y + 2, x - 9.4, y - 1); c.closePath(); paint(c, RED, 1.4);
    disc(c, x, y - 12.4, 2.5, SIGN, 1);
    c.fillStyle = SIGN; for (const [dx, dy] of [[-4.6, -6], [4.2, -5], [0, -3], [-1.4, -8.6]]) { c.beginPath(); c.arc(x + dx, y + dy, 0.95, 0, TAU); c.fill(); }
    c.fillStyle = PAPER; this.star(c, x + 11, y - 17, 2.8, t * 2.4); this.star(c, x - 11.4, y - 8, 2, t * 2.4 + 1.4);
    c.lineCap = 'butt'; c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2.6; c.beginPath(); c.arc(x, y0 - 6, 15.4, 0, TAU); c.stroke();
    c.strokeStyle = SIGN; c.beginPath(); c.arc(x, y0 - 6, 15.4, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, g.gift.left / C.RULES.giftWait)); c.stroke();
    c.lineCap = 'round';
  }

  // A cat that crosses along the kerb now and then, and sits a while on the way.
  moveCat(dt) {
    const k = this.cat;
    if (!k) {
      this.catIn -= dt;
      if (this.catIn <= 0) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        this.cat = { x: dir > 0 ? -14 : W + 14, y: ROAD + 13, dir, sit: 0, stop: 120 + Math.random() * (W - 180), sat: false, coat: (Math.random() * 3) | 0, love: 0 };
      }
      return;
    }
    k.love -= dt;
    if (k.sit > 0) k.sit -= dt;
    else {
      k.x += k.dir * 27 * dt;
      if (!k.sat && (k.x - k.stop) * k.dir > 0) { k.sat = true; k.sit = 5; }
    }
    if (k.x < -22 || k.x > W + 22) { this.cat = null; this.catIn = 45 + Math.random() * 60; }
  }
  drawCat(c) {
    const k = this.cat;
    if (!k) return;
    const t = this.t, sit = k.sit > 0, col = ['#f2a04a', '#33333c', PAPER][k.coat], alt = [PAPER, PAPER, '#f2a04a'][k.coat];
    shade(c, k.x, k.y + 0.6, 8);
    c.save(); c.translate(k.x, k.y); c.scale(k.dir, 1);
    c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 3.6; c.beginPath(); c.moveTo(-5.4, -4.6); c.quadraticCurveTo(-11.5, -5, -10.4 + Math.sin(t * 3) * 1.6, -12.6); c.stroke();
    c.strokeStyle = col; c.lineWidth = 2.1; c.stroke();
    let hx = 7, hy = -9.6;
    if (sit) { ell(c, -0.6, -5.2, 5.8, 5.4, col, 1.1); ell(c, 1.6, -3.4, 2.6, 3, alt, 0); box(c, 1.4, -2.6, 2.2, 2.8, 1, col, 0.8); hx = 3.6; hy = -11.6; }
    else {
      const s = Math.sin(t * 13);
      for (const [lx, up] of [[-6.2, s], [-3.2, -s], [1.8, -s], [4.6, s]]) box(c, lx, -3.6 - Math.max(0, up) * 1.4, 2.1, 3.8, 1, col, 0.8);
      box(c, -7.4, -9.4, 13.4, 6.4, 3.1, col, 1.1); if (k.coat === 2) ell(c, -2, -6.8, 2.6, 1.9, alt, 0);
    }
    poly(c, [[hx - 4.2, hy - 2.2], [hx - 3.2, hy - 7], [hx - 0.6, hy - 3.6]], col, 0.9); poly(c, [[hx + 0.8, hy - 3.6], [hx + 3.4, hy - 7], [hx + 4.2, hy - 2.2]], col, 0.9);
    disc(c, hx, hy, 4.6, col, 1.1); ell(c, hx + 1, hy + 1.6, 2.5, 1.7, alt, 0);
    c.strokeStyle = k.coat === 1 ? SIGN : INK; c.fillStyle = c.strokeStyle; c.lineWidth = 0.9;
    if (k.love > 0) { for (const ex of [hx - 0.8, hx + 2.8]) { c.beginPath(); c.arc(ex, hy - 0.4, 1.1, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } }
    else { c.beginPath(); c.arc(hx - 0.8, hy - 0.8, 0.8, 0, TAU); c.arc(hx + 2.8, hy - 0.8, 0.8, 0, TAU); c.fill(); }
    disc(c, hx + 1.1, hy + 1.2, 0.6, '#f2a08e', 0);
    c.restore();
  }

  // The gate turned dance floor: coloured lights sweeping the lane, and a mirror ball over the board.
  drawDiscoFloor(c) {
    const t = this.t, cols = ['216,52,43', '255,210,31', '88,183,224', '47,158,107', '232,138,160'], a = Math.min(1, this.disco) * 0.3;
    for (let n = 0; n < 8; n++) {
      c.fillStyle = `rgba(${cols[(n + Math.floor(t * 2.5)) % cols.length]},${a})`;
      c.beginPath(); c.ellipse(CX + Math.sin(t * 2.1 + n * 1.9) * 70, ROAD - 30 - n * 56, 34, 11, 0, 0, TAU); c.fill();
    }
  }
  drawDiscoBall(c) {
    const t = this.t, x = CX, y = ROAD - 65;
    box(c, x - 1, y + 6, 2, 8, 0.8, IRON, 0.8);
    disc(c, x, y, 7.6, '#cfd6de', 1.3);
    c.strokeStyle = 'rgba(29,26,22,.35)'; c.lineWidth = 0.7;
    for (const d of [-3.6, 0, 3.6]) { c.beginPath(); c.moveTo(x - 7, y + d); c.lineTo(x + 7, y + d); c.stroke(); c.beginPath(); c.ellipse(x, y, Math.abs(Math.sin(t * 2 + d)) * 6 + 0.6, 7.4, 0, 0, TAU); c.stroke(); }
    [SIGN, '#58b7e0', '#e88aa0', PAPER].forEach((col, n) => { c.fillStyle = col; this.star(c, x + Math.cos(t * 3 + n * 1.57) * 12, y + Math.sin(t * 3 + n * 1.57) * 9, 2.6, t * 4 + n); });
  }

  // ----- the cached, never-moving part: ground, lanes, the big road, and the things left lying about -----
  background(theme) {
    const key = `${theme.name}|${this.cv.width}`;
    if (this.bgKey === key) return this.bg;
    const k = Math.min(3, this.cv.width / W);      // sharp enough for the closest the camera gets
    const cv = this.bg || document.createElement('canvas');
    cv.width = Math.ceil(W * k); cv.height = Math.ceil(H * k);
    const c = cv.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0);
    let seed = 12345;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    c.fillStyle = theme.ground; c.fillRect(0, 0, W, H);
    // grit, patches of newer tarmac, and hairline cracks
    for (let n = 0; n < 340; n++) {
      c.fillStyle = n % 3 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.16)';
      c.fillRect(rand() * W, rand() * H, 1 + rand() * 1.6, 1 + rand() * 1.2);
    }
    if (theme.light) { // on snow and sand: trails of footprints, ripples left by the wind
      for (let n = 0; n < 30; n++) {
        const fx = rand() * W, fy = rand() * (ROAD - 20);
        if (theme.id === 'snow') { c.fillStyle = 'rgba(90,120,150,.3)'; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(fx + k * 7, fy + (k % 2) * 4 - k * 3, 2.2, 1.3, -0.4, 0, TAU); c.fill(); } }
        else { c.strokeStyle = 'rgba(150,110,60,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(fx, fy); c.quadraticCurveTo(fx + 7, fy - 3, fx + 14, fy); c.stroke(); }
      }
    } else { // on tarmac: patches of newer tarmac, hairline cracks
      c.fillStyle = 'rgba(0,0,0,.1)';
      for (let n = 0; n < 6; n++) { rr(c, rand() * W, rand() * ROAD, 20 + rand() * 26, 10 + rand() * 14, 3); c.fill(); }
      c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 0.8; c.lineJoin = 'round';
      for (let n = 0; n < 16; n++) {
        let x = rand() * W, y = rand() * (ROAD - 30);
        c.beginPath(); c.moveTo(x, y);
        for (let k = 0; k < 4; k++) { x += (rand() - 0.5) * 22; y += 4 + rand() * 9; c.lineTo(x, y); }
        c.stroke();
      }
    }

    // paving: one tile of bricks (long boards by the sea), laid along every lane
    const bw = theme.planks ? 41.2 : 20.6, bh = 10.4, tw = bw * 4, th = bh * 4;
    const tile = document.createElement('canvas');
    tile.width = Math.round(tw * k); tile.height = Math.round(th * k);
    const tc = tile.getContext('2d');
    tc.scale(tile.width / tw, tile.height / th);
    tc.fillStyle = theme.street; tc.fillRect(0, 0, tw, th);
    tc.fillStyle = theme.block;
    for (let row = 0; row < 4; row++) {
      const shade = [0, 1, 2, 3].map(() => 0.45 + rand() * 0.55);
      for (let col = -1; col < 5; col++) {
        tc.globalAlpha = shade[(col + 4) % 4];
        tc.fillRect(col * bw + (row % 2 ? bw / 2 : 0) + 0.8, row * bh + 0.8, bw - 1.6, bh - 1.6);
      }
    }
    const paving = c.createPattern(tile, 'repeat');
    paving.setTransform(new DOMMatrix().scale(tw / tile.width, th / tile.height));

    // every lane twice: first wider in the kerb colour, then the paving on top
    const lay = (extra, style) => {
      c.strokeStyle = style; c.fillStyle = style; c.lineCap = 'round'; c.lineJoin = 'round';
      for (let i = 0; i < C.STALLS.length; i++) { // the twig to each stall, and the forecourt along its counter
        const a = anchor(i), e = twigEnd(i), j = JUNC[C.rowOf(i)];
        c.lineWidth = 22 + extra;
        c.beginPath(); c.moveTo(j.x, j.y); c.quadraticCurveTo((j.x + e.x) / 2, j.y + 3, e.x, e.y); c.stroke();
        rr(c, a.x - 56 - extra / 2, a.y - 1 - extra / 2, 112 + extra, 15 + extra, 5); c.fill();
      }
      c.lineWidth = 26 + extra;
      for (const s of [-1, 1]) { // either side of the island, and the three-way fork at the top
        c.beginPath(); c.moveTo(JUNC[1].x, JUNC[1].y - 8); c.quadraticCurveTo(ISLE.x + s * 46, ISLE.y, JUNC[2].x, JUNC[2].y + 8); c.stroke();
        c.beginPath(); c.moveTo(CX, 74); c.quadraticCurveTo(CX + s * 12, 34, CX + s * 64, -18); c.stroke();
      }
      c.lineWidth = 48 + extra;
      c.beginPath(); c.moveTo(CX, ROAD + 6); c.lineTo(CX, ROAD - 12);
      for (const j of JUNC) c.lineTo(j.x, j.y);
      c.lineTo(CX, 70); c.lineTo(CX, -30); c.stroke();
      c.beginPath(); c.ellipse(CX, ROAD - 16, 62 + extra / 2, 24 + extra / 2, 0, 0, TAU); c.fill();     // the little square inside the gate
    };
    lay(8, theme.curb);
    lay(0, paving);

    if (!theme.planks) { // the yellow guide strip that runs down Korean pavements
      c.strokeStyle = 'rgba(224,176,52,.45)'; c.lineWidth = 7; c.lineCap = 'butt'; c.setLineDash([8.4, 2]);
      c.beginPath(); c.moveTo(CX, ROAD - 6);
      for (const j of JUNC) c.lineTo(j.x, j.y);
      c.lineTo(CX, 70); c.lineTo(CX, 0); c.stroke();
      c.setLineDash([]);
    }
    for (const [x, y] of [[JUNC[0].x + 13, JUNC[0].y - 44], [JUNC[2].x - 12, JUNC[2].y - 52], [CX + 30, ROAD - 14]]) { // manholes
      disc(c, x, y, 6.5, '#4a505b', 1.2); disc(c, x, y, 4, '#59606c', 0);
      c.strokeStyle = INK; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + 4, y); c.moveTo(x, y - 4); c.lineTo(x, y + 4); c.stroke();
    }
    for (let i = 0; i < C.STALLS.length; i++) { // a drain grate by each forecourt
      const a = anchor(i), x = a.x + (a.left ? 62 : -74), y = a.y + 19;
      box(c, x, y, 12, 6, 1, '#2a2f38', 1);
      c.fillStyle = '#6b727e'; for (let n = 0; n < 4; n++) c.fillRect(x + 1.8 + n * 2.6, y + 1.2, 1, 3.6);
    }
    // the island's planter
    ell(c, ISLE.x, ISLE.y, 11, 23, theme.curb, 0); ell(c, ISLE.x, ISLE.y, 8.5, 20, theme.planter, 1.2);
    c.fillStyle = theme.planter === '#4a3a2c' ? '#5f9a55' : 'rgba(255,255,255,.6)'; for (const [dx, dy] of [[-4, 12], [3, 14], [-2, -13], [4, -9]]) c.fillRect(ISLE.x + dx, ISLE.y + dy, 1.4, 4);

    // the big road: a pavement of slabs and a kerb, then tarmac with a zebra crossing at the alley mouth
    c.fillStyle = theme.road; c.fillRect(0, ROAD + 14, W, H - ROAD - 14);
    pavement(c, theme, 0, W);
    c.fillStyle = 'rgba(245,185,33,.9)'; c.fillRect(CX - 42, ROAD + 12.6, 84, 2.8);        // the dropped kerb, painted yellow
    c.fillStyle = 'rgba(255,255,255,.66)';
    for (let n = 0; n < 3; n++) c.fillRect(CX - 34, ROAD + 18 + n * 5.6, 68, 3.4);
    c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(CX - 60, ROAD + 17, 2.2, 17); c.fillRect(CX + 58, ROAD + 17, 2.2, 17);   // stop lines
    c.fillStyle = 'rgba(245,185,33,.7)';
    for (let x = 4; x < W; x += 30) if (x + 16 < CX - 62 || x > CX + 62) c.fillRect(x, H - 4, 16, 2.2);

    if (theme.puddles) { // rain water standing on the ground
      for (let n = 0; n < 9; n++) {
        const px = rand() * W, py = rand() * H, pr = 12 + rand() * 16;
        c.fillStyle = 'rgba(150,195,215,.2)'; c.beginPath(); c.ellipse(px, py, pr, pr * 0.42, 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(210,235,245,.3)'; c.lineWidth = 1; c.beginPath(); c.ellipse(px, py, pr * 0.6, pr * 0.24, 0, 0.3, 2.4); c.stroke();
      }
    }
    if (theme.litter) { // snow, petals, shells or fallen leaves lying about
      for (let n = 0; n < 150; n++) {
        c.fillStyle = theme.litter[n % theme.litter.length];
        c.globalAlpha = 0.35 + rand() * 0.5;
        c.beginPath(); c.ellipse(rand() * W, rand() * H, 1.2 + rand() * 1.8, 0.8 + rand() * 1, rand() * 3, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
    }
    for (let n = 0; n < 9; n++) { // flyers blown about near the gate
      c.save(); c.translate(CX - 150 + rand() * 300, ROAD - 44 + rand() * 40); c.rotate(rand() * 3);
      c.globalAlpha = 0.55; c.fillStyle = n % 3 ? PAPER : SIGN; c.fillRect(-3, -2, 6, 4);
      c.restore();
    }
    c.globalAlpha = 1;
    this.props(c, theme);
    this.bg = cv; this.bgKey = key;
    return cv;
  }

  // What stands in the gaps between the lanes: a few things every alley has, and the alley's own.
  props(c, theme) {
    this.corner(c, theme);
    for (const [name, row, side, ...more] of theme.props) {
      const x = side === 'L' ? (row % 2 ? 148 : 138) : (row % 2 ? 252 : 243);       // the trunk leans left on even rows, right on odd
      PROP[name](c, x, baseY(row) - 15, ...more);
    }
    // the bus stop on the big road, and bollards either side of the crossing
    box(c, 21, ROAD - 30, 2.4, 34, 1, '#8a909b', 1); box(c, 17.6, ROAD + 3, 9, 2.6, 1, '#5d626c', 0.9);
    disc(c, 22.2, ROAD - 33, 7, '#2a62c9', 1.3); disc(c, 22.2, ROAD - 33, 4.6, PAPER, 0);
    box(c, 19.4, ROAD - 35.4, 5.6, 3.6, 1, '#2a62c9', 0); c.fillStyle = INK; c.fillRect(20.2, ROAD - 31, 1.4, 1.4); c.fillRect(22.8, ROAD - 31, 1.4, 1.4);
    box(c, 16.6, ROAD - 24, 11.2, 12, 1, PAPER, 0.9); c.fillStyle = INK; for (let n = 0; n < 4; n++) c.fillRect(18, ROAD - 22 + n * 2.6, 8.4, 0.9);
    for (const x of [CX - 52, CX - 46, CX + 46, CX + 52]) { box(c, x - 1.6, ROAD + 2, 3.2, 10, 1.4, SIGN, 1); c.fillStyle = INK; c.fillRect(x - 1.6, ROAD + 5, 3.2, 1.6); c.fillRect(x - 1.6, ROAD + 8.4, 3.2, 1.2); }
    // a fingerpost where the lane forks three ways at the top
    const y = baseY(3) - 46;
    shade(c, CX + 44, y + 1, 5); box(c, CX + 42.6, y - 34, 2.8, 34, 1, '#7a5a3c', 1.1);
    poly(c, [[CX + 45, y - 33], [CX + 62, y - 33], [CX + 66, y - 29.5], [CX + 62, y - 26], [CX + 45, y - 26]], PAPER, 1.1);
    poly(c, [[CX + 43, y - 23], [CX + 26, y - 23], [CX + 22, y - 19.5], [CX + 26, y - 16], [CX + 43, y - 16]], SIGN, 1.1);
    c.fillStyle = INK; c.fillRect(CX + 48, y - 30.2, 11, 1.3); c.fillRect(CX + 29, y - 20.2, 11, 1.3);
  }

  // The corner by the bus stop holds one big thing that no other alley has.
  corner(c, theme) {
    const id = theme.id, x = 8, y = 436, w = 94, h = 46;
    const basin = (edge, water) => { box(c, x, y, w, h, 18, edge, 1.3); box(c, x + 3.6, y + 3.6, w - 7.2, h - 7.2, 14.4, water, 1); };
    const scatter = (cols, count) => { for (let n = 0; n < count; n++) { c.fillStyle = cols[n % cols.length]; c.beginPath(); c.ellipse(x + 9 + ((n * 37) % 76), y + 7 + ((n * 53) % 32), 2.1, 1.3, n, 0, TAU); c.fill(); } };
    const sapling = (sx, sy, col, dot) => {
      box(c, sx - 1.8, sy - 20, 3.6, 21, 1.2, '#5a3a2c', 1.1);
      for (const [dx, dy, r] of [[-7, -22, 7.4], [7, -23, 7.4], [0, -30, 8.6]]) disc(c, sx + dx, sy + dy, r, col, 1.2);
      if (dot) { c.fillStyle = dot; for (const [dx, dy] of [[-8, -24], [-1, -33], [5, -27], [9, -21], [1, -23]]) { c.beginPath(); c.arc(sx + dx, sy + dy, 1.5, 0, TAU); c.fill(); } }
    };
    c.lineCap = 'round';
    if (id === 'moon') { // a pond with the moon in it
      basin('#5d626c', '#14253d');
      disc(c, x + 40, y + 20, 9.5, '#fff3b8', 0);
      c.fillStyle = '#14253d'; c.fillRect(x + 28, y + 22.6, 24, 1.5); c.fillRect(x + 30, y + 26.4, 20, 1.5);
      c.strokeStyle = 'rgba(255,243,184,.55)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x + 31, y + 33); c.lineTo(x + 49, y + 33); c.moveTo(x + 35, y + 36.4); c.lineTo(x + 45, y + 36.4); c.stroke();
      ell(c, x + 18, y + 31, 6.4, 3.4, '#2f7d5b', 0.9); ell(c, x + 62, y + 13, 5.2, 3, '#2f7d5b', 0.9); disc(c, x + 19.4, y + 29.6, 1.7, '#fde3ea', 0);
      for (const [dx, hh] of [[70, 21], [76, 27], [82, 17]]) { stick(c, x + dx, y + 38, x + dx + 1.5, y + 38 - hh, '#3f7a55', 1.2); box(c, x + dx, y + 35 - hh, 3.2, 7.4, 1.6, '#6b4a2b', 0.8); }
      for (const [dx, dy] of [[6, 30], [50, 44], [90, 20], [30, 2]]) disc(c, x + dx, y + dy, 2.8, '#8a909b', 0.9);
    } else if (id === 'dusk') { // the news stand, and bicycles left for the evening
      box(c, x + 2, y + 8, 42, 37, 2, '#2f5d4a', 1.3); box(c, x + 6, y + 18, 34, 13, 1, '#ffe9b8', 1);
      disc(c, x + 23, y + 26.4, 4.6, SKINS[1], 1); box(c, x + 18, y + 20, 10, 4, 2, RED, 0.9);
      for (let n = 0; n < 5; n++) box(c, x + 0.5 + n * 9, y + 6, 9, 9, 1, n % 2 ? PAPER : '#f2681f', 1);
      for (let n = 0; n < 5; n++) box(c, x + 7 + n * 6.6, y + 34, 5.4, 8, 0.6, [RED, SIGN, '#58b7e0', PAPER, '#e88aa0'][n], 0.7);
      box(c, x + 50, y + 40, 40, 2.4, 1, '#8a909b', 0.9);
      PROP.bike(c, x + 62, y + 42, '#2a62c9'); PROP.bike(c, x + 80, y + 37, '#f5b921');
    } else if (id === 'snow') { // a frozen pond scored by skates
      basin('#ffffff', '#cfe6f5');
      c.strokeStyle = '#ffffff'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x + 14, y + 26); c.bezierCurveTo(x + 30, y + 8, x + 44, y + 40, x + 62, y + 18); c.moveTo(x + 28, y + 35); c.quadraticCurveTo(x + 52, y + 41, x + 70, y + 30); c.stroke();
      c.strokeStyle = 'rgba(110,150,185,.6)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x + 44, y + 12); c.lineTo(x + 50, y + 17); c.lineTo(x + 48, y + 22); c.moveTo(x + 50, y + 17); c.lineTo(x + 57, y + 15); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(x + 16, y + 12, 9, 1.6); c.fillRect(x + 20, y + 15.4, 5, 1.4);
      PROP.sled(c, x + 30, y + 22); PROP.snowman(c, x + 80, y + 30, 0.85);
    } else if (id === 'blossom') { // a lawn for picnics under a young cherry
      box(c, x, y, w, h, 18, '#6f9a62', 1.3); scatter(['#f6b6c8', '#fde3ea', '#ffffff'], 46);
      PROP.picnic(c, x + 34, y + 32); sapling(x + 76, y + 30, '#f6b6c8', '#e88aa0');
    } else if (id === 'rain') { // a lotus pond, rings spreading where the drops land
      basin('#3f4f58', '#24505c');
      c.strokeStyle = 'rgba(210,235,245,.5)'; c.lineWidth = 1; for (const [dx, dy, r] of [[20, 14, 6], [60, 32, 8], [78, 16, 5], [40, 35, 4], [48, 22, 3]]) { c.beginPath(); c.ellipse(x + dx, y + dy, r, r * 0.45, 0, 0, TAU); c.stroke(); }
      for (const [dx, dy, r] of [[28, 27, 7.4], [66, 17, 6.4], [46, 11, 4.6]]) ell(c, x + dx, y + dy, r, r * 0.55, '#3f9a6a', 0.9);
      for (const [dx, dy] of [[28, 23.6], [67, 14]]) { disc(c, x + dx - 2.2, y + dy, 2.2, '#f6b6c8', 0.7); disc(c, x + dx + 2.2, y + dy, 2.2, '#f6b6c8', 0.7); disc(c, x + dx, y + dy - 1.6, 2.4, '#fde3ea', 0.7); }
      PROP.frog(c, x + 46, y + 12.6);
    } else if (id === 'sea') { // a little harbour, a boat at its mooring
      basin('#8a6038', '#58b7e0');
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.2;
      for (const [dx, dy] of [[12, 14], [56, 11], [66, 36], [14, 32], [38, 19]]) { c.beginPath(); c.moveTo(x + dx, y + dy); c.quadraticCurveTo(x + dx + 3.5, y + dy - 3, x + dx + 7, y + dy); c.quadraticCurveTo(x + dx + 10.5, y + dy + 3, x + dx + 14, y + dy); c.stroke(); }
      PROP.boat(c, x + 44, y + 33, true);
      box(c, x + 80, y - 4, 5.6, 12, 1.2, '#8a6a48', 1.1); c.strokeStyle = '#d9c7a0'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x + 82, y + 4); c.quadraticCurveTo(x + 74, y + 18, x + 63, y + 22); c.stroke();
      c.fillStyle = 'rgba(0,0,0,.25)'; for (let n = 0; n < 7; n++) c.fillRect(x + 12 + n * 11, y + 0.6, 0.9, 2.6);
    } else if (id === 'maple') { // leaves raked into a carpet round a ginkgo
      box(c, x, y, w, h, 18, '#8a4a22', 1.3); scatter(['#d8342b', '#f5b921', '#f2681f', '#b5622a'], 54);
      PROP.leafPile(c, x + 30, y + 36, true); sapling(x + 74, y + 30, '#f5b921', '#e0a018');
    } else if (id === 'fest') { // the stage
      box(c, x + 4, y - 2, 86, 31, 2, RED, 1.3);
      c.fillStyle = SIGN; c.fillRect(x + 7, y + 1, 80, 1.4); c.fillRect(x + 7, y + 24.6, 80, 1.4);
      c.fillStyle = SIGN; for (const dx of [20, 74]) this.star(c, x + dx, y + 13, 4.4, 0);
      box(c, x, y + 28, w, 13, 2, '#b98a5a', 1.3); c.fillStyle = '#8a6233'; for (let n = 0; n < 7; n++) c.fillRect(x + 11 + n * 12, y + 29, 1, 11);
      box(c, x + 2, y + 40, w - 4, 6, 1, '#7a2a22', 1.1);
      for (const dx of [3, 79]) { box(c, x + dx, y + 11, 12, 18, 1.5, INK, 0); disc(c, x + dx + 6, y + 16, 2.6, '#5d626c', 0); disc(c, x + dx + 6, y + 23.4, 3.6, '#5d626c', 0); }
      stick(c, x + 47, y + 36, x + 47, y + 22, '#8a909b', 1); disc(c, x + 47, y + 21, 2.2, IRON, 0.8);
      for (let n = 0; n < 9; n++) poly(c, [[x + 6 + n * 9.4, y - 2], [x + 13 + n * 9.4, y - 2], [x + 9.5 + n * 9.4, y + 4.4]], [SIGN, PAPER, '#58b7e0'][n % 3], 0.8);
    }
  }

  // ----- one frame -----
  draw(g, dt) {
    this.frameAlley(g, dt);
    if (!this.resize()) return;
    this.t += dt; this.frameNo++;
    const c = this.c, theme = themeOf(g.alley);
    const k = this.scale * this.dpr;
    this.theme = theme;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = theme.ground; c.fillRect(0, 0, this.cv.width, this.cv.height);
    c.setTransform(k, 0, 0, k, this.ox * this.dpr, this.oy * this.dpr);
    c.fillStyle = theme.road; c.fillRect(-W, ROAD, W * 3, H);          // the big road runs on past both edges
    c.drawImage(this.background(theme), 0, 0, W, H);
    if (this.ox > 0.5) { pavement(c, theme, -W, 0); pavement(c, theme, W, W * 2); }
    if (theme.id === 'fest') label(c, '축제', 55, 449.6, 14, SIGN);        // the stage's backdrop

    const flow = C.stallFlow(g);
    const lossOf = (i) => { const f = flow.find((x) => x.stall === i); return f && f.offered > 0 ? 1 - f.perSec / f.offered : 0; };

    // flat pools of light on the ground in front of the open stalls
    c.fillStyle = `rgba(${theme.pool},${theme.glow || 0.1})`;
    for (let i = 0; i < g.stalls.length; i++) {
      if (!g.stalls[i].open) continue;
      const a = anchor(i);
      c.beginPath(); c.ellipse(a.x + (a.left ? 14 : -14), a.y + 6, 84, 26, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(a.x, a.y + 4, 58, 15, 0, 0, TAU); c.fill();
    }

    if (this.disco > 0) { this.disco -= dt; this.drawDiscoFloor(c); }
    for (let i = g.stalls.length - 1; i >= 0; i--) {     // from the far end of the alley towards the gate
      this.bounce[i] += dt;
      if (g.stalls[i].open) this.drawStall(c, g, i, lossOf(i));
      else this.drawPlot(c, g, i);
    }

    this.syncVisitors(g, dt);
    const list = [];
    for (const v of g.visitors) { const r = this.vis.get(v.id); if (r) list.push([v, r]); }
    list.sort((a, b) => a[1].y - b[1].y);
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath();                    // every shadow in one go, under everybody
    for (const [, r] of list) { c.moveTo(r.x + 7.4, r.y + 1); c.ellipse(r.x + 1, r.y + 1, 6.4, 2.5, 0, 0, TAU); }
    c.fill();
    const weather = theme.fall === 'snow' || theme.fall === 'rain' ? theme.fall : '';
    for (const [v, r] of list) this.drawVisitor(c, v, r, weather);

    this.drawTree(c, theme);
    this.drawTale(c, g, theme);
    this.drawGate(c, g, theme);
    if (this.disco > 0) this.drawDiscoBall(c);
    this.drawGift(c, g);
    this.moveOwner(g, dt);
    this.drawOwner(c, g);
    this.drawBulbs(c, g, theme);
    this.drawPoles(c);
    this.drawBus(c, g);
    this.moveCat(dt); this.drawCat(c);
    this.drawSecret(c, dt);
    this.drawEffects(c, dt, theme);
    if (theme.wash) { c.fillStyle = theme.wash; c.fillRect(-W, -H, W * 3, H * 3); }      // the colour of the hour, laid over everything
    this.drawSpeech(c, g);
  }

  // One stall. It starts as a hand cart under a parasol, becomes a tarp tent, then a shop with a roof
  // of its own, and keeps gaining trimmings; more cooks join as its hands get faster.
  drawStall(c, g, i, loss) {
    const s = g.stalls[i], a = anchor(i), k = KIND[i], t = this.t, dir = a.left ? 1 : -1;
    const rank = Math.min(5, Math.floor((C.miles(s.taste) + 1) / 2));     // 노점 0 … 전설 5
    const busy = s.q.length > 0, places = C.seats(g, i);
    const grow = [0.8, 0.88, 0.95, 1, 1, 1][rank];
    const bo = this.bounce[i] < 0.25 ? Math.sin((this.bounce[i] / 0.25) * Math.PI) * 0.06 : 0;
    const top = rank === 0 ? -38 : -30;                                   // the counter's height

    // on the forecourt: a red carpet for a legend, and a floor mark for each place in the line
    if (rank === 5) { box(c, a.x - 55, a.y + 0.5, 110, 12.5, 2, '#b3261e', 1.1); c.fillStyle = SIGN; c.fillRect(a.x - 53, a.y + 2, 106, 1.2); c.fillRect(a.x - 53, a.y + 10.4, 106, 1.2); }
    if (s.seats >= 2) { // a rope line once the queue is worth organising; brass posts later
      const brass = s.seats >= 4, n = brass ? 3 : 2, gap = 108 / (n - 1), col = brass ? SIGN : '#c9ced6';
      c.strokeStyle = RED; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(a.x - 54, a.y + 8.5);
      for (let m = 1; m < n; m++) c.quadraticCurveTo(a.x - 54 + (m - 0.5) * gap, a.y + 14, a.x - 54 + m * gap, a.y + 8.5);
      c.stroke();
      for (let m = 0; m < n; m++) { const x = a.x - 54 + m * gap; box(c, x - 3, a.y + 14.4, 6, 2.2, 1, IRON, 0.8); box(c, x - 1.2, a.y + 6.4, 2.4, 8.6, 1, col, 0.9); disc(c, x, a.y + 6, 2.1, col, 0.9); }
    }
    c.fillStyle = 'rgba(255,210,31,.6)';
    for (let n = 0; n < places; n++) { const p = queueSpot(i, n, places); c.fillRect(p.x - 2.6, a.y + 11.4, 5.2, 1.7); }

    c.save();
    c.translate(a.x, a.y); c.scale(grow * (1 + bo), grow * (1 - bo));
    c.drawImage(this.stallPic(g, i, rank, busy, top, dir), -PIC_X, -PIC_Y, PIC_W, PIC_H);
    c.restore();

    if (i === this.selected) { // marching dashes around the stall being looked at
      c.strokeStyle = SIGN; c.lineWidth = 2; c.setLineDash([6, 5]); c.lineDashOffset = -t * 14;
      rr(c, a.x - 60, a.y - 94, 120, 110, 6); c.stroke();
      c.setLineDash([]);
    }
    const fixable = s.speed < C.RULES.speedMax || s.seats < C.RULES.seatsMax;
    if (loss > 0.12 && fixable) { // this stall is turning visitors away, and an upgrade would help
      const bx = a.x - dir * 50, by = a.y - 80 * grow + Math.sin(t * 6) * 1.5;
      disc(c, bx, by, 8, RED, 1.5);
      label(c, '!', bx, by + 0.8, 13, PAPER);
    }
  }

  // A stall is a couple of hundred shapes, so each one is painted into a picture of its own about ten times
  // a second (each in its own turn) and stamped from that in between.
  stallPic(g, i, rank, busy, top, dir) {
    const k = Math.min(3, Math.max(1, Math.ceil((this.cv.width / W) * 2) / 2));
    const p = this.pics[i] || (this.pics[i] = { cv: document.createElement('canvas'), k: 0, at: -1 });
    if (p.k !== k) { p.cv.width = Math.ceil(PIC_W * k); p.cv.height = Math.ceil(PIC_H * k); p.k = k; p.at = -1; }
    if (p.at < 0 || this.t - p.at >= 0.1 || this.t < p.at) {
      const pc = p.cv.getContext('2d');
      pc.setTransform(1, 0, 0, 1, 0, 0); pc.clearRect(0, 0, p.cv.width, p.cv.height);
      pc.setTransform(k, 0, 0, k, PIC_X * k, PIC_Y * k);
      this.paintStall(pc, g, i, rank, busy, top, dir);
      p.at = p.at < 0 ? this.t - i * 0.0125 : this.t;
    }
    return p.cv;
  }

  // The stall itself, standing on (0, 0) at full size.
  paintStall(c, g, i, rank, busy, top, dir) {
    const s = g.stalls[i], k = KIND[i], t = this.t;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(3, 1, 57, 6, 0, 0, TAU); c.fill();
    c.save(); c.scale(dir, 1);            // drawn as a left-hand stall and mirrored on the right: cooks outward, cooking by the lane

    // --- what stands behind the cooks ---
    if (rank === 0) {
      box(c, -1.6, -78, 3.2, 42, 1, '#8a6a48', 1);
      for (let n = 0; n < 6; n++) poly(c, [[0, -86], [-48 + n * 16, -62], [-32 + n * 16, -62]], n % 2 ? PAPER : k.a, 1.1);
      for (let n = 0; n < 6; n++) { c.beginPath(); c.arc(-40 + n * 16, -62, 8, 0, Math.PI); c.closePath(); paint(c, n % 2 ? PAPER : k.a, 1); }
    } else if (rank === 1) {
      for (const x of [-51, 51]) box(c, x - 1.6, -56, 3.2, 56, 1, '#7b808a', 1);
      box(c, -48, -56, 96, 28, 2, k.b, 1.3);
      box(c, -43, -52, 86, 24, 1, '#4a3526', 0);
    } else {
      box(c, -52, -58, 104, 58, 2, k.wall, 1.4);
      box(c, -46, -53.5, 92, 26, 1.5, '#4a3526', 1.2);
      c.fillStyle = '#8a6a48'; c.fillRect(-45, -43.6, 90, 1.6);                              // a shelf of jars
      for (let n = 0; n < 7; n++) box(c, -42 + n * 6.4, -49, 4.4, 5.4, 1, [SIGN, RED, '#7fbf5a', PAPER][n % 4], 0.7);
    }
    if (rank >= 1) { // inside: a hanging lamp, and the menu on paper strips
      c.fillStyle = 'rgba(255,226,122,.2)'; c.beginPath(); c.arc(8, -45, 11, 0, TAU); c.fill();
      c.strokeStyle = INK; c.lineWidth = 0.8; c.beginPath(); c.moveTo(8, -53); c.lineTo(8, -48); c.stroke();
      disc(c, 8, -45.6, 2.8, '#ffe27a', 0.9);
      for (let n = 0; n < 3; n++) { box(c, 17 + n * 8.4, -51, 6.6, 12.5, 0.8, PAPER, 0.7); c.fillStyle = n === 1 ? RED : INK; c.fillRect(19 + n * 8.4, -49, 2.6, 0.9); c.fillRect(19 + n * 8.4, -46.6, 2.6, 0.9); c.fillRect(19 + n * 8.4, -44.2, 2.6, 0.9); }
    }

    // --- the cooks: one, then two, then three ---
    const cooks = 1 + (s.speed >= 7) + (s.speed >= 14);
    for (let n = 0; n < cooks; n++) {
      const x = cooks === 1 ? -20 : -32 + n * 15.5;
      const y = top - 14 + (busy ? Math.sin(t * 11 + n * 2) * 1.6 : Math.sin(t * 2 + i + n) * 0.6);
      box(c, x - 8, y + 4, 16, 14, 5, PAPER, 1.2);
      c.fillStyle = k.a; c.fillRect(x - 3.4, y + 7.4, 6.8, 6);                                // apron in the stall's colour
      disc(c, x, y, 7, ['#f5c9a0', '#ffd9b8', '#e8b48a'][n], 1.2);
      if (n === 1) { c.beginPath(); c.arc(x, y - 1, 7.2, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); paint(c, '#2b211c', 1); box(c, x - 7.4, y - 6.4, 14.8, 3, 1.4, k.a, 1); }   // a headband
      else { box(c, x - 7, y - 11.5, 14, 6.6, 3, PAPER, 1.2); c.fillStyle = k.a; c.fillRect(x - 6.2, y - 6.6, 12.4, 1.4); }                                                        // a cook's cap
      c.fillStyle = INK; c.beginPath(); c.arc(x - 2.4, y + 0.6, 0.95, 0, TAU); c.arc(x + 2.4, y + 0.6, 0.95, 0, TAU); c.fill();
      c.fillStyle = '#f2a08e'; c.beginPath(); c.arc(x - 4.4, y + 2.6, 1.2, 0, TAU); c.arc(x + 4.4, y + 2.6, 1.2, 0, TAU); c.fill();
      c.strokeStyle = INK; c.lineWidth = 0.9; c.lineCap = 'round'; c.beginPath(); c.arc(x, y + 2.4, 1.7, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
    }

    // --- the front, the roof, and the trimmings ---
    if (rank === 0) {
      box(c, -42, -34, 84, 25, 3, k.a, 1.4);
      c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(-31, -33, 12, 23); c.fillRect(19, -33, 12, 23);
      box(c, -14, -29, 28, 13, 1.5, PAPER, 1); c.fillStyle = RED; c.fillRect(-11, -26, 22, 1.4); c.fillStyle = INK; c.fillRect(-11, -22.6, 15, 1.1); c.fillRect(-11, -20, 19, 1.1);   // a hand-written price card
      box(c, -46, -38, 92, 6, 2, '#e9d9b8', 1.3);
      c.strokeStyle = INK; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-42, -29); c.lineTo(-57, -38); c.stroke();
      for (const x of [-27, 27]) { disc(c, x, -8, 8.4, IRON, 1.3); disc(c, x, -8, 5.4, '#6b727e', 0); disc(c, x, -8, 2.2, '#c9ced6', 0.7); }
    } else if (rank === 1) {
      box(c, -53, -30, 106, 8, 2, '#e9d9b8', 1.3);
      box(c, -50, -22, 100, 22, 2, k.a, 1.4);
      c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(-40, -21, 12, 20); c.fillRect(-6, -21, 12, 20); c.fillRect(28, -21, 12, 20);
      c.strokeStyle = INK; c.lineWidth = 0.8; for (const x of [-50, 50]) { c.beginPath(); c.moveTo(x, -22); c.lineTo(x - Math.sign(x) * 5, -15); c.stroke(); }   // rope ties
      poly(c, [[-46, -74], [46, -74], [58, -55], [-58, -55]], k.a, 1.5);
      c.fillStyle = 'rgba(255,255,255,.26)';
      for (const f of [0.14, 0.42, 0.7]) { c.beginPath(); c.moveTo(-46 + 92 * f, -73.2); c.lineTo(-46 + 92 * (f + 0.14), -73.2); c.lineTo(-58 + 116 * (f + 0.14), -55.8); c.lineTo(-58 + 116 * f, -55.8); c.closePath(); c.fill(); }
      box(c, -58, -57, 116, 6, 2, k.b, 1.2);
    } else {
      box(c, -49, -30, 98, 7, 2, '#e9d9b8', 1.3);
      box(c, -52, -23, 104, 23, 2, k.a, 1.4);
      c.strokeStyle = k.b; c.lineWidth = 1.2; for (let x = -39; x < 52; x += 13) { c.beginPath(); c.moveTo(x, -21); c.lineTo(x, -2); c.stroke(); }
      box(c, -47, -19, 21, 15, 1, PAPER, 0.9); c.fillStyle = k.a; c.fillRect(-45, -17, 17, 4.4); c.fillStyle = INK; c.fillRect(-45, -10.6, 12, 1); c.fillRect(-45, -8, 15, 1);   // a poster
      box(c, -52, -3, 104, 3.4, 1, k.b, 1);
      ROOF[i](c, k, t);
      if (rank >= 3) { // a banner down the outer wall, a lamp, and a plant by the lane
        box(c, -61, -53, 9.5, 42, 1.5, k.b, 1.2); c.fillStyle = PAPER; for (let n = 0; n < 4; n++) c.fillRect(-58.6, -49 + n * 9.6, 4.6, 6);
        box(c, 50.5, -10, 9, 10, 1.5, '#b5622a', 1.1); disc(c, 52, -15, 5, '#2f7d5b', 1); disc(c, 58, -15, 5, '#2f7d5b', 1); disc(c, 55, -20, 5.6, '#3f9a6a', 1);
      }
      if (rank === 5) { box(c, -58.5, -58.6, 117, 3.6, 1.5, SIGN, 1.1); box(c, -52, -31.4, 104, 2.4, 1, SIGN, 0.9); }      // gilded edges
    }
    if (rank <= 1) { // a gas bottle by the outer wheel
      box(c, -60, -19, 9, 19, 3, '#9aa0aa', 1.1); box(c, -57.6, -22, 4.2, 3.4, 1, RED, 0.8); c.fillStyle = '#7b808a'; c.fillRect(-59, -10, 7, 1.2);
    }
    if (this.theme.roofBits && rank >= 1) for (let n = 0; n < 10; n++) { // petals or leaves come to rest on the roof
      c.fillStyle = this.theme.roofBits[n % this.theme.roofBits.length]; c.beginPath(); c.ellipse(-52 + n * 11.4 + (n % 3) * 2, -58.6 - (n % 2) * 1.8, 3, 1.7, n, 0, TAU); c.fill();
    }
    if (this.theme.drip && rank >= 1) { c.fillStyle = '#bfe3f5'; for (let n = 0; n < 6; n++) { const f = (t * 1.6 + n * 0.37) % 1; c.fillRect(-53 + n * 21, -52 + f * 20, 1.2, 3.6); } }   // rain off the eaves
    if (this.theme.roofSnow && rank >= 1) { box(c, -59, -60.5, 118, 6, 3, '#ffffff', 1.2); for (const x of [-40, -8, 22, 46]) box(c, x, -56.5, 5, 5, 2.5, '#ffffff', 0); }
    if (rank >= 1) { // under the eaves: bare bulbs, and bunting between them for a big name
      const n = rank >= 4 ? 11 : 6;
      for (let m = 0; m < n; m++) {
        const x = -48 + m * (96 / (n - 1));
        if (rank >= 4 && m % 2) poly(c, [[x - 3.6, -51], [x + 3.6, -51], [x + Math.sin(t * 3 + m) * 1.2, -43.5]], [RED, SIGN, '#58b7e0'][(m >> 1) % 3], 0.9);
        else disc(c, x, -47.6, 2.6, rank < 3 || (Math.floor(t * 2.5) + m) % 3 ? '#ffe27a' : '#9a8a55', 1);
      }
    }
    // on the counter: sauces and cups, and the stall's own cooking
    box(c, -3, top - 8.4, 3.6, 8.4, 1.4, RED, 0.8); box(c, -2.4, top - 10.6, 2.4, 2.6, 0.8, PAPER, 0.6);
    box(c, 2, top - 7.4, 3.6, 7.4, 1.4, SIGN, 0.8); box(c, 2.6, top - 9.6, 2.4, 2.6, 0.8, PAPER, 0.6);
    for (let n = 0; n < 3; n++) box(c, 43 - n * 0.6, top - 3.4 - n * 2.6, 6 + n * 1.2, 3, 0.8, PAPER, 0.7);
    c.save(); c.translate(25, top); GEAR[C.shopOf(g, i).gear](c, t, busy); c.restore();
    // serving progress, along the counter's edge
    box(c, -46, top + 5.6, 92, 3.6, 1, '#3b4250', 1);
    if (busy && s.need > 0) { c.fillStyle = SIGN; c.fillRect(-45.3, top + 6.3, Math.max(1, 90.6 * Math.min(1, s.prog / s.need)), 2.2); }
    c.restore();

    // --- the signboard (never mirrored): plain at first, then with the dish painted on, then lit and starred ---
    const look = [[SIGN, INK], [SIGN, INK], [PAPER, RED], [RED, SIGN], [RED, SIGN], [INK, SIGN]][rank];
    const big = rank >= 3, sw = big ? 78 : 62, sh = big ? 19 : 17, sy = -90;
    if (rank === 5) { c.fillStyle = SIGN; rr(c, -sw / 2 - 3, sy - 3, sw + 6, sh + 6, 4); c.fill(); }
    box(c, -sw / 2, sy, sw, sh, 2.5, look[0], 1.6);
    if (big) { c.save(); c.translate(-sw / 2 + 13, sy + 9.6); c.scale(0.4, 0.4); disc(c, 0, 0, 20, PAPER, 2.4); dishOf(C.alleyOf(g).id, i)(c); c.restore(); }
    label(c, C.stallName(g, i), big ? 10 : 0, sy + sh / 2 + 0.8, big ? 13.5 : 12.5, look[1]);
    if (rank >= 4) for (let n = 0; n < 4; n++) disc(c, (n % 2 ? 1 : -1) * (sw / 2 - 0.5), sy + (n < 2 ? 0.5 : sh - 0.5), 2.2, (Math.floor(t * 3) + n) % 2 ? '#ffe27a' : '#9a8a55', 0.9);
    if (rank === 5) { c.fillStyle = SIGN; this.star(c, -sw / 2 - 9, sy + 9, 5.5, t); this.star(c, sw / 2 + 9, sy + 9, 5.5, t + 1); }
    // the taste level, on a tag hung under the sign on the lane side
    const px = dir * (sw / 2 - 13);
    box(c, px - 17, sy + sh - 1.5, 34, 11.5, 5.5, PAPER, 1.1);
    label(c, `맛 ${s.taste}`, px, sy + sh + 4.8, 9.5, RED);
  }

  star(c, x, y, r, t) {
    c.save(); c.translate(x, y); c.rotate(Math.sin(t * 2) * 0.25);
    c.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    c.closePath(); c.fill(); c.lineWidth = 1; c.strokeStyle = INK; c.stroke(); c.restore();
  }

  // An empty plot: painted lines on the ground and, on the next one, a "for rent" notice.
  drawPlot(c, g, i) {
    const a = anchor(i), next = C.canOpen(g, i);
    const can = next && g.coins >= C.openCost(i);
    c.save();
    c.setLineDash([8, 6]); c.lineWidth = 2;
    const chalk = this.theme.light ? '29,26,22' : '244,234,213';
    c.strokeStyle = `rgba(${chalk},${next ? 0.5 : 0.22})`;
    rr(c, a.x - 52, a.y - 72, 104, 68, 3); c.stroke();
    c.setLineDash([]);
    if (next) {
      c.translate(a.x, a.y - 8); c.rotate(can ? Math.sin(this.t * 7) * 0.05 : -0.03); c.translate(-a.x, -(a.y - 8));
      c.fillStyle = 'rgba(0,0,0,.3)'; rr(c, a.x - 37, a.y - 62, 80, 44, 2); c.fill();
      box(c, a.x - 2.5, a.y - 26, 5, 24, 1, '#8a6a48', 1.2);
      box(c, a.x - 40, a.y - 66, 80, 44, 2, can ? SIGN : PAPER, 1.6);
      disc(c, a.x - 35, a.y - 61, 1.3, INK, 0); disc(c, a.x + 35, a.y - 61, 1.3, INK, 0);
      label(c, '임대', a.x, a.y - 52, 18, RED);
      label(c, `${C.stallName(g, i)} · ${C.fmt(C.openCost(i))}`, a.x, a.y - 34, 10.5, INK);
    } else {
      c.globalAlpha = 0.28;
      c.strokeStyle = `rgb(${chalk})`; c.lineWidth = 2.6; c.beginPath(); c.arc(a.x, a.y - 42, 6, Math.PI, 0); c.stroke();
      c.fillStyle = `rgb(${chalk})`; rr(c, a.x - 9, a.y - 42, 18, 14, 2); c.fill();
    }
    c.restore();
  }

  // Each visitor walks its own route through the lanes, in exactly the time the rules give it.
  syncVisitors(g, dt) {
    const ease = 1 - Math.exp(-14 * dt);
    for (const v of g.visitors) {
      let r = this.vis.get(v.id);
      if (!r) {
        const door = DOORS[(v.look >> 2) % 4], lane = ((v.look % 7) - 3) * 4.5;
        const x = door[0] + (door[0] === CX ? lane : 0);
        r = { x, y: door[1], sx: x, sy: door[1], key: '', lane, moving: true, face: 1 };
        this.vis.set(v.id, r);
      }
      const key = `${v.phase}:${v.from}:${v.to}`;
      if (r.key !== key) { r.key = key; r.sx = r.x; r.sy = r.y; }
      r.seen = this.frameNo;
      const px = r.x;
      if (v.phase === 0) {
        const pts = [[r.sx, r.sy]];
        if (v.from >= 0) { const e = twigEnd(v.from); pts.push([e.x, e.y]); } else pts.push([CX + r.lane, ROAD + 8]);
        for (const p of trunk(v.from < 0 ? -1 : C.rowOf(v.from), v.to < 0 ? -1 : C.rowOf(v.to), r.lane, v.look & 1)) pts.push(p);
        if (v.to >= 0) {
          const e = twigEnd(v.to), n = C.seats(g, v.to), sp = queueSpot(v.to, Math.min(g.stalls[v.to].q.length, n - 1), n);
          pts.push([e.x, e.y], [sp.x, sp.y]);
        } else {
          const door = DOORS[(v.look >> 5) % 4];
          pts.push([CX + r.lane, ROAD + 8], [door[0] + (door[0] === CX ? r.lane : 0), door[1]]);
        }
        const len = [];
        let total = 0;
        for (let n = 0; n + 1 < pts.length; n++) { len.push(Math.hypot(pts[n + 1][0] - pts[n][0], pts[n + 1][1] - pts[n][1])); total += len[n]; }
        let d = Math.min(1, v.t / v.dur) * total, n = 0;
        while (n < len.length - 1 && d > len[n]) { d -= len[n]; n++; }
        const f = len[n] > 0 ? Math.min(1, d / len[n]) : 1;
        r.x = pts[n][0] + (pts[n + 1][0] - pts[n][0]) * f;
        r.y = pts[n][1] + (pts[n + 1][1] - pts[n][1]) * f;
        r.moving = true;
      } else {
        const sp = queueSpot(v.to, Math.max(0, g.stalls[v.to].q.indexOf(v)), C.seats(g, v.to));
        r.x += (sp.x - r.x) * ease; r.y += (sp.y - r.y) * ease;
        r.moving = Math.abs(sp.y - r.y) + Math.abs(sp.x - r.x) > 0.8;
        if (!r.moving) r.face = r.x < anchor(v.to).x ? 1 : -1;
      }
      if (Math.abs(r.x - px) > 0.05) r.face = r.x > px ? 1 : -1;
    }
    for (const [id, r] of this.vis) if (r.seen !== this.frameNo) this.vis.delete(id);
  }

  // Where a look's picture is on the sheet; it is painted the first time it is asked for.
  cell(n, step, weather) {
    const k = Math.min(3, Math.max(1, Math.ceil((this.cv.width / W) * 2) / 2)), key = `${weather}|${k}`;
    if (this.sheetKey !== key) {
      this.sheet = this.sheet || document.createElement('canvas');
      this.sheet.width = Math.ceil(30 * CELL_W * k); this.sheet.height = Math.ceil((LOOKS / 10) * CELL_H * k);     // also wipes it
      this.sheetDone = new Uint8Array(LOOKS * 3); this.sheetKey = key; this.sheetK = k;
    }
    const id = n * 3 + step, x = (id % 30) * CELL_W, y = Math.floor(id / 30) * CELL_H;
    if (!this.sheetDone[id]) {
      const sc = this.sheet.getContext('2d');
      sc.setTransform(k, 0, 0, k, (x + FOOT_X) * k, (y + FOOT_Y) * k);
      paintVisitor(sc, lookOf(n), step, weather);
      this.sheetDone[id] = 1;
    }
    return [x * k, y * k];
  }

  drawVisitor(c, v, r, weather) {
    const t = this.t, look = v.look, x = r.x;
    const fade = Math.max(0, Math.min(1, (H + 20 - r.y) / 14, (r.x + 16) / 14, (W + 16 - r.x) / 14));
    if (fade <= 0) return;
    const stride = r.moving ? Math.sin(t * 9 + look) : 0, step = stride > 0.3 ? 1 : stride < -0.3 ? 2 : 0;
    const L = lookOf(look % LOOKS), tall = L.kid && !v.rare ? 0.8 : 1;
    const y = r.y - Math.abs(stride) * 2 - (this.disco > 0 ? Math.abs(Math.sin(t * 7 + look)) * 3 : 0);
    c.globalAlpha = fade;
    if (v.rare) { // somebody special
      c.save(); c.translate(x, y); c.scale(r.face, 1); RARE[v.rare](c, step, t + look); c.restore();
      c.fillStyle = PAPER; this.star(c, x - 9, y - 36, 3.2, t * 2.6 + look); this.star(c, x + 9, y - 41, 2.2, t * 2.6 + look + 1.2);
    } else if (v.vip) { // the golden few are painted fresh, in a coat no one else has
      c.save(); c.translate(x, y); c.scale(r.face, 1); paintVisitor(c, { ...L, coat: SIGN, top: 3 }, step, weather); c.restore();
    } else {
      const [sx, sy] = this.cell(look % LOOKS, step, weather), k = this.sheetK;
      if (r.face > 0) c.drawImage(this.sheet, sx, sy, CELL_W * k, CELL_H * k, x - FOOT_X, y - FOOT_Y, CELL_W, CELL_H);
      else { c.save(); c.translate(x, y); c.scale(-1, 1); c.drawImage(this.sheet, sx, sy, CELL_W * k, CELL_H * k, -FOOT_X, -FOOT_Y, CELL_W, CELL_H); c.restore(); }
    }
    if (v.group && !v.rare) { // the tour group's matching caps
      const cy = y - 30 * tall;
      c.fillStyle = INK; c.fillRect(x - 6.6 * tall, cy - 0.5, 13.2 * tall, 5.6); c.fillRect(x + (r.face > 0 ? 4 : -9) * tall, cy + 3.8, 5, 1.4);
      c.fillStyle = SIGN; c.fillRect(x - 5.8 * tall, cy + 0.3, 11.6 * tall, 4);
    }
    if (v.vip && !v.rare) { c.fillStyle = SIGN; this.star(c, x + 8, y - 29 * tall, 3.8, t * 2 + look); }
    if (v.mood === 1) { // going home with a bag from the stall
      const bx = x - r.face * 6.6;
      c.fillStyle = INK; c.fillRect(bx - 3.7, y - 9.5, 7.4, 8); c.fillRect(bx - 0.5, y - 11.6, 1, 2.2);
      c.fillStyle = PAPER; c.fillRect(bx - 2.9, y - 8.7, 5.8, 6.4);
      c.fillStyle = KIND[Math.max(0, v.from)]?.a || SIGN; c.fillRect(bx - 2.9, y - 7, 5.8, 2.2);
    }
    c.globalAlpha = 1;
  }

  // What stands on the island: each alley has a landmark of its own, and people pass behind it.
  drawTree(c, theme) {
    const x = ISLE.x, y = ISLE.y + 4, t = this.t, id = theme.id, sway = Math.sin(t * 1.3) * 0.8;
    c.lineCap = 'round';
    if (id === 'moon') { // a lamp round and pale as the full moon
      disc(c, x - 6, y - 3, 5.4, theme.tree, 1.1); disc(c, x + 6, y - 2, 4.8, theme.tree, 1.1);
      box(c, x - 1.7, y - 36, 3.4, 37, 1.2, '#5d626c', 1.1); box(c, x - 4, y - 3, 8, 3.4, 1.2, '#454a54', 1);
      c.fillStyle = 'rgba(255,243,184,.16)'; c.beginPath(); c.arc(x, y - 46, 21, 0, TAU); c.fill();
      disc(c, x, y - 46, 13, '#fff3b8', 1.4);
      c.fillStyle = '#ecd98c'; for (const [dx, dy, r] of [[-5, -3, 3.2], [4.5, 3.5, 2.4], [2, -6.5, 1.7], [-3, 5, 1.5]]) { c.beginPath(); c.arc(x + dx, y - 46 + dy, r, 0, TAU); c.fill(); }
    } else if (id === 'dusk') { // the clock everyone glances at on the way home
      disc(c, x - 6, y - 3, 5.4, theme.tree, 1.1); disc(c, x + 6, y - 2, 4.8, theme.tree, 1.1);
      box(c, x - 2, y - 36, 4, 37, 1.4, '#2f5d4a', 1.1); box(c, x - 5, y - 3.4, 10, 3.8, 1.4, '#24483a', 1); box(c, x - 3.6, y - 38, 7.2, 3.4, 1, '#24483a', 0.9);
      disc(c, x, y - 49, 12.4, '#2f5d4a', 1.4); disc(c, x, y - 49, 9.6, PAPER, 1);
      c.fillStyle = INK; for (let n = 0; n < 12; n++) { const a = (n * Math.PI) / 6, s = n % 3 ? 0.9 : 1.7; c.fillRect(x + Math.cos(a) * 7.6 - s / 2, y - 49 + Math.sin(a) * 7.6 - s / 2, s, s); }
      c.strokeStyle = INK; c.lineWidth = 1.7; c.beginPath(); c.moveTo(x, y - 49); c.lineTo(x + 2.4, y - 44.8); c.stroke();
      c.lineWidth = 1.1; c.beginPath(); c.moveTo(x, y - 49); c.lineTo(x, y - 42.4); c.stroke(); disc(c, x, y - 49, 1.3, RED, 0);
      disc(c, x, y - 63, 2.1, SIGN, 0.9);
    } else if (id === 'snow') { // a fir under snow, strung with lights
      box(c, x - 2.4, y - 10, 4.8, 11, 1.4, '#7a5a3c', 1.2);
      const tiers = [[17, -8, -31], [13.5, -24, -44], [10, -37, -57]];
      for (const [w, by, ty] of tiers) { poly(c, [[x - w, y + by], [x + w, y + by], [x, y + ty]], theme.tree, 1.3); box(c, x - w + 1.5, y + by - 3.4, w * 2 - 3, 4.2, 2.1, '#ffffff', 0.9); }
      const cols = ['#d8342b', '#ffd21f', '#58b7e0', '#ffffff'];
      [[-7, -15], [1, -17], [8, -14], [-5, -29], [4, -31], [-1, -43], [3, -47]].forEach(([dx, dy], n) => disc(c, x + dx, y + dy, 1.7, (Math.floor(t * 2.5) + n) % 3 ? cols[n % 4] : '#51806e', 0.6));
      c.fillStyle = SIGN; this.star(c, x, y - 59, 5.2, t);
    } else if (id === 'rain') { // one big umbrella for everyone caught without
      box(c, x - 1.5, y - 40, 3, 41, 1.2, '#8a909b', 1.1); box(c, x - 4.5, y - 3, 9, 3.4, 1.2, '#5d626c', 1);
      c.fillStyle = '#bfe3f5'; for (let n = 0; n < 5; n++) { const f = (t * 1.5 + n * 0.23) % 1; c.fillRect(x - 24 + n * 12, y - 32 + f * 26, 1.3, 3.8); }
      for (let n = 0; n < 4; n++) { c.beginPath(); c.arc(x - 18 + n * 12, y - 37, 6, 0, Math.PI); c.closePath(); paint(c, n % 2 ? '#f5b921' : SIGN, 1); }
      c.beginPath(); c.moveTo(x - 24, y - 37); c.quadraticCurveTo(x - 20, y - 60, x, y - 62); c.quadraticCurveTo(x + 20, y - 60, x + 24, y - 37); c.closePath(); paint(c, SIGN, 1.4);
      c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 0.9; for (const dx of [-12, 0, 12]) { c.beginPath(); c.moveTo(x, y - 62); c.quadraticCurveTo(x + dx * 0.9, y - 52, x + dx, y - 37); c.stroke(); }
      disc(c, x, y - 63, 1.8, INK, 0);
    } else if (id === 'sea') { // the lighthouse, its beam going round
      const swing = Math.sin(t * 0.7);
      c.save(); c.translate(x, y); c.scale(1.3, 1.3); c.translate(-x, -y);
      c.fillStyle = 'rgba(255,243,184,.22)'; c.beginPath(); c.moveTo(x, y - 47); c.lineTo(x + swing * 84, y - 66); c.lineTo(x + swing * 84, y - 34); c.closePath(); c.fill();
      ell(c, x, y - 1, 11, 4.4, '#7b808a', 1.1);
      poly(c, [[x - 7.5, y - 2], [x + 7.5, y - 2], [x + 5, y - 39], [x - 5, y - 39]], PAPER, 1.3);
      poly(c, [[x - 6.9, y - 10], [x + 6.9, y - 10], [x + 6.3, y - 19], [x - 6.3, y - 19]], RED, 1); poly(c, [[x - 5.7, y - 28], [x + 5.7, y - 28], [x + 5.1, y - 37], [x - 5.1, y - 37]], RED, 1);
      box(c, x - 2, y - 8, 4, 6.4, 2, '#3b4250', 0.8); box(c, x - 1.2, y - 24.6, 2.4, 3.4, 1, '#3b4250', 0);
      box(c, x - 8.4, y - 42, 16.8, 3.6, 1, '#3b4250', 1.1); box(c, x - 4.8, y - 52, 9.6, 10.4, 1, '#ffe27a', 1.1);
      poly(c, [[x - 6.8, y - 52], [x + 6.8, y - 52], [x, y - 59.6]], RED, 1.2); disc(c, x, y - 60.6, 1.5, INK, 0);
      c.restore();
    } else if (id === 'fest') { // a striped pole and its bunch of balloons
      box(c, x - 1.9, y - 38, 3.8, 39, 1.2, PAPER, 1.1); c.fillStyle = RED; for (let n = 0; n < 5; n++) c.fillRect(x - 1.3, y - 35.4 + n * 7.4, 2.6, 3.4);
      box(c, x - 4.5, y - 3, 9, 3.4, 1.2, '#5d626c', 1);
      for (const [dx, dy, col, ph] of [[-10, -50, RED, 0], [10, -50, '#58b7e0', 2], [0, -58, SIGN, 1], [-5, -44, '#2f9e6b', 3], [6, -43, '#e88aa0', 4]]) {
        const bx = x + dx + Math.sin(t * 1.5 + ph) * 1.6, by = y + dy + Math.cos(t * 1.2 + ph) * 1;
        c.strokeStyle = INK; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x, y - 38); c.lineTo(bx, by + 7.4); c.stroke();
        ell(c, bx, by, 6.4, 7.6, col, 1.2); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(bx - 2.2, by - 2.6, 1.3, 2.2, 0.4, 0, TAU); c.fill();
      }
    } else { // a tree: a cherry in full bloom, a maple gone red
      box(c, x - 2.6, y - 26, 5.2, 27, 1.6, id === 'blossom' ? '#5a3a2c' : '#7a5a3c', 1.2);
      c.strokeStyle = INK; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x - 0.6, y - 20); c.lineTo(x - 0.6, y - 12); c.moveTo(x + 1, y - 9); c.lineTo(x + 1, y - 3); c.stroke();
      for (const [dx, dy, r] of [[-10, -29, 10.5], [10, -30, 10.5], [0, -40, 12.5], [0, -28, 9]]) disc(c, x + dx + sway, y + dy, r, theme.tree, 1.3);
      if (id === 'maple') { disc(c, x - 9 + sway, y - 35, 6, RED, 1.1); disc(c, x + 9 + sway, y - 38, 5.4, '#f5b921', 1.1); disc(c, x + 2 + sway, y - 27, 4.4, RED, 1); }
      c.fillStyle = id === 'blossom' ? '#e88aa0' : 'rgba(255,255,255,.3)';
      for (const [dx, dy] of [[-12, -33], [-3, -45], [8, -34], [3, -30], [-6, -37], [12, -27]]) { c.beginPath(); c.arc(x + dx + sway, y + dy, id === 'blossom' ? 1.9 : 2.6, 0, TAU); c.fill(); }
    }
  }

  // The way in: a board strung between two poles and dressed for the alley, and a standing sign beside it.
  drawGate(c, g, theme) {
    const t = this.t, lv = g.ups.sign, x0 = CX - 62, x1 = CX + 62, y = ROAD - 51, G = theme.gate, id = theme.id;
    for (const x of [x0, x1]) {
      box(c, x - 5, ROAD - 6, 10, 6, 1.5, '#5d626c', 1.1);
      box(c, x - 2.6, y - 6, 5.2, 50, 2, G.pole, 1.2);
    }
    if (id === 'maple') { // a tiled roof over the board, like an old gate
      poly(c, [[x0 - 9, y - 1], [x1 + 9, y - 1], [x1 - 3, y - 12], [x0 + 3, y - 12]], '#3b4250', 1.4);
      c.strokeStyle = INK; c.lineWidth = 0.8; for (let x = x0 + 8; x < x1 - 4; x += 9) { c.beginPath(); c.moveTo(x, y - 11.4); c.lineTo(x + (x - CX) * 0.07, y - 1.6); c.stroke(); }
      box(c, x0 + 1, y - 14.6, x1 - x0 - 2, 3.8, 1.6, '#5d626c', 1.1);
      for (let n = 0; n < 8; n++) { c.fillStyle = [RED, '#f2681f', '#f5b921'][n % 3]; c.beginPath(); c.ellipse(x0 + 10 + n * 15, y - 5 - (n % 3) * 2, 2.8, 1.6, n, 0, TAU); c.fill(); }
    }
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x0 + 6, y + 4, x1 - x0 - 8, 19);
    box(c, x0 + 3, y, x1 - x0 - 6, 20, 1.5, G.board, 1.5);
    c.fillStyle = G.trim; c.fillRect(x0 + 5, y + 2, x1 - x0 - 10, 1.5); c.fillRect(x0 + 5, y + 16.5, x1 - x0 - 10, 1.5);
    label(c, `북적 ${theme.name}`, CX, y + 10.4, 12.5, G.text);
    if (g.seenEnd) { c.fillStyle = SIGN; this.star(c, x0 + 13, y + 10, 4.6, t); this.star(c, x1 - 13, y + 10, 4.6, t + 1); }     // the tour is done
    else { c.fillStyle = G.trim; c.fillRect(x0 + 7, y + 5, 3, 10); c.fillRect(x1 - 10, y + 5, 3, 10); }
    for (const x of [x0, x1]) { // what tops the poles
      if (id === 'snow') disc(c, x, y - 8, 4.8, '#ffffff', 1.1);
      else if (id === 'blossom') { for (const [dx, dy] of [[-3.2, -7.6], [3.2, -7.6], [0, -12]]) disc(c, x + dx, y + dy, 3.3, '#f6b6c8', 0.9); disc(c, x, y - 9.2, 1.4, SIGN, 0); }
      else if (id === 'rain') { c.beginPath(); c.arc(x, y - 6, 7.4, Math.PI, 0); c.closePath(); paint(c, SIGN, 1.1); disc(c, x, y - 13.8, 1.1, INK, 0); }
      else if (id === 'sea') { // a life ring on each pole
        disc(c, x, y - 8, 3.4, PAPER, 1.1); disc(c, x, y + 31, 6.8, RED, 1.2);
        c.fillStyle = PAPER; c.fillRect(x - 1.5, y + 24.4, 3, 3.6); c.fillRect(x - 1.5, y + 34, 3, 3.6); c.fillRect(x - 6.6, y + 29.5, 3.6, 3); c.fillRect(x + 3, y + 29.5, 3.6, 3);
        disc(c, x, y + 31, 2.9, G.pole, 1);
      } else if (id === 'fest') {
        [[-5.5, RED, 0], [5.5, '#58b7e0', 2]].forEach(([dx, col, ph]) => {
          const bx = x + dx + Math.sin(t * 1.7 + ph + x) * 1.5;
          c.strokeStyle = INK; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(bx, y - 13); c.stroke(); ell(c, bx, y - 19.4, 5, 6.2, col, 1);
        });
      } else if (id !== 'maple') disc(c, x, y - 8, 3.6, id === 'dusk' ? '#ff9a4a' : SIGN, 1.1);
    }
    if (id === 'snow') { // snow lying on the board, icicles under it
      box(c, x0 + 1, y - 3.6, x1 - x0 - 2, 5.4, 2.7, '#ffffff', 1.1);
      for (let n = 0; n < 6; n++) poly(c, [[x0 + 14 + n * 18, y + 20], [x0 + 19 + n * 18, y + 20], [x0 + 16.5 + n * 18, y + 20 + (n % 2 ? 5 : 8)]], '#ffffff', 0.8);
    }
    if (id === 'blossom') for (let n = 0; n < 13; n++) disc(c, x0 + 8 + n * 9, y - 0.6 - (n % 2) * 1.4, 3, n % 2 ? '#fde3ea' : '#f6b6c8', 0.8);
    if (id === 'dusk') { c.strokeStyle = '#ff5a7a'; c.lineWidth = 1.2; rr(c, x0 + 12.4, y + 4.8, x1 - x0 - 24.8, 10.6, 2); c.stroke(); }
    if (id === 'rain') { c.fillStyle = '#bfe3f5'; for (let n = 0; n < 7; n++) { const f = (t * 1.4 + n * 0.29) % 1; c.fillRect(x0 + 12 + n * 17, y + 28 + f * 15, 1.2, 3.6); } }
    // the lights under the board: more of them as the 간판 upgrade grows
    const bulbs = 6 + Math.min(9, Math.floor(lv / 2)), cols = theme.lamp.cols;
    c.strokeStyle = id === 'sea' ? '#b98a5a' : INK; c.lineWidth = id === 'sea' ? 1.8 : 1; c.beginPath(); c.moveTo(x0, y + 23); c.lineTo(x1, y + 23); c.stroke();
    for (let k = 0; k <= bulbs; k++) disc(c, x0 + 6 + (k / bulbs) * (x1 - x0 - 12), y + 25.6, 2.3, (Math.floor(t * 3) + k) % 2 ? '#9a8a55' : cols[k % cols.length], 0.9);
    if (g.ups.vip > 0) { // 입소문: a board by the gate gathers stars as word gets round
      const bx = CX + 77, by = ROAD - 4, stars = Math.min(5, Math.ceil((g.ups.vip * 5) / 8));
      c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(bx + 1, by + 1, 10, 2.6, 0, 0, TAU); c.fill();
      poly(c, [[bx - 10, by], [bx - 8, by - 25], [bx + 8, by - 25], [bx + 10, by]], '#8a6a48', 1.2);
      box(c, bx - 7.2, by - 23, 14.4, 17, 1, '#2c3a33', 0.9);
      label(c, '소문', bx, by - 18.4, 7, PAPER);
      for (let n = 0; n < 5; n++) { c.fillStyle = n < stars ? SIGN : '#56635c'; c.beginPath(); c.arc(bx - 5 + n * 2.5, by - 11, 1.05, 0, TAU); c.fill(); }
      c.fillStyle = PAPER; c.fillRect(bx - 5, by - 8.6, 10, 0.8);
    }
    if (g.ups.night > 0) { // 야간 알바: someone in a bright vest minds the gate through the night
      const px = CX - 80, py = ROAD - 2;
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(px + 1, py + 1, 6.4, 2.5, 0, 0, TAU); c.fill();
      box(c, px - 4.2, py - 6, 3.4, 6, 1.2, '#3b4250', 0.9); box(c, px + 0.8, py - 6, 3.4, 6, 1.2, '#3b4250', 0.9);
      box(c, px - 6, py - 18, 12, 13.5, 4.6, '#c8e03a', 1.1);
      c.fillStyle = '#eef2f5'; c.fillRect(px - 5.2, py - 13.8, 10.4, 1.7); c.fillRect(px - 5.2, py - 9.8, 10.4, 1.7);
      disc(c, px, py - 22.6, 5.6, SKINS[1], 1.1);
      box(c, px - 5.8, py - 29, 11.6, 5.4, 2.6, '#2a62c9', 0.9); c.fillStyle = INK; c.fillRect(px + 3.6, py - 24.6, 5, 1.3);
      c.beginPath(); c.arc(px + 0.6, py - 22, 0.85, 0, TAU); c.arc(px + 3.8, py - 22, 0.85, 0, TAU); c.fill();
      c.save(); c.translate(px + 6.4, py - 12); c.rotate(-0.2 + Math.sin(t * 3) * 0.55);
      box(c, -1.1, -3.4, 2.2, 5, 1, IRON, 0.7); box(c, -1.6, -15, 3.2, 12, 1.6, Math.sin(t * 9) > 0 ? '#ff6a55' : RED, 0.9);
      c.restore();
      if (g.ups.night >= 4) { box(c, x0 - 13, y - 25, 26, 12, 2, INK, 1.2); label(c, '24시', x0, y - 18.6, 8.5, Math.sin(t * 4) > -0.6 ? '#7ff0c0' : '#3f7a66'); }
    }
    // the standing sign
    const sx = W - 44, sy = ROAD - 3;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(sx - 7, sy - 46, 20, 46);
    box(c, sx - 12, sy - 3, 24, 4, 1, '#7b808a', 1.1);
    box(c, sx - 10, sy - 50, 20, 48, 2, lv >= 10 ? RED : SIGN, 1.5);
    ['야', '시', '장'].forEach((ch, n) => label(c, ch, sx, sy - 41 + n * 14.5, 12.5, lv >= 10 ? SIGN : INK));
    if (lv >= 10) for (let n = 0; n < 4; n++) disc(c, sx + (n % 2 ? 10 : -10), sy - (n < 2 ? 50 : 2), 2, (Math.floor(t * 3) + n) % 2 ? '#ffe27a' : '#9a8a55', 0.8);
  }

  moveOwner(g, dt) {
    const o = this.owner;
    o.hold -= dt; o.cheer -= dt; o.dizzy -= dt;
    if (o.hold <= 0 || (o.at >= 0 && !g.stalls[o.at].open)) { o.tx = HOME.x; o.ty = HOME.y; o.at = -1; }
    const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy), go = 270 * dt;
    o.moving = d > 0.6;
    if (d <= go) { o.x = o.tx; o.y = o.ty; } else { o.x += (dx / d) * go; o.y += (dy / d) * go; if (Math.abs(dx) > 1) o.face = dx > 0 ? 1 : -1; }
    if (!o.moving) o.face = o.at >= 0 ? (C.sideOf(o.at) === 0 ? -1 : 1) : -1;    // towards the stall, or the gate
    if (o.say && (o.say.t += dt) > o.say.life) o.say = null;
  }

  drawOwner(c, g) {
    const o = this.owner, t = this.t;
    const happy = g.boost > 0 || o.cheer > 0 || this.disco > 0;
    const dizzy = o.dizzy > 0, face = dizzy ? (Math.floor(t * 9) % 2 ? 1 : -1) : o.face;
    o.lift = o.moving ? Math.abs(Math.sin(t * 11)) * 2.4 : happy ? Math.abs(Math.sin(t * 9)) * 2.2 : 0;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(o.x + 1, o.y + 1, 8.5, 3, 0, 0, TAU); c.fill();
    c.save();
    c.translate(o.x, o.y - o.lift); if (dizzy) c.rotate(Math.sin(t * 15) * 0.16); c.scale(0.82 * face, 0.82);
    drawOwner(c, {
      mood: happy ? 'cheer' : 'smile', gold: g.seenEnd, t,
      horn: g.boost > 0 && !o.moving && o.at < 0,
      wave: o.cheer > 0 || (o.at >= 0 && !o.moving),
      step: o.moving ? Math.sin(t * 11) : 0,
    });
    if (this.xmas) { // a Santa hat over the headscarf
      poly(c, [[-8.6, -36.2], [8.6, -36.2], [9.8, -50.4]], RED, 1.2);
      box(c, -9.8, -38.8, 19.6, 4.6, 2.3, '#ffffff', 1.1); disc(c, 10.6, -51, 2.7, '#ffffff', 1);
    }
    c.restore();
    if (dizzy) { c.fillStyle = SIGN; for (let n = 0; n < 3; n++) this.star(c, o.x + Math.cos(t * 6 + n * 2.09) * 10, o.y - o.lift - 41 + Math.sin(t * 6 + n * 2.09) * 3, 2.8, t * 3 + n); }
  }

  // The owner's speech bubble, on top of everything else. While calling out, the call is the speech.
  drawSpeech(c, g) {
    const o = this.owner;
    const text = o.say ? o.say.text : g.boost > 0 ? '어서 오세요!' : '';
    if (!text) return;
    const age = o.say ? o.say.t : 1, left = o.say ? o.say.life - o.say.t : 1;
    c.globalAlpha = Math.max(0, Math.min(1, left / 0.25));
    c.font = `12.5px ${DISPLAY}`;
    const w = Math.ceil(c.measureText(text).width) + 16, h = 21;
    const x = o.x, y = o.y - (o.lift || 0) - 39 + (age < 0.12 ? (1 - age / 0.12) * 5 : 0);
    const bx = Math.max(4, Math.min(W - 4 - w, x - w / 2)), by = y - h - 5;
    box(c, bx, by, w, h, 4, PAPER, 1.4);
    c.beginPath(); c.moveTo(x - 5, by + h - 0.6); c.lineTo(x, y); c.lineTo(x + 5, by + h - 0.6); c.fillStyle = PAPER; c.fill();
    c.lineWidth = 1.4; c.strokeStyle = INK; c.stroke();
    label(c, text, bx + w / 2, by + h / 2 + 0.8, 12.5, INK);
    c.globalAlpha = 1;
  }

  // What hangs from stall to stall across the lanes: bare bulbs, paper lanterns, fairy lights or net floats,
  // by the alley. The 알전구 upgrade hangs more of them.
  drawBulbs(c, g, theme) {
    const t = this.t, L = theme.lamp, count = (5 + Math.floor(g.ups.mood / 2)) * (L.kind === 'fairy' ? 2 : 1);
    c.lineCap = 'round';
    for (let row = 0; row < 4; row++) {
      if (!g.stalls[row * 2].open && !g.stalls[row * 2 + 1].open) continue;
      const x0 = 121, y0 = baseY(row) - 7 - 60, x1 = W - 121, y1 = baseY(row) + 7 - 60, sag = 13;
      const at = (f) => [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + sag * 4 * f * (1 - f)];
      if (theme.flags) { // festival bunting on a second line
        const cols = [RED, SIGN, '#58b7e0', PAPER, '#2f9e6b'];
        c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y0 - 9); c.quadraticCurveTo(CX, (y0 + y1) / 2 + 5, x1, y1 - 9); c.stroke();
        for (let k = 0; k < 9; k++) {
          const f = (k + 0.5) / 9, fx = x0 + (x1 - x0) * f, top = y0 + (y1 - y0) * f - 9 + 28 * f * (1 - f), sway = Math.sin(t * 2.4 + k + row) * 1.3;
          poly(c, [[fx - 4.5, top], [fx + 4.5, top], [fx + sway, top + 9]], cols[(k + row) % cols.length], 1);
        }
      }
      c.strokeStyle = L.kind === 'buoy' ? '#8a6a48' : INK; c.lineWidth = L.kind === 'buoy' ? 1.9 : 1.1;
      c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1); c.stroke();
      for (let k = 0; k < count; k++) {
        const [lx, ly] = at((k + 0.5) / count), bx = lx + Math.sin(t * 1.6 + k + row) * 0.8, col = L.cols[(k + row) % L.cols.length];
        if (L.kind === 'lantern') {
          c.fillStyle = 'rgba(255,226,122,.14)'; c.beginPath(); c.arc(bx, ly + 8, 9.5, 0, TAU); c.fill();
          box(c, bx - 3.9, ly + 2.6, 7.8, 9.8, 3.4, col, 1); box(c, bx - 2.4, ly + 1, 4.8, 2.2, 0.8, IRON, 0.7); box(c, bx - 2.4, ly + 11.8, 4.8, 1.8, 0.8, IRON, 0.7);
          c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(bx - 2.3, ly + 4.6, 1.2, 5.6);
        } else if (L.kind === 'fairy') {
          if (k % 4 === 1) { // a paper snowflake between the lights
            c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath();
            for (let a = 0; a < 3; a++) { const dx = Math.cos((a * Math.PI) / 3) * 3.8, dy = Math.sin((a * Math.PI) / 3) * 3.8; c.moveTo(bx - dx, ly + 6 - dy); c.lineTo(bx + dx, ly + 6 + dy); }
            c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 1.2; c.stroke();
          } else disc(c, bx, ly + 3.4, 2.3, (Math.floor(t * 2) + k) % 3 ? col : '#8fa3b5', 0.8);
        } else if (L.kind === 'buoy') {
          disc(c, bx, ly + 5, 4, col, 1); c.fillStyle = col === PAPER ? RED : PAPER; c.fillRect(bx - 3.3, ly + 4.2, 6.6, 1.6);
        } else {
          c.fillStyle = 'rgba(255,226,122,.16)'; c.beginPath(); c.arc(bx, ly + 6.5, 8.5, 0, TAU); c.fill();
          box(c, bx - 1.8, ly + 1, 3.6, 3, 0.8, IRON, 0.8);
          disc(c, bx, ly + 6.5, 3.5, col, 1);
        }
      }
    }
  }

  // Utility poles with their tangle of wires, and a street lamp on each: no Korean alley is without them.
  drawPoles(c) {
    const P = [{ x: 126, y: baseY(0) - 62, h: 84, arm: 1 }, { x: 264, y: baseY(2) - 56, h: 84, arm: -1 }];
    const tops = P.map((p) => [p.x, p.y - p.h + 7]);
    c.strokeStyle = 'rgba(29,26,22,.75)'; c.lineWidth = 0.9;
    const wire = (ax, ay, bx, by, sag) => { c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag, bx, by); c.stroke(); };
    wire(tops[0][0], tops[0][1], tops[1][0], tops[1][1], 26); wire(tops[0][0], tops[0][1] + 5, tops[1][0], tops[1][1] + 5, 30);
    wire(tops[0][0], tops[0][1], -12, tops[0][1] + 46, 16); wire(tops[1][0], tops[1][1], W + 12, tops[1][1] - 34, 14); wire(tops[1][0], tops[1][1] + 5, CX + 40, -14, 10);
    for (const p of P) {
      c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(p.x + 1, p.y + 1, 5, 2, 0, 0, TAU); c.fill();
      box(c, p.x - 2, p.y - p.h, 4, p.h, 1.5, '#8f8a80', 1.2);
      c.fillStyle = SIGN; c.fillRect(p.x - 1.4, p.y - 16, 2.8, 7); c.fillStyle = INK; for (let n = 0; n < 2; n++) c.fillRect(p.x - 1.4, p.y - 14 + n * 3.4, 2.8, 1.3);     // hazard band
      box(c, p.x - 9, p.y - p.h + 5, 18, 2.8, 1, '#6b6862', 1); box(c, p.x - 6.5, p.y - p.h + 10, 13, 2.4, 1, '#6b6862', 0.9);
      for (const dx of [-8, 0, 8]) disc(c, p.x + dx, p.y - p.h + 4, 1.5, PAPER, 0.7);
      box(c, p.x - 4.5 - p.arm * 0.5, p.y - p.h + 16, 7, 10, 1.5, '#9aa0aa', 1);                                               // transformer
      c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.moveTo(p.x, p.y - p.h + 32); c.lineTo(p.x + p.arm * 13, p.y - p.h + 28); c.stroke();
      c.fillStyle = 'rgba(255,226,122,.14)'; c.beginPath(); c.arc(p.x + p.arm * 14, p.y - p.h + 32, 11, 0, TAU); c.fill();
      box(c, p.x + p.arm * 14 - 4, p.y - p.h + 26, 8, 3.4, 1.4, IRON, 0.9); disc(c, p.x + p.arm * 14, p.y - p.h + 31, 2.6, '#ffe27a', 0.9);
      c.strokeStyle = 'rgba(29,26,22,.75)'; c.lineWidth = 0.9;
    }
  }

  drawBus(c, g) {
    this.busShown = !!g.bus;
    if (!g.bus && g.busLeft <= 0) return;
    const t = this.t, x = BUS.x, y = BUS.y + (g.bus ? Math.sin(t * 7) * 1.5 : 0);
    c.fillStyle = 'rgba(0,0,0,.3)'; rr(c, x + 4, BUS.y + 8, BUS.w, BUS.h - 8, 6); c.fill();
    disc(c, x + 20, y + 32, 6.4, INK, 0); disc(c, x + BUS.w - 20, y + 32, 6.4, INK, 0);
    box(c, x, y, BUS.w, BUS.h - 8, 7, PAPER, 1.6);
    c.fillStyle = '#2a62c9'; c.fillRect(x + 0.8, y + 19, BUS.w - 1.6, 6); c.fillStyle = RED; c.fillRect(x + 0.8, y + 25, BUS.w - 1.6, 1.8);
    for (let k = 0; k < 4; k++) { box(c, x + 7 + k * 17.4, y + 5, 14, 11, 2, '#bfe3f5', 1.1); disc(c, x + 14 + k * 17.4, y + 12.6, 3, SKINS[k % SKINS.length], 0.7); c.fillStyle = SIGN; c.fillRect(x + 11 + k * 17.4, y + 8.2, 6, 2); }
    box(c, x + 77, y + 5, 10, 22, 2, '#bfe3f5', 1.1);                                   // door
    disc(c, x + BUS.w - 3, y + 24, 1.8, SIGN, 0.8); disc(c, x + 3, y + 24, 1.8, RED, 0.8);
    disc(c, x + 20, y + 32, 2.8, '#9aa0aa', 0); disc(c, x + BUS.w - 20, y + 32, 2.8, '#9aa0aa', 0);
    if (!g.bus) return;
    const left = Math.max(0, g.bus.left / C.RULES.busWait);
    const bx = x + BUS.w / 2, by = y - 17;
    c.beginPath(); c.moveTo(bx - 5, by + 9); c.lineTo(bx + 5, by + 9); c.lineTo(bx, by + 16); c.closePath(); paint(c, SIGN, 1.4);
    box(c, bx - 46, by - 12, 92, 22, 3, SIGN, 1.5);
    c.fillStyle = RED; c.fillRect(bx - 45, by + 6.6, 90 * left, 2.6);
    label(c, '단체 손님! 눌러요', bx, by - 1.4, 12, INK);
  }

  drawEffects(c, dt, theme) {
    // coins earned, gathered per stall so the numbers stay readable
    this.payAcc.forEach((acc, i) => {
      acc.wait -= dt;
      if (acc.sum > 0 && acc.wait <= 0) {
        const a = anchor(i);
        this.float(a.x + (a.left ? 1 : -1) * (74 + Math.random() * 8), a.y - 26 - Math.random() * 8, `+${C.fmt(acc.sum)}`, acc.vip ? PAPER : SIGN, acc.vip ? 16.5 : 14, 13);   // out over the lane, clear of every sign
        acc.sum = 0; acc.vip = false; acc.wait = 0.45;
      }
    });
    for (let n = this.parts.length - 1; n >= 0; n--) {
      const p = this.parts[n];
      p.age += dt;
      if (p.age >= p.life) { this.parts.splice(n, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const f = p.age / p.life;
      if (p.kind === 'bit') { // a scrap of confetti
        p.vy += 160 * dt;
        c.globalAlpha = f < 0.7 ? 1 : 1 - (f - 0.7) / 0.3;
        c.save(); c.translate(p.x, p.y); c.rotate(p.spin + p.age * 9);
        c.fillStyle = p.color; c.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
        c.restore();
      } else if (p.kind === 'heart') {
        c.globalAlpha = 1 - f * f;
        const s = p.r * (0.7 + 0.5 * Math.min(1, f * 4));
        c.beginPath(); c.moveTo(p.x, p.y + s);
        c.bezierCurveTo(p.x - s * 1.6, p.y - s * 0.2, p.x - s * 0.6, p.y - s * 1.3, p.x, p.y - s * 0.4);
        c.bezierCurveTo(p.x + s * 0.6, p.y - s * 1.3, p.x + s * 1.6, p.y - s * 0.2, p.x, p.y + s);
        paint(c, p.color, 1);
      } else { // sigh: a small speech bubble with dots
        c.globalAlpha = 1 - f;
        box(c, p.x - 8, p.y - 5, 16, 10, 3, PAPER, 1.1);
        c.fillStyle = INK; c.beginPath(); c.arc(p.x - 3.6, p.y, 1, 0, TAU); c.arc(p.x, p.y, 1, 0, TAU); c.arc(p.x + 3.6, p.y, 1, 0, TAU); c.fill();
      }
    }
    c.globalAlpha = 1;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let n = this.floaters.length - 1; n >= 0; n--) {
      const f = this.floaters[n];
      f.age += dt;
      if (f.age >= f.life) { this.floaters.splice(n, 1); continue; }
      const k = f.age / f.life, pop = Math.min(1, f.age / 0.12);
      c.globalAlpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      c.font = `${f.size * (0.6 + 0.4 * pop)}px ${DISPLAY}`;
      c.lineWidth = 3.4; c.strokeStyle = INK; c.lineJoin = 'round';
      const y = f.y - f.rise * (1 - (1 - k) * (1 - k));
      c.strokeText(f.text, f.x, y); c.fillStyle = f.color; c.fillText(f.text, f.x, y);
    }
    c.globalAlpha = 1;
    this.drawFall(c, dt, theme);
  }

  // Whatever the alley's weather drops: snow, petals, rain, leaves or festival confetti.
  drawFall(c, dt, theme) {
    const kind = theme.fall;
    if (!kind) return;
    if (kind === 'firefly') { // not falling at all: a few fireflies wandering and winking
      for (let n = 0; n < 18; n++) {
        const s = this.snow[n]; s.p += dt;
        const x = s.x + Math.sin(s.p * 0.6 + n) * 16, y = s.y + Math.cos(s.p * 0.45 + n * 2) * 11, a = Math.sin(s.p * 1.7 + n * 1.3);
        if (a <= 0.05) continue;
        c.fillStyle = `rgba(233,255,138,${0.22 * a})`; c.beginPath(); c.arc(x, y, 4.6, 0, TAU); c.fill();
        c.fillStyle = `rgba(245,255,170,${a})`; c.beginPath(); c.arc(x, y, 1.4, 0, TAU); c.fill();
      }
      return;
    }
    if (kind === 'bird' || kind === 'gull') { // birds crossing: sparrows heading home at dusk, gulls over the shore
      const gull = kind === 'gull', span = W + 80;
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (let n = 0; n < (gull ? 4 : 6); n++) {
        const s = this.snow[n]; s.p += dt;
        const along = ((s.x * 3 + s.p * (gull ? 16 : 26) + n * 97) % span) - 40, x = gull ? along : W - along;
        const y = 30 + ((n * 131) % (H - 140)) + Math.sin(s.p * 1.4 + n) * 5, flap = Math.sin(s.p * (gull ? 5 : 9) + n) * (gull ? 3.4 : 2.6), w = gull ? 7 : 4.5;
        c.beginPath(); c.moveTo(x - w, y - flap); c.quadraticCurveTo(x - w / 2, y - 2 - flap * 0.3, x, y); c.quadraticCurveTo(x + w / 2, y - 2 - flap * 0.3, x + w, y - flap);
        if (gull) { c.strokeStyle = INK; c.lineWidth = 3.6; c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 1.9; c.stroke(); }
        else { c.strokeStyle = '#2b1a17'; c.lineWidth = 1.6; c.stroke(); }
      }
      return;
    }
    const fast = kind === 'rain' ? 15 : kind === 'snow' ? 1 : 1.4;
    const LEAF = [RED, '#f2681f', '#f5b921'], BITS = [RED, SIGN, '#58b7e0', PAPER, '#2f9e6b'];
    this.snow.forEach((s, n) => {
      s.y += s.v * fast * dt; s.p += dt;
      if (kind === 'rain') s.x -= s.v * 4 * dt;
      if (s.y > H + 8) { s.y = -8; s.x = Math.random() * (W + 60); }
      const x = kind === 'rain' ? s.x : s.x + Math.sin(s.p * (kind === 'snow' ? 1 : 1.6)) * (kind === 'snow' ? 6 : 13);
      if (kind === 'snow') { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, s.y, s.r, 0, TAU); c.fill(); return; }
      if (kind === 'rain') {
        c.strokeStyle = 'rgba(190,220,240,.5)'; c.lineWidth = 1.1; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, s.y); c.lineTo(x - 3.2, s.y + 12); c.stroke();
        return;
      }
      c.save(); c.translate(x, s.y); c.rotate(s.p * 2 + n);
      if (kind === 'petal') { c.fillStyle = n % 3 ? '#f8c1d0' : '#fde3ea'; c.beginPath(); c.ellipse(0, 0, s.r * 1.7, s.r, 0, 0, TAU); c.fill(); }
      else if (kind === 'leaf') {
        c.beginPath(); c.moveTo(-s.r * 2, 0); c.lineTo(0, -s.r * 1.1); c.lineTo(s.r * 2, 0); c.lineTo(0, s.r * 1.1); c.closePath();
        paint(c, LEAF[n % 3], 0.7);
      } else { c.fillStyle = BITS[n % BITS.length]; c.fillRect(-s.r * 1.3, -s.r * 0.7, s.r * 2.6, s.r * 1.4); }
      c.restore();
    });
  }
}

// ---------- what each alley sells: one small picture per trade ----------
// Drawn like FOOD above, in a box of about -20..20. The first alley keeps FOOD itself.
const rope = (c, pts, col, w, out = 2.4) => {
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [s, lw] of [[INK, w + out], [col, w]]) { c.strokeStyle = s; c.lineWidth = lw; c.beginPath(); pts.forEach(([x, y], n) => (n ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
};
const bowl = (c, soup, body = PAPER) => {
  box(c, -8, 11, 16, 4, 1.7, '#d9d2c2', 1.2);
  c.beginPath(); c.moveTo(-17, -3); c.lineTo(17, -3); c.quadraticCurveTo(15, 13, 0, 13); c.quadraticCurveTo(-15, 13, -17, -3); c.closePath(); paint(c, body, 1.3);
  ell(c, 0, -3, 17, 6, soup, 1.3);
};
const plate = (c, col = PAPER) => { ell(c, 0, 9, 19, 6.5, '#d9d2c2', 1.2); ell(c, 0, 7.4, 19, 6.5, col, 1.3); };
const pot = (c, soup, body = '#3b4250') => {
  box(c, -22, -1, 6, 4, 1.5, body, 1.1); box(c, 16, -1, 6, 4, 1.5, body, 1.1);
  box(c, -17, -4, 34, 17, 4, body, 1.3); ell(c, 0, -4, 17, 6, soup, 1.3);
};
const jeon = (c, col, edge = '') => { ell(c, 0, 3, 19, 12.5, edge || col, 1.3); if (edge) ell(c, 0, 3, 16, 10, col, 0); };
const bits = (c, list) => { for (const [x, y, col, r = 1.8] of list) disc(c, x, y, r, col, 0); };
const GREEN = '#4fae4f';

const DISH = {
  // dusk
  '토스트': (c) => { box(c, -14, -10, 28, 21, 3, '#d99a4a', 1.3); box(c, -11, -7.4, 22, 15.6, 2, '#f6dfa6', 0); c.fillStyle = GREEN; c.fillRect(-11, 5, 22, 3); ell(c, 0, -1, 8, 5.6, '#ffffff', 1); disc(c, 1, -1, 2.8, SIGN, 0.8); },
  '김밥': (c) => { for (const [x, y] of [[-10, 4], [10, 4], [0, -7]]) { disc(c, x, y, 9, '#1f2a22', 1.2); disc(c, x, y, 6.6, '#ffffff', 0); bits(c, [[x - 2, y - 1, SIGN, 2], [x + 2, y - 1.4, '#e8703a', 1.8], [x, y + 2.2, GREEN, 1.8]]); } },
  '컵밥': (c) => { poly(c, [[-13, -3], [13, -3], [9.4, 15], [-9.4, 15]], PAPER, 1.3); c.fillStyle = RED; c.fillRect(-11, 3, 22, 4); ell(c, 0, -4, 13, 6.4, '#ffffff', 1.2); ell(c, -3, -6, 6.4, 3.4, '#8a4a2a', 0.9); ell(c, 5, -4.4, 4, 2.6, SIGN, 0.9); bits(c, [[-1, -2.4, GREEN, 1.4], [2, -7, GREEN, 1.3]]); },
  '순대': (c) => { plate(c); for (let k = 0; k < 4; k++) { ell(c, -12 + k * 8, 3 - (k % 2) * 3, 5.6, 6.6, '#3a2622', 1.1); ell(c, -12 + k * 8, 3 - (k % 2) * 3, 3.6, 4.6, '#7a5a50', 0); bits(c, [[-13 + k * 8, 2 - (k % 2) * 3, '#d9c9b0', 0.9], [-11 + k * 8, 4.4 - (k % 2) * 3, '#d9c9b0', 0.8]]); } },
  '닭강정': (c) => { poly(c, [[-15, -2], [15, -2], [11, 15], [-11, 15]], PAPER, 1.3); c.fillStyle = RED; for (let k = 0; k < 4; k++) c.fillRect(-10 + k * 6, -1, 2.6, 15); for (const [x, y] of [[-8, -4], [0, -7], [8, -4], [-3, -1], [5, -0.4]]) { disc(c, x, y, 5.4, '#b5451f', 1.1); disc(c, x - 1.6, y - 1.8, 1.2, '#f0a070', 0); } bits(c, [[-7, -6, PAPER, 0.7], [1, -9, PAPER, 0.7], [7, -6, PAPER, 0.7]]); },
  '족발': (c) => { plate(c); for (let k = 0; k < 5; k++) { ell(c, -13 + k * 6.6, 2 - Math.abs(k - 2) * -1.2, 5.2, 7.4, '#8a5230', 1.1, 0.2); ell(c, -12.4 + k * 6.6, 3 - Math.abs(k - 2) * -1.2, 3.4, 5.4, '#ecd3ac', 0, 0.2); } ell(c, 13, 10, 4, 2.2, GREEN, 0.8); },
  '생맥주': (c) => { c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(9, 3, 6, -1.3, 1.3); c.stroke(); box(c, -11, -8, 20, 23, 2.5, '#f5b921', 1.3); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-8, -3, 2.6, 15); for (const [x, y, r] of [[-8, -9, 5], [-1, -11, 5.6], [6, -9, 5]]) disc(c, x, y, r, '#ffffff', 1.2); c.fillStyle = '#ffffff'; c.fillRect(-10, -9, 18, 4); },
  '곱창': (c) => { disc(c, 0, 2, 18, '#3b4250', 1.3); disc(c, 0, 2, 14, '#1f232b', 0); for (const [x, y, a] of [[-6, -3, 0.3], [5, -4, 1.2], [-3, 6, 2.2], [7, 5, 0.8], [0, 0.6, 1.8]]) { c.strokeStyle = INK; c.lineWidth = 5.4; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, 3.4, a, a + 4.2); c.stroke(); c.strokeStyle = '#e6c08a'; c.lineWidth = 3.2; c.beginPath(); c.arc(x, y, 3.4, a, a + 4.2); c.stroke(); } bits(c, [[-9, 5, GREEN, 1.3], [9, -2, GREEN, 1.3], [1, 10, RED, 1.2]]); },
  // snow
  '군밤': (c) => { poly(c, [[-13, -4], [13, -4], [7, 16], [-7, 16]], '#c9a36b', 1.3); c.strokeStyle = '#a07f4c'; c.lineWidth = 1; c.beginPath(); c.moveTo(-4, -2); c.lineTo(-2, 14); c.moveTo(5, -2); c.lineTo(3, 14); c.stroke(); for (const [x, y] of [[-7, -7], [1, -10], [8, -6]]) { ell(c, x, y, 6, 5.4, '#6f4020', 1.1); ell(c, x, y + 3, 4.4, 2, '#c99a5a', 0); disc(c, x - 2, y - 2, 1, '#a8703a', 0); } },
  '호빵': (c) => { box(c, -15, 6, 30, 8, 2, '#d9d2c2', 1.1); c.beginPath(); c.moveTo(-16, 8); c.quadraticCurveTo(-17, -12, 0, -12); c.quadraticCurveTo(17, -12, 16, 8); c.closePath(); paint(c, '#ffffff', 1.3); c.strokeStyle = '#cfc7b6'; c.lineWidth = 1.1; c.lineCap = 'round'; for (const a of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(a * 5, -11); c.lineTo(a * 14, -4); c.stroke(); } puff(c, -5, -15, 0.3, 2); puff(c, 6, -14, 0.7, 2); },
  '계란빵': (c) => { ell(c, 0, 5, 17, 8, '#b9772e', 1.3); ell(c, 0, 1, 17, 9.4, '#e8a94c', 1.3); ell(c, 0, -1, 10, 6, '#ffffff', 1); disc(c, 0.6, -1.4, 3.6, SIGN, 0.9); bits(c, [[-11, 3, '#b9772e', 1], [11, 2, '#b9772e', 1]]); },
  '가락우동': (c) => { bowl(c, '#e6c27a', '#27406e'); rope(c, [[-11, -3], [-5, -5.4], [1, -2.4], [8, -4.6], [12, -2.6]], '#fff8e6', 2.4, 1.6); rope(c, [[-9, -0.6], [-2, -1.6], [5, 0]], '#fff8e6', 2.4, 1.6); disc(c, 7, -5.4, 3.4, '#ffffff', 0.9); c.strokeStyle = '#e88aa0'; c.lineWidth = 1.1; c.beginPath(); c.arc(7, -5.4, 1.6, 0, 4.6); c.stroke(); bits(c, [[-6, -6, GREEN, 1.3], [-2, -4.6, GREEN, 1.2]]); },
  '코코아': (c) => { c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(11, 3, 5.4, -1.3, 1.3); c.stroke(); box(c, -12, -7, 23, 21, 4, RED, 1.3); c.fillStyle = PAPER; c.fillRect(-11, 4, 21, 3); ell(c, -0.5, -7, 11.5, 4, '#6b3a22', 1.2); box(c, -6, -9.6, 5, 4.4, 1.4, '#ffffff', 0.9); box(c, 1, -8.6, 5, 4.4, 1.4, '#ffffff', 0.9); puff(c, -1, -14, 0.4, 2); },
  '단팥죽': (c) => { bowl(c, '#7a2f2f', '#2b211c'); for (const [x, y] of [[-7, -3.6], [1, -5], [8, -2.6]]) disc(c, x, y, 3.2, '#ffffff', 0.9); bits(c, [[-2, -1, '#5a1f1f', 1.2], [4, -1.4, '#5a1f1f', 1]]); },
  '칼국수': (c) => { bowl(c, '#f0e2b6'); rope(c, [[-12, -3], [-6, -5], [0, -2.6], [6, -5], [12, -3]], '#fff8e6', 2.6, 1.6); rope(c, [[-8, -0.4], [0, -1], [8, -0.4]], '#fff8e6', 2.6, 1.6); for (const [x, y] of [[-7, -6], [5, -6.6]]) { c.beginPath(); c.arc(x, y, 2.8, 0, Math.PI); c.closePath(); paint(c, '#9ccf7a', 0.8); } bits(c, [[0, -5.6, '#e8703a', 1.3]]); },
  '만두전골': (c) => { pot(c, '#d8552b'); for (const [x, y] of [[-8, -5], [1, -6.4], [9, -4.4]]) { ell(c, x, y, 5, 3.4, '#fff3dc', 0.9); c.strokeStyle = INK; c.lineWidth = 0.7; c.beginPath(); c.arc(x, y + 1.6, 3.4, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); } bits(c, [[-3, -2, GREEN, 1.6], [5, -1.6, GREEN, 1.4], [-11, -2.6, '#fff8e6', 1.4]]); puff(c, 0, -12, 0.5, 2); },
  // blossom
  '솜사탕': (c) => { stick(c, 0, 18, 0, 0, INK, 3.4); stick(c, 0, 18, 0, 0, PAPER, 1.6); const cl = [[0, -6, 11], [-8, -2, 7], [8, -2, 7], [-5, -12, 7], [6, -12, 7]]; c.strokeStyle = INK; c.lineWidth = 2.6; for (const [x, y, r] of cl) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); } for (const [x, y, r] of cl) disc(c, x, y, r, '#f8bcd0', 0); bits(c, [[-4, -8, '#ffffff', 2.4], [5, -4, '#fbd7e2', 2.6]]); },
  '딸기우유': (c) => { box(c, -4.6, -17, 9.2, 5, 1.4, RED, 1.1); box(c, -3.6, -13, 7.2, 5, 1, '#ffffff', 1.1); box(c, -9.6, -9, 19.2, 25, 4, '#f9cbd8', 1.3); box(c, -9.6, -1, 19.2, 10, 0, '#ffffff', 1); poly(c, [[-4, 1.4], [4, 1.4], [0, 8]], RED, 0.9); c.fillStyle = GREEN; c.fillRect(-3, 0.6, 6, 1.6); bits(c, [[-1.4, 3.6, SIGN, 0.5], [1.4, 3.6, SIGN, 0.5], [0, 5.6, SIGN, 0.5]]); },
  '유부초밥': (c) => { plate(c); for (const x of [-11, 0, 11]) { ell(c, x, 0.4, 5.4, 4, '#ffffff', 1); c.beginPath(); c.moveTo(x - 6, 0); c.lineTo(x + 6, 0); c.lineTo(x + 5, 8); c.lineTo(x - 5, 8); c.closePath(); paint(c, '#d9913a', 1.1); bits(c, [[x - 1, -0.6, INK, 0.5], [x + 1.6, 0.4, INK, 0.5]]); } },
  '샌드위치': (c) => { poly(c, [[-16, 12], [16, 12], [-16, -13]], '#f1dfb0', 1.3); poly(c, [[-12, 9], [8, 9], [-12, -7]], '#ffffff', 0); c.lineCap = 'round'; for (const [o, col] of [[0, GREEN], [2.8, RED], [5.6, SIGN], [8.4, '#f0a6a0']]) { c.strokeStyle = col; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-13 + o, -10 + o * 0.2); c.lineTo(14 - o * 0.3, 11 - o * 0.2 + 0); c.stroke(); } poly(c, [[-16, 12], [16, 12], [-16, -13]], 'rgba(0,0,0,0)', 1.3); },
  '화전': (c) => { disc(c, 0, 1, 15, '#fbf3e4', 1.3); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k * TAU) / 5; ell(c, Math.cos(a) * 6, 1 + Math.sin(a) * 6, 4.6, 3.4, '#f08aa8', 0.8, a); } disc(c, 0, 1, 2.2, SIGN, 0.7); ell(c, 11, 10, 4, 1.8, GREEN, 0.7, 0.5); },
  '꽃차': (c) => { ell(c, 0, 13, 17, 4, PAPER, 1.2); c.strokeStyle = INK; c.lineWidth = 2.4; c.beginPath(); c.arc(13, 2, 4.6, -1.2, 1.4); c.stroke(); c.beginPath(); c.moveTo(-13, -5); c.lineTo(13, -5); c.quadraticCurveTo(12, 12, 0, 12); c.quadraticCurveTo(-12, 12, -13, -5); c.closePath(); paint(c, '#eaf6f4', 1.3); ell(c, 0, -5, 13, 4.4, '#f0c36a', 1.2); for (let k = 0; k < 5; k++) { const a = (k * TAU) / 5; disc(c, Math.cos(a) * 3, -5 + Math.sin(a) * 1.6, 1.8, '#f08aa8', 0); } disc(c, 0, -5, 1.1, SIGN, 0); },
  '소풍 도시락': (c) => { box(c, -19, -12, 38, 25, 3, '#a8443a', 1.3); box(c, -16.4, -9.4, 16, 20, 1.5, '#ffffff', 1); box(c, 1.4, -9.4, 15, 9, 1.5, PAPER, 1); box(c, 1.4, 1.4, 15, 9.2, 1.5, PAPER, 1); bits(c, [[-11, -3, INK, 0.6], [-7, 2, INK, 0.6], [-10, 6, INK, 0.6]]); disc(c, -8.4, 0.6, 2.4, RED, 0.7); for (const x of [5, 9.6, 14]) { disc(c, x, -5, 2.4, SIGN, 0.8); } ell(c, 6, 6, 3.4, 2.4, GREEN, 0.7); ell(c, 12, 6, 3, 2.2, '#e8703a', 0.7); },
  '딸기케이크': (c) => { poly(c, [[-17, 13], [15, 13], [15, -3], [-17, 5]], '#f6dfa6', 1.3); c.fillStyle = '#ffffff'; c.fillRect(-16, 7.6, 30, 2.4); c.fillStyle = '#f08aa8'; c.fillRect(-16, 10, 30, 1.2); poly(c, [[-17, 5], [15, -3], [15, -8], [-17, 0]], '#ffffff', 1.3); poly(c, [[2, -5.6], [10, -7.6], [6.6, -16]], RED, 1.1); c.fillStyle = GREEN; c.fillRect(3.4, -6.6, 6, 1.6); bits(c, [[5.6, -10, SIGN, 0.6], [7.6, -11.6, SIGN, 0.6]]); },
  // rain
  '라면': (c) => { pot(c, '#e2572b', '#f0c23b'); rope(c, [[-11, -4], [-7, -6.4], [-3, -3.4], [1, -6.4], [5, -3.4], [9, -6]], SIGN, 2, 1.4); ell(c, 6, -2.6, 4.4, 3, '#ffffff', 0.8); disc(c, 6.4, -2.6, 1.6, '#f5a021', 0); bits(c, [[-8, -1.6, GREEN, 1.3], [-3, -0.6, GREEN, 1.2]]); puff(c, 0, -12, 0.2, 2); },
  '김치전': (c) => { jeon(c, '#ee7d3c', '#c9541f'); bits(c, [[-8, 0, RED, 2.2], [3, -3, RED, 2.4], [8, 5, RED, 2], [-2, 7, RED, 1.8], [-10, 6, GREEN, 1.4], [9, -2, GREEN, 1.4], [0, 2, GREEN, 1.3]]); },
  '잔치국수': (c) => { bowl(c, '#efe1b8'); for (const y of [-5.4, -3, -0.8]) rope(c, [[-11, y], [-4, y - 1], [3, y + 0.6], [11, y - 0.4]], '#ffffff', 1.2, 1); box(c, -4, -8, 3, 6, 1, SIGN, 0.7); box(c, 0, -8.4, 3, 6, 1, GREEN, 0.7); box(c, 4, -8, 3, 6, 1, '#1f2a22', 0.7); },
  '수제비': (c) => { bowl(c, '#ead9a8', '#8a5a36'); for (const [x, y, r] of [[-8, -4, 0.3], [0, -6, -0.4], [8, -3.4, 0.6], [-2, -1.4, -0.2]]) { c.save(); c.translate(x, y); c.rotate(r); poly(c, [[-4, -1.6], [1, -2.6], [4.4, 0], [1, 2.4], [-3.4, 1.6]], '#fff8e6', 0.9); c.restore(); } bits(c, [[4, -6.6, GREEN, 1.3], [-11, -2.4, '#f0c96a', 1.6]]); },
  '감자전': (c) => { jeon(c, '#f3dc8e', '#b98a3a'); c.strokeStyle = '#d9b860'; c.lineWidth = 1; c.lineCap = 'round'; for (const [x, y] of [[-8, 0], [0, -3], [7, 3], [-3, 7], [4, -1]]) { c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x + 3, y + 0.6); c.stroke(); } },
  '해물파전': (c) => { jeon(c, '#eec25a', '#b98427'); c.strokeStyle = GREEN; c.lineWidth = 2; c.lineCap = 'round'; for (const y of [-3, 2, 7]) { c.beginPath(); c.moveTo(-13, y + 1); c.lineTo(13, y - 1); c.stroke(); } for (const [x, y] of [[-6, -1], [5, 4], [1, -5]]) { c.strokeStyle = INK; c.lineWidth = 3.6; c.beginPath(); c.arc(x, y, 2.6, 0.4, 4.4); c.stroke(); c.strokeStyle = '#f59a8a'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 2.6, 0.4, 4.4); c.stroke(); } bits(c, [[-10, 6, RED, 1.2], [9, -3, RED, 1.2]]); },
  '막걸리': (c) => { c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.arc(-4, -9, 7, Math.PI, 0); c.stroke(); poly(c, [[6, -2], [15, -8], [16, -5], [8, 3]], '#f0c23b', 1.2); ell(c, -4, 2, 12, 11, '#f0c23b', 1.3); box(c, -9, -10.6, 10, 3.6, 1.6, '#d9a520', 1.1); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(-12, -2, 2.4, 8); ell(c, 11, 13, 8, 3.4, '#8a5a36', 1.1); ell(c, 11, 12, 6.4, 2.2, '#fffdf2', 0.8); },
  '닭한마리': (c) => { pot(c, '#f3e9c8', '#8a909b'); ell(c, 0, -5, 10, 5.4, '#f8e2b8', 1); ell(c, -8, -3.4, 3.4, 2.4, '#f8e2b8', 0.9, 0.5); ell(c, 8, -3.4, 3.4, 2.4, '#f8e2b8', 0.9, -0.5); bits(c, [[-12, -5.4, GREEN, 1.4], [12, -5.6, GREEN, 1.4], [0, -0.6, '#f0c96a', 1.6]]); puff(c, 0, -13, 0.6, 2); },
  // sea
  '쥐포': (c) => { poly(c, [[-17, 0], [-9, -10], [6, -11], [15, -5], [18, -9], [17, 8], [14, 4], [5, 11], [-9, 10]], '#dba85a', 1.3); c.strokeStyle = '#a87428'; c.lineWidth = 1.3; c.lineCap = 'round'; for (const x of [-9, -3, 3, 9]) { c.beginPath(); c.moveTo(x - 2, -7); c.lineTo(x + 2, 7); c.stroke(); } disc(c, -11, -2, 1.2, INK, 0); },
  '오징어구이': (c) => { for (const [x, a] of [[-6, -0.2], [-2, 0], [2, 0.1], [6, 0.3]]) rope(c, [[x, 4], [x + a * 10, 17]], '#e8a070', 2.2, 1.8); poly(c, [[0, -18], [10, -7], [-10, -7]], '#e8a070', 1.3); box(c, -7, -8, 14, 14, 3, '#f0b888', 1.3); c.strokeStyle = '#a8562a'; c.lineWidth = 1.2; for (const y of [-4, 0, 4]) { c.beginPath(); c.moveTo(-5, y); c.lineTo(5, y - 1.6); c.stroke(); } bits(c, [[-2.6, 3.6, INK, 0.9], [2.6, 3.6, INK, 0.9]]); },
  '새우튀김': (c) => { for (const [x, r] of [[-7, -0.3], [0, 0], [7, 0.3]]) { c.save(); c.translate(x, -2); c.rotate(r); poly(c, [[-2.4, -13], [0, -18], [2.4, -13]], RED, 1); ell(c, 0, -5, 4.2, 9.6, '#eeb055', 1.2); bits(c, [[-1.4, -8, '#f8d48a', 0.9], [1.2, -3, '#f8d48a', 0.9]]); c.restore(); } poly(c, [[-12, -1], [12, -1], [8.4, 16], [-8.4, 16]], PAPER, 1.3); c.fillStyle = '#58b7e0'; c.fillRect(-10.4, 5, 20.8, 3.4); },
  '소라구이': (c) => { poly(c, [[-17, 6], [-6, -8], [2, -14], [5, -9], [10, -11], [11, -5], [16, -3], [14, 6], [4, 13], [-8, 12]], '#d9b98a', 1.3); for (const [x, y] of [[2, -14], [10, -11], [16, -3]]) disc(c, x, y, 1.4, '#b08a58', 0.7); c.strokeStyle = '#8a6233'; c.lineWidth = 1.3; c.lineCap = 'round'; c.beginPath(); c.arc(3, 1, 7, 0.4, 5); c.stroke(); c.beginPath(); c.arc(3.6, 1.4, 3.2, 0.2, 4.4); c.stroke(); ell(c, -10, 6, 4.4, 3, '#f6dcc0', 0.9, -0.6); },
  '조개구이': (c) => { box(c, -19, 8, 38, 5, 2, '#3b4250', 1.2); c.strokeStyle = '#8a909b'; c.lineWidth = 0.9; for (let x = -15; x <= 15; x += 5) { c.beginPath(); c.moveTo(x, 8.6); c.lineTo(x, 12.4); c.stroke(); } for (const [x, s] of [[-9, 1], [9, 0.86]]) { c.save(); c.translate(x, 5); c.scale(s, s); c.beginPath(); c.arc(0, 2, 9, Math.PI, 0); c.closePath(); paint(c, '#f1e3c4', 1.2); ell(c, 0, 1, 5.4, 2.6, '#f5a04a', 0.8); c.save(); c.rotate(-0.5); c.beginPath(); c.arc(0, -3, 9, Math.PI, 0); c.closePath(); paint(c, '#e6d3ac', 1.2); c.strokeStyle = '#b89a66'; c.lineWidth = 0.8; for (const a of [-0.6, 0, 0.6]) { c.beginPath(); c.moveTo(0, -3); c.lineTo(Math.sin(a) * 8.4, -3 - Math.cos(a) * 8.4); c.stroke(); } c.restore(); c.restore(); } puff(c, 0, -8, 0.3, 2); },
  '물회': (c) => { bowl(c, '#e2573a', '#bfe3f5'); for (const [x, y, r] of [[-8, -4, 0.3], [-1, -6, -0.2], [6, -3.6, 0.5]]) { c.save(); c.translate(x, y); c.rotate(r); box(c, -3.6, -1.6, 7.2, 3.2, 1.4, '#fff3ee', 0.8); c.restore(); } box(c, 8, -7.6, 4, 4, 0.8, '#dff3fb', 0.8); box(c, -13, -4.6, 3.6, 3.6, 0.8, '#dff3fb', 0.8); bits(c, [[2, -1.6, GREEN, 1.5], [-4, -0.8, GREEN, 1.4], [0, -4, PAPER, 0.6]]); },
  '회덮밥': (c) => { bowl(c, '#ffffff', '#2b211c'); ell(c, -7, -4, 6, 3, GREEN, 0.8); ell(c, 7, -4.6, 5.6, 2.8, '#7fbf5a', 0.8); for (const [x, y, col] of [[-3, -6, '#f59a6a'], [2, -4.6, '#f7b0a0'], [-1, -2.4, '#f59a6a'], [5, -1.6, '#f7b0a0']]) box(c, x - 2, y - 1.6, 4, 3.2, 1, col, 0.7); disc(c, 0, -4.4, 2.4, RED, 0.7); bits(c, [[-10, -1.4, '#1f2a22', 1.3], [10, -1.6, SIGN, 1.3]]); },
  '대게찜': (c) => { for (const s of [-1, 1]) { for (const [y, dy] of [[-1, -7], [3, -1], [7, 5]]) rope(c, [[s * 8, y], [s * 15, y + dy * 0.6], [s * 19, y + dy + 5]], '#d8452b', 2, 1.8); rope(c, [[s * 7, -6], [s * 12, -13]], '#d8452b', 2.4, 1.8); ell(c, s * 13.4, -15, 4, 2.8, '#d8452b', 1.1, s * -0.6); } ell(c, 0, 2, 11.5, 9.4, '#e25a38', 1.3); c.strokeStyle = '#a82f1a'; c.lineWidth = 1.1; c.beginPath(); c.arc(0, 7, 6, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); for (const s of [-1, 1]) { stick(c, s * 3, -6, s * 3.6, -9.6, INK, 1.2); disc(c, s * 3.6, -10.4, 1.4, INK, 0); } },
  // maple
  '찐옥수수': (c) => { c.save(); c.rotate(-0.5); poly(c, [[-6, 6], [-13, 18], [0, 13], [9, 19], [6, 6]], '#6fae4a', 1.2); box(c, -6.4, -17, 12.8, 27, 6.4, SIGN, 1.3); c.strokeStyle = '#c99a12'; c.lineWidth = 0.8; for (let y = -13; y < 8; y += 3.6) { c.beginPath(); c.moveTo(-6, y); c.lineTo(6, y); c.stroke(); } for (const x of [-2.2, 2.2]) { c.beginPath(); c.moveTo(x, -16); c.lineTo(x, 9); c.stroke(); } c.restore(); },
  '군고구마': (c) => { c.save(); c.rotate(-0.3); poly(c, [[-18, 1], [-11, -6], [0, -7.4], [0, 8], [-11, 6.4]], '#7a3f52', 1.3); ell(c, 0, 0.4, 3.6, 7.6, '#f7c948', 1.1); c.translate(5, 3); c.rotate(0.5); poly(c, [[0, -7.4], [11, -6], [18, 0], [11, 6.4], [0, 8]], '#7a3f52', 1.3); ell(c, 0, 0.4, 3.6, 7.6, '#f7c948', 1.1); c.restore(); puff(c, -1, -9, 0.4, 2); },
  '도토리묵': (c) => { plate(c); for (const [x, y] of [[-10, 2], [0, 0], [10, 2], [-5, 6.4], [5, 6.4]]) box(c, x - 4.6, y - 5, 9.2, 7.4, 1.4, '#8a5a36', 1.1); bits(c, [[-9, -1.4, GREEN, 1.2], [1, -3.4, RED, 1.1], [10, -1, GREEN, 1.2], [4, 4, PAPER, 0.6], [-5, 4.4, PAPER, 0.6]]); },
  '감자떡': (c) => { ell(c, 0, 9, 19, 6, '#5f9a4a', 1.2); for (const [x, y, r] of [[-9, 2, -0.2], [8, 3, 0.25], [0, -4, 0]]) { c.save(); c.translate(x, y); c.rotate(r); ell(c, 0, 0, 8.4, 5.6, '#a9a48e', 1.2); c.strokeStyle = '#7c7866'; c.lineWidth = 1; c.lineCap = 'round'; for (const dx of [-3, 0, 3]) { c.beginPath(); c.moveTo(dx, -2.6); c.lineTo(dx, 2.6); c.stroke(); } c.restore(); } },
  '산채비빔밥': (c) => { bowl(c, '#ffffff', '#c9a23a'); const cols = [GREEN, '#8a5a36', '#e8703a', '#2f7d5b', '#d9c9a0']; for (let k = 0; k < 5; k++) { const a = (k * TAU) / 5; ell(c, Math.cos(a) * 9, -3 + Math.sin(a) * 3, 4.6, 2.2, cols[k], 0.7, a * 0.3); } ell(c, 0, -3.4, 4.4, 2.4, '#ffffff', 0.8); disc(c, 0, -3.6, 1.7, SIGN, 0.6); },
  '더덕구이': (c) => { plate(c); for (const [x, r] of [[-10, -0.25], [-3, 0.1], [4, -0.1], [11, 0.25]]) { c.save(); c.translate(x, 2); c.rotate(r); poly(c, [[-3, -10], [3, -10], [3.6, 2], [0, 9], [-3.6, 2]], '#c9502e', 1.1); c.strokeStyle = '#8f2f18'; c.lineWidth = 0.8; for (const y of [-6, -2, 2]) { c.beginPath(); c.moveTo(-2.4, y); c.lineTo(2.4, y + 1); c.stroke(); } bits(c, [[0, -8, PAPER, 0.6], [1, 0, PAPER, 0.6]]); c.restore(); } },
  '버섯전골': (c) => { pot(c, '#c9773a'); for (const [x, y, col] of [[-8, -6, '#8a5a36'], [2, -7.4, '#c9a36b'], [10, -5, '#6b4630']]) { box(c, x - 1.6, y, 3.2, 5, 1, '#fff3dc', 0.8); c.beginPath(); c.arc(x, y + 0.6, 5, Math.PI, 0); c.closePath(); paint(c, col, 1); } bits(c, [[-2, -2.4, GREEN, 1.5], [6, -1.6, GREEN, 1.4], [-12, -3, RED, 1.1]]); puff(c, 0, -13, 0.7, 2); },
  '한방백숙': (c) => { pot(c, '#efe2bd', '#5a3a2a'); ell(c, -1, -5, 10, 5.4, '#f8e2b8', 1); ell(c, 8, -3.6, 3.4, 2.4, '#f8e2b8', 0.9, -0.5); rope(c, [[-12, -6], [-8, -3], [-11, -1]], '#e6cf9a', 1.4, 1.2); bits(c, [[4, -7.4, '#a82f1a', 1.6], [11, -6.4, '#a82f1a', 1.5], [-5, -1.4, GREEN, 1.3]]); puff(c, 0, -13, 0.1, 2); },
  // fest
  '핫도그': (c) => { stick(c, 0, 19, 0, 6, INK, 3.6); stick(c, 0, 19, 0, 6, '#d9b98a', 1.6); box(c, -8, -18, 16, 27, 8, '#d98a35', 1.3); rope(c, [[-4, -13], [4, -9], [-4, -5], [4, -1], [-4, 3]], RED, 1.8, 0); rope(c, [[4, -14], [-4, -10], [4, -6], [-4, -2], [4, 2]], SIGN, 1.2, 0); },
  '회오리감자': (c) => { c.save(); c.rotate(0.35); stick(c, 0, 20, 0, -20, INK, 3); stick(c, 0, 20, 0, -20, '#d9b98a', 1.3); for (let k = 0; k < 7; k++) ell(c, 0, -16 + k * 4.6, 7.4 - Math.abs(k - 3) * 0.5, 3, k % 2 ? '#f3c766' : '#e8a94c', 1.1, -0.35); bits(c, [[-3, -12, RED, 0.7], [2, -3, RED, 0.7], [-2, 6, RED, 0.7]]); c.restore(); },
  '소떡소떡': (c) => { c.save(); c.rotate(-0.6); stick(c, -21, 0, 21, 0, INK, 3.6); stick(c, -21, 0, 21, 0, '#d9b98a', 1.6); ['s', 't', 's', 't', 's'].forEach((k, n) => { if (k === 's') box(c, -16 + n * 6.6, -5.4, 5.8, 10.8, 2.8, '#c9502e', 1); else box(c, -16 + n * 6.6, -4.6, 5.8, 9.2, 2.8, PAPER, 1); }); c.strokeStyle = '#8f2f18'; c.lineWidth = 0.9; for (const n of [0, 2, 4]) { c.beginPath(); c.moveTo(-14.4 + n * 6.6, -2.6); c.lineTo(-11.8 + n * 6.6, 2.6); c.stroke(); } c.restore(); },
  '츄러스': (c) => { for (const [x, r] of [[-4, -0.25], [5, 0.2]]) { c.save(); c.translate(x, -2); c.rotate(r); box(c, -3.2, -17, 6.4, 26, 3, '#d99a4a', 1.2); c.strokeStyle = '#a8702a'; c.lineWidth = 0.9; for (const dx of [-1.1, 1.1]) { c.beginPath(); c.moveTo(dx, -15); c.lineTo(dx, 7); c.stroke(); } bits(c, [[-1.6, -11, '#ffffff', 0.6], [1.4, -5, '#ffffff', 0.6], [-1, 1, '#ffffff', 0.6]]); c.restore(); } poly(c, [[-11, 2], [12, 2], [8, 17], [-7, 17]], PAPER, 1.3); c.fillStyle = RED; c.fillRect(-9.4, 6, 20, 3); },
  '타코야키': (c) => { poly(c, [[-19, 3], [19, 3], [14, 13], [-14, 13]], '#d9b98a', 1.3); for (const x of [-11, 0, 11]) { disc(c, x, 0, 6.6, '#c98a45', 1.2); ell(c, x, -2, 5, 3, '#5a2f1a', 0); rope(c, [[x - 3.4, -3], [x - 1, -1.4], [x + 1.4, -3.2], [x + 3.4, -1.6]], '#fff8e6', 0.9, 0); bits(c, [[x - 2, -5, GREEN, 0.8], [x + 2.4, -4.4, GREEN, 0.7]]); } },
  '슬러시': (c) => { stick(c, 3, -6, 8, -20, INK, 3.6); stick(c, 3, -6, 8, -20, RED, 1.6); c.beginPath(); c.arc(0, -5, 11, Math.PI, 0); c.closePath(); paint(c, '#eaf6fb', 1.2); poly(c, [[-11, -5], [11, -5], [7.6, 16], [-7.6, 16]], '#eaf6fb', 1.3); poly(c, [[-10, -3], [10, -3], [8.6, 6], [-8.6, 6]], '#4aa8e0', 0); poly(c, [[-8.6, 6], [8.6, 6], [7, 14.6], [-7, 14.6]], '#e2573a', 0); poly(c, [[-11, -5], [11, -5], [7.6, 16], [-7.6, 16]], 'rgba(0,0,0,0)', 1.3); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-7, -1, 2, 13); },
  '큐브스테이크': (c) => { poly(c, [[-15, -1], [15, -1], [11, 16], [-11, 16]], '#2b211c', 1.3); c.fillStyle = SIGN; c.fillRect(-12.6, 6, 25.2, 3); for (const [x, y] of [[-8, -4], [0, -7], [8, -4], [-4, 0], [4, 0]]) { box(c, x - 4.4, y - 4, 8.8, 7.6, 1.6, '#8a4a2a', 1.1); c.fillStyle = '#c9785a'; c.fillRect(x - 3.4, y - 3, 6.8, 1.8); } rope(c, [[-13, -7], [-9, -12]], GREEN, 1.6, 1.4); bits(c, [[10, -9, PAPER, 0.8], [2, -11, PAPER, 0.7]]); },
  '바비큐': (c) => { stick(c, -21, 1, 21, 1, INK, 3); stick(c, -21, 1, 21, 1, '#8a909b', 1.2); ell(c, 0, 1, 15, 10, '#a8532a', 1.3); c.strokeStyle = '#6b2f14'; c.lineWidth = 1.3; c.lineCap = 'round'; for (const x of [-8, -2, 4, 10]) { c.beginPath(); c.moveTo(x - 2, -6); c.lineTo(x - 5, 8); c.stroke(); } ell(c, -5, -4, 4.6, 2, '#d98a5a', 0, -0.3); for (const s of [-1, 1]) box(c, s * 17 - 2.4, -3, 4.8, 8, 2, PAPER, 1); for (const [x, h] of [[-9, 5], [0, 7], [9, 5]]) poly(c, [[x - 3, 19], [x, 19 - h], [x + 3, 19]], '#f5a021', 0.9); },
};
// What is painted for slot i of an alley.
function dishOf(alleyId, i) { return DISH[SHOPS[alleyId]?.[i]?.name] || FOOD[i]; }

// ---------- stalls and passers-by seen from the front (the first screen, the opening pages) ----------
// A stall standing on (0, 0). `cook` is where the cook stands (x), `food` a colour for what lies on
// the counter or a function that draws one dish; returns nothing, steams nothing (see `puff`).
function frontStall(c, x, y, s, K, cook, food, glow = '255,225,150') {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = `rgba(${glow},.16)`; c.beginPath(); c.ellipse(0, 5, 70, 13, 0, 0, TAU); c.fill();
  box(c, -42, -72, 84, 46, 2, K.wall, 1.5);
  box(c, -36, -66, 72, 28, 1.5, '#fff3c4', 1.2);
  for (let k = 0; k < 4; k++) { box(c, -32 + k * 18, -66, 9, 13, 1, k % 2 ? PAPER : SIGN, 0.9); c.fillStyle = INK; c.fillRect(-30 + k * 18, -61, 5, 1); c.fillRect(-30 + k * 18, -58, 5, 1); }
  box(c, cook - 6.5, -47, 13, 12, 4, K.a, 1.1); disc(c, cook, -52, 6, '#f8cfa8', 1.1);
  box(c, cook - 6.4, -60.6, 12.8, 4.6, 2, PAPER, 0.9);
  box(c, -47, -40, 94, 9, 2, '#7a5a3c', 1.4);
  if (typeof food === 'function') for (let k = 0; k < 3; k++) { c.save(); c.translate(-22 + k * 17 + (cook > 0 ? -8 : 8), -45); c.scale(0.36, 0.36); food(c); c.restore(); }
  else for (let k = 0; k < 5; k++) ell(c, -30 + k * 13 + (cook > 0 ? -8 : 8), -42.6, 4.6, 2.8, food, 1);
  box(c, -44, -31, 88, 31, 2, K.b, 1.4);
  c.fillStyle = K.a; for (let k = 0; k < 5; k++) c.fillRect(-38 + k * 17, -30, 8, 29);
  box(c, -46, -74, 4, 74, 1, IRON, 1); box(c, 42, -74, 4, 74, 1, IRON, 1);
  for (let k = 0; k < 8; k++) { c.beginPath(); c.arc(-45.5 + k * 13, -78, 6.5, 0, Math.PI); c.closePath(); paint(c, k % 2 ? PAPER : K.a, 1.1); }
  box(c, -52, -94, 104, 16, 3, K.a, 1.5);
  c.fillStyle = PAPER; for (let k = 0; k < 5; k++) c.fillRect(-42 + k * 21, -93, 9, 14);
  box(c, -52, -94, 104, 16, 3, 'rgba(0,0,0,0)', 1.5);
  box(c, -24, -112, 48, 18, 2, SIGN, 1.4);
  if (typeof food !== 'function') { c.fillStyle = INK; c.fillRect(-16, -106, 32, 2.4); c.fillRect(-11, -101, 22, 2); }
  stick(c, 48, -90, 48, -78, INK, 1); ell(c, 48, -71, 5.4, 7, RED, 1.1); c.fillStyle = SIGN; c.fillRect(45, -72, 6, 1.6);
  c.restore();
}
// Somebody passing by: one colour, or (with `skin`) a coat, a face and hair.
function passer(c, x, y, s, col, bag = '', skin = '') {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(0, 0.6, 9, 2.4, 0, 0, TAU); c.fill();
  if (skin) {
    box(c, -5, -9, 4, 9, 1.4, '#3b4250', 0.9); box(c, 1, -9, 4, 9, 1.4, '#3b4250', 0.9);
    box(c, -7.6, -24, 15.2, 17, 5.6, col, 1.1); disc(c, 0, -30, 7.6, skin, 1.1);
    c.beginPath(); c.arc(0, -31.4, 7.7, Math.PI, 0); c.closePath(); paint(c, '#2b211c', 1);
  } else {
    c.fillStyle = col; rr(c, -5, -9, 4, 9, 1.4); c.fill(); rr(c, 1, -9, 4, 9, 1.4); c.fill();
    rr(c, -7.6, -24, 15.2, 17, 5.6); c.fill();
    c.beginPath(); c.arc(0, -30, 7.6, 0, TAU); c.fill();
  }
  if (bag) box(c, 6.4, -13, 6.4, 7.4, 1, bag, 0.8);
  c.restore();
}

// ---------- the first screen: the way into the night market ----------
// One tall picture that moves: the moon over the town, stalls down both sides of the lane, lights
// blinking across it, people coming and going, steam off the cart, and the owner waving beside it
// with whoever has been met so far (`cast`). Paints into `cv`; returns frame(t), t in seconds.
export function gateScene(cv, { cast = [], gold = false, xmas = false } = {}) {
  const GW = 390, GH = 844, HZ = 392;
  cv.width = GW * 2; cv.height = GH * 2;
  const out = cv.getContext('2d');
  const bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
  const c0 = bg.getContext('2d'); c0.scale(2, 2);
  let seed = 90210;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const roadX = (y, side) => { const f = (y - HZ) / (GH - HZ); return side < 0 ? 150 - f * 210 : 240 + f * 210; };
  const star = Scene.prototype.star;

  // ---- what stands still, painted once ----
  let c = c0;
  c.fillStyle = '#18202e'; c.fillRect(0, 0, GW, GH);
  c.fillStyle = '#1f2a3d'; c.fillRect(0, 236, GW, HZ - 236);
  c.fillStyle = '#273550'; c.fillRect(0, 322, GW, HZ - 322);
  const stars = [];
  for (let k = 0; k < 70; k++) { const x = rnd() * GW, y = rnd() * 330, r = 0.5 + rnd() * 1.1; if (k % 5 === 0) stars.push([x, y, r, rnd() * 6]); else { c.fillStyle = `rgba(255,250,240,${0.35 + rnd() * 0.55})`; c.fillRect(x, y, r, r); } }
  disc(c, 322, 282, 31, '#ffe9a8', 2.2);
  for (const [x, y, r] of [[310, 272, 6], [334, 292, 4.4], [326, 266, 2.6], [306, 296, 3]]) ell(c, x, y, r, r * 0.86, '#f0d37f', 0);
  let bx = -8;
  const wins = [];
  while (bx < GW) {
    const w = 26 + rnd() * 30, h = 34 + rnd() * 74;
    c.fillStyle = '#111824'; c.fillRect(bx, HZ - h, w, h);
    for (let wy = HZ - h + 7; wy < HZ - 8; wy += 9) for (let wx = bx + 5; wx < bx + w - 6; wx += 8) if (rnd() < 0.3) { const col = rnd() < 0.7 ? '#ffd98a' : '#bfe3f5'; if (rnd() < 0.12) wins.push([wx, wy, col, rnd() * 9]); else { c.fillStyle = col; c.fillRect(wx, wy, 3.6, 4.6); } }
    if (rnd() < 0.4) { c.fillStyle = '#111824'; c.fillRect(bx + w * 0.3, HZ - h - 9, 10, 9); c.fillRect(bx + w * 0.3 + 2, HZ - h - 12, 6, 3); }
    else if (rnd() < 0.5) { c.strokeStyle = '#111824'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(bx + w * 0.6, HZ - h); c.lineTo(bx + w * 0.6, HZ - h - 16); c.moveTo(bx + w * 0.6 - 5, HZ - h - 11); c.lineTo(bx + w * 0.6 + 5, HZ - h - 11); c.stroke(); }
    bx += w + 1;
  }
  c.fillStyle = '#141a25'; c.fillRect(0, HZ, GW, GH - HZ);
  c.beginPath(); c.moveTo(150, HZ); c.lineTo(240, HZ); c.lineTo(roadX(GH, 1), GH); c.lineTo(roadX(GH, -1), GH); c.closePath(); c.fillStyle = '#4b5361'; c.fill();
  c.save(); c.clip();
  for (let k = 1; k < 16; k++) { const y = HZ + (k / 16) ** 1.9 * (GH - HZ); c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(0, y, GW, 1 + k * 0.12); }
  for (let k = 0; k < 26; k++) { const f = rnd() ** 0.7, y = HZ + 8 + f * (GH - HZ - 8), x = roadX(y, -1) + rnd() * (roadX(y, 1) - roadX(y, -1)); c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(x, y, 6 + f * 26, 1 + f * 1.4); }
  c.fillStyle = 'rgba(255,225,150,.1)'; c.beginPath(); c.ellipse(195, 664, 190, 40, 0, 0, TAU); c.fill();
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 2;
  c.beginPath(); c.moveTo(150, HZ); c.lineTo(roadX(GH, -1), GH); c.moveTo(240, HZ); c.lineTo(roadX(GH, 1), GH); c.stroke();
  const STALLS = [[116, 426, 0.46, 4, -12, '#f0c9a0'], [274, 426, 0.46, 1, 12, '#e8a54b'], [62, 506, 0.8, 2, 14, '#e8a54b'], [328, 506, 0.8, 3, -14, '#d98c5a'], [-6, 632, 1.3, 0, 16, '#e8a54b'], [396, 632, 1.3, 6, -16, '#f0c9a0']];
  for (const [x, y, s, k, cook, food] of STALLS) frontStall(c, x, y, s, KIND[k], cook, food);

  // ---- what moves ----
  const WIRES = [[96, 376, 294, 376, 9, 9, 2.2], [22, 404, 368, 404, 13, 10, 3.6], [-10, 430, 400, 430, 18, 9, 5.4]];
  const COLS = [SIGN, RED, PAPER, '#58b7e0'];
  const lights = (t) => {
    WIRES.forEach(([x0, y0, x1, y1, sag, n, r], w) => {
      const sway = Math.sin(t * 0.9 + w * 1.7) * 1.4;
      c.strokeStyle = INK; c.lineWidth = 1 + r * 0.14; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + sway, (y0 + y1) / 2 + sag * 2, x1, y1); c.stroke();
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n, x = x0 + (x1 - x0) * f + sway * 4 * f * (1 - f) * 0.5, y = y0 + (y1 - y0) * f + sag * 4 * f * (1 - f) + r * 0.8;
        const on = (Math.floor(t * 1.6) + k + w) % 3 !== 0;
        if (on) { c.fillStyle = 'rgba(255,240,190,.2)'; c.beginPath(); c.arc(x, y, r * 2.3, 0, TAU); c.fill(); }
        disc(c, x, y, r, on ? COLS[k % 4] : '#5d6470', 0.6 + r * 0.14);
      }
    });
  };
  const WALK = [[0.02, 0.3, 0, '', 1], [0.31, 0.62, 1, SIGN, -1], [0.55, 0.44, 0, '', 1], [0.74, 0.36, 2, PAPER, -1], [0.16, 0.7, 1, RED, 1], [0.9, 0.52, 0, '', -1], [0.43, 0.26, 2, '', 1], [0.66, 0.74, 1, '', -1]];
  const walkers = (t) => {
    const list = WALK.map(([p, lane, shade, bag, dir]) => {
      let u = (t * 0.022 + p) % 1; if (dir < 0) u = 1 - u;
      return { f: 0.03 + u * 0.3, u, lane, shade, bag, p };
    }).sort((a, b) => a.f - b.f);
    for (const w of list) {
      const y = HZ + w.f * (GH - HZ), x = roadX(y, -1) + w.lane * (roadX(y, 1) - roadX(y, -1)), s = 0.36 + w.f * 2.3;
      c.globalAlpha = Math.min(1, w.u * 9, (1 - w.u) * 9);
      passer(c, x, y + 20 - Math.abs(Math.sin(t * 5 + w.p * 20)) * 1.6 * s, s, ['#0f141d', '#141b28', '#1a2231'][w.shade], w.bag);
    }
    c.globalAlpha = 1;
  };
  const cart = (t) => {
    c.save(); c.translate(112, 640); c.scale(1.32, 1.32);
    c.fillStyle = 'rgba(0,0,0,.34)'; c.beginPath(); c.ellipse(0, 1, 52, 7, 0, 0, TAU); c.fill();
    box(c, -40, -46, 80, 36, 3, '#f2681f', 1.6);
    c.fillStyle = '#c44d10'; c.fillRect(-39, -18, 78, 7);
    box(c, -30, -41, 60, 17, 2, PAPER, 1.2);
    ell(c, -2, -32.4, 12, 6, '#e8a54b', 1.2); poly(c, [[9, -32.4], [17, -38], [17, -27]], '#c97a35', 1.1); disc(c, -8, -33.6, 1.1, INK, 0);
    c.strokeStyle = '#c97a35'; c.lineWidth = 0.9; for (const x of [-3, 1, 5]) { c.beginPath(); c.arc(x, -32.4, 3.4, -1, 1); c.stroke(); }
    for (const x of [-24, 24]) { disc(c, x, -7, 9, '#22262e', 1.6); disc(c, x, -7, 3.4, '#8a909b', 1); }
    box(c, -45, -53, 90, 8, 2, IRON, 1.4);
    for (let k = 0; k < 5; k++) { ell(c, -30 + k * 14, -56.4, 5.6, 3.2, '#e8a54b', 1); poly(c, [[-25 + k * 14, -56.4], [-21.4 + k * 14, -59], [-21.4 + k * 14, -54]], '#c97a35', 0.8); }
    stick(c, -41, -53, -41, -106, IRON, 2.2); stick(c, 41, -53, 41, -106, IRON, 2.2);
    for (let k = 0; k < 8; k++) { c.beginPath(); c.arc(-45.5 + k * 13, -104, 6.5, 0, Math.PI); c.closePath(); paint(c, k % 2 ? PAPER : RED, 1.1); }
    box(c, -52, -120, 104, 16, 3, RED, 1.6);
    c.fillStyle = PAPER; for (let k = 0; k < 5; k++) c.fillRect(-42 + k * 21, -119, 9, 14);
    box(c, -52, -120, 104, 16, 3, 'rgba(0,0,0,0)', 1.6);
    const sw = Math.sin(t * 1.7) * 0.12;
    c.save(); c.translate(34, -104); c.rotate(sw); stick(c, 0, 0, 0, 12, INK, 1); ell(c, 0, 19, 5.6, 7.4, SIGN, 1.2); c.fillStyle = RED; c.fillRect(-3, 18, 6, 1.6); c.restore();
    puff(c, -12, -64, t * 0.5 + 0.15, 3); puff(c, 6, -70, t * 0.5 + 0.5, 3); puff(c, -2, -82, t * 0.5 + 0.8, 2);
    c.restore();
  };
  const SPOT = [[272, 628], [318, 644], [352, 624], [296, 658], [30, 658], [372, 656]];
  const folk = cast.slice(0, SPOT.length).map((who, k) => [who, ...SPOT[k], k]).sort((a, b) => a[2] - b[2]);
  const flies = []; for (let k = 0; k < 14; k++) flies.push([rnd() * GW, 440 + rnd() * 200, rnd() * 6]);

  return (t) => {
    c = out;
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bg, 0, 0); c.setTransform(2, 0, 0, 2, 0, 0);
    for (const [x, y, r, p] of stars) { c.fillStyle = `rgba(255,250,240,${0.5 + 0.45 * Math.sin(t * 1.6 + p)})`; c.fillRect(x, y, r + 0.4, r + 0.4); }
    for (const [x, y, r, p] of [[52, 44, 3.4, 0], [338, 96, 2.8, 2], [196, 262, 3, 4], [28, 214, 2.6, 1]]) { c.fillStyle = '#ffe9a8'; star.call(null, c, x, y, r * (0.8 + 0.25 * Math.sin(t * 2 + p)), t + p); }
    for (const [x, y, w, sp] of [[70, 300, 54, 5], [262, 338, 40, 3.4], [-6, 252, 40, 2.4]]) { const cx = ((x + t * sp + 60) % (GW + 120)) - 60; c.fillStyle = '#2c3a55'; rr(c, cx, y, w, 9, 4.5); c.fill(); rr(c, cx + w * 0.22, y - 6, w * 0.5, 9, 4.5); c.fill(); }
    for (const [x, y, col, p] of wins) if (Math.sin(t * 0.35 + p) > -0.3) { c.fillStyle = col; c.fillRect(x, y, 3.6, 4.6); }
    for (const [x, y, s, , cook] of STALLS) { c.save(); c.translate(x, y); c.scale(s, s); puff(c, -cook, -70, t * 0.45 + s, 3); puff(c, -cook + 8, -76, t * 0.45 + 0.4 + s, 2); c.restore(); }
    walkers(t); lights(t); cart(t);
    for (const [who, x, y, k] of folk) {
      const hop = Math.abs(Math.sin(t * 2.2 + k * 1.3)) * 2.4;
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y + 1, 17, 4, 0, 0, TAU); c.fill();
      c.save(); c.translate(x, y - hop); c.scale(1.9, 1.9); drawFolk(c, who, 'joy'); c.restore();
    }
    c.fillStyle = 'rgba(0,0,0,.34)'; c.beginPath(); c.ellipse(222, 655, 25, 6, 0, 0, TAU); c.fill();
    c.save(); c.translate(222, 654 - Math.abs(Math.sin(t * 2.6)) * 2); c.scale(2.7, 2.7);
    drawOwner(c, { mood: 'cheer', wave: true, gold, t });
    if (xmas) { poly(c, [[-8.6, -36.2], [8.6, -36.2], [9.8, -50.4]], RED, 1.2); box(c, -9.8, -38.8, 19.6, 4.6, 2.3, '#ffffff', 1.1); disc(c, 10.6, -51, 2.7, '#ffffff', 1); }
    c.restore();
    for (const [x, y, p] of flies) { const fx = x + Math.sin(t * 0.6 + p) * 9, fy = y + Math.cos(t * 0.8 + p * 2) * 6, a = 0.5 + 0.5 * Math.sin(t * 2.4 + p * 3); c.fillStyle = `rgba(255,243,150,${0.22 * a})`; c.beginPath(); c.arc(fx, fy, 4.2, 0, TAU); c.fill(); c.fillStyle = `rgba(255,243,154,${0.3 + 0.7 * a})`; c.beginPath(); c.arc(fx, fy, 1.3, 0, TAU); c.fill(); }
  };
}

// ---------- opening a stall: three small pictures, one per panel ----------
// `kind` says what the panel shows (see shops.js); the alley gives the colours, the weather and the
// people, the slot gives the building and the dish.
const WEATHER = {
  moon: (c, r) => { disc(c, 236, 34, 20, '#ffe9a8', 1.6); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.6; c.lineCap = 'round'; for (let k = 0; k < 6; k++) { const x = 20 + r() * 200, y = 20 + r() * 70; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 16, y - 5, x + 30, y); c.stroke(); } },
  dusk: (c) => { c.fillStyle = '#f5a04a'; c.fillRect(0, 0, 300, 60); c.fillStyle = '#f7c26a'; c.fillRect(0, 60, 300, 34); disc(c, 220, 86, 30, '#ffe27a', 1.8); },
  snow: (c, r) => { for (let k = 0; k < 46; k++) disc(c, r() * 300, r() * 150, 1.2 + r() * 2, '#ffffff', 0); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(60, 100, 60, 8, 0, 0, TAU); c.ellipse(240, 102, 70, 9, 0, 0, TAU); c.fill(); },
  blossom: (c, r) => { for (let k = 0; k < 34; k++) ell(c, r() * 300, r() * 150, 3.4, 2, k % 3 ? '#f8bcd0' : '#ffffff', 0, r() * 3); },
  rain: (c, r) => { c.strokeStyle = 'rgba(190,220,245,.75)'; c.lineWidth = 1.5; c.lineCap = 'round'; for (let k = 0; k < 60; k++) { const x = r() * 320, y = r() * 150; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 5, y + 13); c.stroke(); } for (let k = 0; k < 5; k++) { c.strokeStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(30 + r() * 240, 118 + r() * 24, 9, 2.4, 0, 0, TAU); c.stroke(); } },
  sea: (c) => { c.fillStyle = '#8fd0ee'; c.fillRect(0, 0, 300, 70); disc(c, 232, 30, 17, '#ffe27a', 1.6); c.fillStyle = '#2f8bb5'; c.fillRect(0, 70, 300, 26); c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; c.lineCap = 'round'; for (let k = 0; k < 7; k++) { const x = 12 + k * 42, y = 76 + (k % 2) * 9; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 8, y - 5, x + 16, y); c.stroke(); } },
  maple: (c, r) => { for (let k = 0; k < 30; k++) { c.save(); c.translate(r() * 300, r() * 150); c.rotate(r() * 6); poly(c, [[0, -5], [2, -1.6], [5, -1], [2.4, 1.4], [3, 5], [0, 3], [-3, 5], [-2.4, 1.4], [-5, -1], [-2, -1.6]], ['#d8452b', '#f5a021', '#c9541f'][k % 3], 0.6); c.restore(); } },
  fest: (c, r) => { for (const [x, y, col] of [[70, 36, SIGN], [228, 30, '#f08aa8'], [150, 54, '#58b7e0']]) { c.strokeStyle = col; c.lineWidth = 2; c.lineCap = 'round'; for (let k = 0; k < 12; k++) { const a = (k * TAU) / 12; c.beginPath(); c.moveTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); c.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22); c.stroke(); } disc(c, x, y, 2.6, PAPER, 0); } },
};
const cutCache = new Map();
export function cutPic(alleyId, i, kind, gold = false) {
  const key = [alleyId, i, kind, gold].join('|');
  if (cutCache.has(key)) return cutCache.get(key);
  const theme = THEMES.find((t) => t.id === alleyId) || THEMES[0], n = THEMES.indexOf(theme);
  const shop = SHOPS[alleyId][i], dish = dishOf(alleyId, i), K = KIND[i];
  const PW = 300, PH = 150, cv = document.createElement('canvas');
  cv.width = PW * 2; cv.height = PH * 2;
  const c = cv.getContext('2d'); c.scale(2, 2);
  let seed = 31 + n * 97 + i * 13 + kind.length * 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const lane = () => { c.fillStyle = theme.ground; c.fillRect(0, 0, PW, PH); c.fillStyle = theme.street; c.fillRect(0, 96, PW, PH - 96); c.fillStyle = theme.curb; c.fillRect(0, 94, PW, 4); for (let k = 0; k < 9; k++) { c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(rnd() * PW, 102 + rnd() * 44, 14 + rnd() * 20, 1.4); } };
  const owner = (x, y, s, mood, flip = false) => { c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(x, y + 1, 9 * s, 2.4 * s, 0, 0, TAU); c.fill(); c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); drawOwner(c, { mood, wave: mood === 'cheer', gold, t: 0.3 }); c.restore(); };
  const bubble = (x, y, rx, ry, tx, ty) => { for (const [f, r] of [[0.82, 2.2], [0.62, 3.6]]) disc(c, tx + (x - tx) * f * 0.5 + (x - tx) * 0.2, ty + (y + ry - ty) * f, r, '#ffffff', 1.2); ell(c, x, y, rx, ry, '#ffffff', 1.6); };
  const COAT = ['#2a62c9', '#d8342b', '#2f9e6b', '#f5b921', '#8a5a9a', '#f2681f'];

  if (kind === 'look') {            // a lot to let, and the owner sizing it up
    lane();
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(150, 36, 122, 60);
    c.setLineDash([6, 5]); c.strokeStyle = PAPER; c.lineWidth = 2; c.strokeRect(150, 36, 122, 60); c.setLineDash([]);
    for (let k = 0; k < 5; k++) { c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(160 + rnd() * 96, 74 + rnd() * 18, 8, 2); }
    stick(c, 211, 96, 211, 60, INK, 3); box(c, 186, 40, 50, 24, 2, SIGN, 1.6); label(c, '임대', 211, 53, 15, INK);
    c.save(); c.translate(258, 28); c.scale(0.5, 0.5); disc(c, 0, 0, 22, PAPER, 2.6); dish(c); c.restore();
    owner(84, 136, 2.3, 'smile');
    box(c, 96, 96, 14, 18, 1.4, PAPER, 1.1); c.fillStyle = INK; for (const y of [101, 105, 109]) c.fillRect(99, y, 8, 1);
  } else if (kind === 'think') {    // the owner and the dish in her head
    c.fillStyle = '#f4ead5'; c.fillRect(0, 0, PW, PH);
    c.fillStyle = K.a; c.globalAlpha = 0.16; for (let k = 0; k < 9; k++) c.fillRect(k * 36 - 6, 0, 18, PH); c.globalAlpha = 1;
    c.fillStyle = '#d9cdb2'; c.fillRect(0, 128, PW, 22); c.fillStyle = INK; c.fillRect(0, 127, PW, 1.6);
    bubble(196, 58, 74, 46, 96, 92);
    c.save(); c.translate(196, 60); c.scale(2.6, 2.6); dish(c); c.restore();
    owner(70, 140, 2.5, 'smile');
  } else if (kind === 'crowd') {    // the people of this alley, passing
    lane();
    [[10, KIND[(i + 2) % 8]], [206, KIND[(i + 5) % 8]]].forEach(([x, B]) => { box(c, x + 4, 46, 76, 48, 2, B.wall, 1.4); box(c, x + 10, 56, 64, 22, 1.5, '#fff3c4', 1.1); for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(x + 6 + k * 12, 46, 6, 0, Math.PI); c.closePath(); paint(c, k % 2 ? B.b : B.a, 1.1); } box(c, x, 33, 84, 13, 2, B.a, 1.4); });
    for (const [x, y, s, k] of [[44, 118, 1.25, 0], [262, 116, 1.2, 3], [206, 124, 1.35, 5]]) passer(c, x, y, s, COAT[(k + i) % 6], k % 2 ? PAPER : '', '#f8cfa8');
    [[alleyId, 150, 140], [`${alleyId}-a`, 96, 134], [`${alleyId}-b`, 236, 142]].forEach(([who, x, y]) => { c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(x, y + 1, 15, 3.6, 0, 0, TAU); c.fill(); c.save(); c.translate(x, y); c.scale(1.9, 1.9); drawFolk(c, who, who === alleyId ? 'joy' : 'smile'); c.restore(); });
    ell(c, 196, 34, 26, 19, '#ffffff', 1.6); poly(c, [[180, 48], [170, 62], [190, 51]], '#ffffff', 1.4); c.fillStyle = '#ffffff'; c.fillRect(180, 45, 10, 5);
    c.save(); c.translate(196, 35); c.scale(0.8, 0.8); dish(c); c.restore(); label(c, '?', 216, 24, 15, RED);
  } else if (kind === 'count') {    // the sums, on the back of a receipt
    c.fillStyle = '#b98a5a'; c.fillRect(0, 0, PW, PH);
    c.fillStyle = 'rgba(0,0,0,.08)'; for (let k = 0; k < 7; k++) c.fillRect(0, 12 + k * 22, PW, 2);
    c.save(); c.translate(96, 76); c.rotate(-0.06);
    c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(-64, -56, 136, 122);
    box(c, -68, -60, 136, 122, 2, PAPER, 1.6);
    c.fillStyle = '#b9d6ea'; for (let k = 0; k < 6; k++) c.fillRect(-58, -34 + k * 15, 116, 1.2);
    c.fillStyle = RED; c.fillRect(-36, -58, 1.2, 118);
    c.fillStyle = INK; for (let k = 0; k < 5; k++) { c.fillRect(-30, -42 + k * 15, 28 + rnd() * 26, 2.6); c.fillRect(34, -42 + k * 15, 16 + rnd() * 8, 2.6); }
    c.fillStyle = RED; c.fillRect(22, 36, 34, 3); c.fillRect(22, 41, 34, 1.4);
    c.save(); c.translate(-50, -40); c.scale(0.32, 0.32); dish(c); c.restore();
    c.restore();
    for (const [x, hgt] of [[196, 5], [220, 8], [244, 3]]) for (let k = 0; k < hgt; k++) { ell(c, x, 126 - k * 5, 11, 4, '#d9a520', 1.1); ell(c, x, 124.6 - k * 5, 11, 4, SIGN, 1.1); }
    box(c, 204, 24, 62, 56, 4, '#3b4250', 1.6); box(c, 210, 30, 50, 14, 2, '#cfe6c8', 1.1);
    for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) box(c, 210 + q * 13, 49 + r * 10, 10.6, 7.4, 1.4, q === 3 ? RED : PAPER, 0.9);
    c.save(); c.translate(160, 40); c.rotate(0.5); box(c, -3, -30, 6, 50, 2, SIGN, 1.2); poly(c, [[-3, 20], [3, 20], [0, 29]], '#f8cfa8', 1.1); c.restore();
  } else if (kind === 'weather') {  // what the air is like here
    lane();
    WEATHER[alleyId]?.(c, rnd);
    c.fillStyle = theme.street; c.fillRect(0, 98, PW, PH - 98); c.fillStyle = theme.curb; c.fillRect(0, 94, PW, 4);
    if (alleyId === 'snow') { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(60, 100, 60, 7, 0, 0, TAU); c.ellipse(240, 101, 70, 8, 0, 0, TAU); c.fill(); for (let k = 0; k < 14; k++) disc(c, rnd() * 300, 100 + rnd() * 50, 1.4 + rnd() * 1.6, '#ffffff', 0); }
    if (alleyId === 'rain') { c.strokeStyle = 'rgba(190,220,245,.75)'; c.lineWidth = 1.5; for (let k = 0; k < 22; k++) { const x = rnd() * 320, y = 96 + rnd() * 54; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 5, y + 13); c.stroke(); } }
    owner(120, 138, 2.4, alleyId === 'dusk' || alleyId === 'fest' || alleyId === 'blossom' ? 'cheer' : 'smile');
    if (alleyId === 'rain') { stick(c, 142, 128, 142, 60, INK, 2.4); c.beginPath(); c.arc(142, 64, 40, Math.PI, 0); c.closePath(); paint(c, RED, 1.6); c.fillStyle = PAPER; c.beginPath(); c.moveTo(142, 64); c.arc(142, 64, 40, Math.PI * 1.25, Math.PI * 1.5); c.closePath(); c.fill(); }
    passer(c, 226, 132, 1.5, COAT[(i + 1) % 6], '', '#f8cfa8'); passer(c, 258, 126, 1.3, COAT[(i + 4) % 6], PAPER, '#f8cfa8');
  } else {                          // cook, queue: the stall itself at work
    lane();
    const line = kind === 'queue', sx = line ? 78 : 118;
    frontStall(c, sx, 142, 1.22, K, line ? -14 : 14, dish, theme.pool);
    label(c, shop.name, sx, 142 - 103 * 1.22 + 1, shop.name.length > 4 ? 10.5 : 14, INK);
    c.save(); c.translate(sx + (line ? 14 : -14) * 1.22, 142 - 49 * 1.22); c.scale(1.5, 1.5); puff(c, 0, 0, 0.2, 3); puff(c, 6, -6, 0.6, 3); c.restore();
    if (line) {
      for (let k = 0; k < 5; k++) passer(c, 160 + k * 27, 140 - (k % 2) * 4, 1.5 - k * 0.04, COAT[(k + i) % 6], k === 2 ? SIGN : '', '#f8cfa8');
      for (const [x, y] of [[172, 62], [226, 54]]) { c.save(); c.translate(x, y); c.scale(0.5, 0.5); disc(c, 0, 0, 22, PAPER, 2.4); dish(c); c.restore(); }
    } else {
      c.beginPath(); for (let k = 0; k < 24; k++) { const a = (k * TAU) / 24, q = k % 2 ? 25 : 36; c.lineTo(214 + Math.cos(a) * q, 46 + Math.sin(a) * q); } c.closePath(); paint(c, SIGN, 1.8);
      c.save(); c.translate(214, 47); c.scale(1.25, 1.25); dish(c); c.restore();
      owner(262, 144, 2.1, 'cheer', true);
    }
  }
  const url = cv.toDataURL('image/png');
  cutCache.set(key, url);
  return url;
}
