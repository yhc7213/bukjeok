// 북적 — the words of the story: who the owner is, what they say on arriving in each alley,
// their chatter while the stalls run, and the epilogue. No DOM and no rules here.
import * as C from './core.js';
import { SHOPS } from './shops.js';

// The owner started with one 붕어빵 cart, and the nickname stuck.
export const OWNER = '붕 사장님';

export const WELCOME = [
  '어서 와요! 난 이 골목에서 붕어빵을 굽는 붕 사장이에요.',
  '가진 건 수레 한 대뿐이지만, 언젠가 발 디딜 틈 없이 북적이는 골목을 만드는 게 꿈이랍니다. 같이 해 볼래요?',
];

// Said on arriving, one entry per alley in C.ALLEYS order.
const ARRIVE = {
  moon: ['처음 그 자리, 달밤 골목이에요. 수레를 놓던 곳에 오늘도 불을 켭니다.'],
  dusk: ['소문 듣고 여기까지 왔어요. 퇴근길 사람들이 쏟아져 나오는 골목이래요.', '빈손으로 다시 시작이지만, 우리 손맛은 그대로잖아요.'],
  snow: ['첫눈이에요! 이런 날엔 따끈한 게 제값을 하죠.', '손 호호 불며 줄 서는 손님들, 얼른 맞이해요.'],
  blossom: ['꽃이 피니까 다들 발걸음이 느긋해졌어요.', '한 집 들르고, 또 한 집… 꽃구경은 원래 먹으면서 하는 거죠.'],
  rain: ['비가 오네요. 걱정 마요, 천막 밑은 비 피하는 손님으로 더 붐비는 법이에요.', '줄이 길어져도 다들 기다려 줄 거예요.'],
  sea: ['바다다! 관광버스가 줄지어 들어오는 곳이에요.', '버스가 서면 놓치지 말고 맞이해요.'],
  maple: ['단풍 구경 온 분들은 씀씀이도 넉넉하대요.', '금빛 손님이 자주 보일 거예요. 맛있게 내 드려요.'],
  fest: ['여기가 마지막 골목이에요. 일 년에 한 번 열리는 축제 한복판!', '목이 쉬도록 불러 볼게요. 어서 오세요—!'],
};
export const arriveLines = (g) => ARRIVE[C.alleyOf(g).id];

// Short remarks while the alley runs. The first that applies is a hint; otherwise small talk.
const SMALL_TALK = {
  moon: ['달이 밝으니 붕어빵이 더 노릇해 보여요', '오늘도 불 켰습니다'],
  dusk: ['노을 질 때가 제일 바빠요', '퇴근길엔 토스트 한 장이죠'],
  snow: ['눈 오는 날엔 호빵이죠', '손 시려도 장사는 신나요'],
  blossom: ['꽃잎이 솜사탕에 앉겠어요', '꽃구경도 식후경!'],
  rain: ['빗소리에 전 부치고 싶네요', '천막 밑으로 들어오세요'],
  sea: ['바닷바람에 쥐포 냄새가 솔솔', '파도 소리 들으며 한 마리!'],
  maple: ['단풍보다 더덕구이가 더 빨개요', '낙엽 쓸 틈이 없네요'],
  fest: ['축제엔 역시 먹거리죠', '폭죽보다 우리 골목이 더 환해요'],
};
const ANY_TALK = ['손님이 왕이죠', '맛있게 드세요!', '오늘 장사 잘 되네요', '또 오세요!', '가게를 누르면 내가 거들어요'];

// What the owner would say right now. \`flow\` is C.stallFlow(g); \`pick\` is a number in [0, 1).
export function chatter(g, flow, pick) {
  const goal = C.currentGoal(g);
  if (C.goalProgress(g, goal).done) return '목표 달성! 위쪽 쪽지를 눌러요';
  const next = g.stalls.findIndex((s, i) => !s.open && C.canOpen(g, i));
  if (next >= 0 && g.coins >= C.openCost(next)) return `${C.stallName(g, next)} 자리, 계약할 돈이 모였어요!`;
  let worst = -1, worstLoss = 0.2;
  for (const f of flow) {
    const s = g.stalls[f.stall];
    const loss = f.offered > 0 ? 1 - f.perSec / f.offered : 0;
    if (loss > worstLoss && (s.speed < C.RULES.speedMax || s.seats < C.RULES.seatsMax)) { worst = f.stall; worstLoss = loss; }
  }
  if (worst >= 0 && pick < 0.7) return `${C.stallName(g, worst)} 줄이 넘쳐요. 손놀림을 올려요!`;
  if (C.canMove(g) && pick < 0.25) return '슬슬 새 골목으로 떠나 볼까요?';
  const lines = [...SMALL_TALK[C.alleyOf(g).id], ...ANY_TALK];
  return lines[Math.floor(pick * lines.length) % lines.length];
}

// The epilogue: shown once, on coming back to the first alley after all eight.
export function epilogue(g) {
  const n = (x) => Math.floor(x).toLocaleString('ko-KR');
  return [
    { mood: 'smile', lines: ['여덟 골목을 돌아, 처음 그 달밤 골목으로 돌아왔어요.', '수레 한 대 놓고 붕어빵을 굽던 바로 그 자리예요.'] },
    { mood: 'smile', lines: ['그땐 지나가는 사람 하나가 그렇게 반가웠는데, 지금은 어딜 가나 "붕 사장네 골목"이라고들 불러요.'] },
    {
      mood: 'cheer', title: '그동안의 장부',
      bill: [
        ['돌아본 골목', `${C.ALLEYS.length}곳`],
        ['대접한 손님', `${n(g.stats.served)}명`],
        ['금빛 손님', `${n(g.stats.vip)}명`],
        ['맞이한 관광버스', `${n(g.stats.bus)}대`],
        ['거든 손길', `${n(g.stats.taps)}번`],
        ['지금까지 번 돈', C.fmt(g.stats.earnedTotal)],
        ['장사한 시간', C.fmtTime(g.stats.play)],
      ],
    },
    { mood: 'moved', lines: ['내 손맛만으로 된 일이 아니에요.', '날마다 가게를 살피고, 줄 선 손님을 같이 맞아 준 당신 덕분이에요. 고마워요, 정말로.'] },
    { mood: 'cheer', title: '끝, 그리고 내일', lines: ['꿈은 이뤘지만 장사는 계속돼요. 골목은 내일도 북적일 테니까요.', '기념으로 금빛 머릿수건을 둘렀어요. 자, 불 켭시다!'], last: '다시 달밤 골목으로' },
  ];
}

// ---------- the notebook of discoveries ----------
// name: what it is called once found · hint: shown while it is still a blank · note: shown once found.
export const FINDS = {
  'mark-moon': { name: '달토끼', hint: '달밤 골목 한가운데, 둥글고 환한 것', note: '달 가로등을 누르면 토끼가 올라와 떡방아를 찧어요.' },
  'mark-dusk': { name: '뻐꾸기 시계', hint: '노을 골목에서 지금 몇 시인지 궁금할 때', note: '시계를 누르면 뻐꾸기가 퇴근 시간을 알려 줘요.' },
  'mark-snow': { name: '나무 아래 선물', hint: '눈 오는 골목의 나무를 흔들어 보면', note: '전나무를 누르면 눈이 털리고 선물이 떨어져요.' },
  'mark-blossom': { name: '꽃보라', hint: '벚꽃 골목에서 제일 큰 나무', note: '벚나무를 누르면 꽃잎이 한꺼번에 흩날려요.' },
  'mark-rain': { name: '비 갠 무지개', hint: '비 오는 골목에서 제일 큰 우산', note: '큰 우산을 누르면 잠깐 무지개가 떠요.' },
  'mark-sea': { name: '포구의 고래', hint: '바닷가 골목에서 불빛이 나오는 곳', note: '등대를 누르면 포구에서 고래가 물을 뿜어요.' },
  'mark-maple': { name: '도토리 다람쥐', hint: '단풍 골목 나무 위에 누가 살아요', note: '단풍나무를 누르면 다람쥐가 도토리를 물고 내려와요.' },
  'mark-fest': { name: '불꽃놀이', hint: '축제 골목의 풍선 기둥', note: '풍선 기둥을 누르면 불꽃이 터져요.' },
  cat: { name: '골목 고양이', hint: '가끔 큰길가를 지나가는 꼬리', note: '지나가는 고양이를 쓰다듬어 줬어요.' },
  tickle: { name: '어지러운 사장님', hint: '사장님을 자꾸 귀찮게 하면', note: '사장님을 일곱 번 누르면 빙글빙글 돌아요.' },
  disco: { name: '야시장 디스코', hint: '입구 간판을 여러 번 두드리면', note: '입구 간판을 다섯 번 누르면 골목이 춤판이 돼요.' },
  purse: { name: '짤랑짤랑', hint: '맨 위 돈주머니를 자꾸 흔들면', note: '돈주머니를 열 번 누르면 동전이 쏟아져요.' },
  'rare-mascot': { name: '붕어빵 인형탈', hint: '아주 가끔 오는 특별한 손님', note: '옆 동네 붕어빵 가게 마스코트래요. 값은 25배로 치르고 갔어요.' },
  'rare-dokkaebi': { name: '도깨비', hint: '아주 가끔 오는 특별한 손님', note: '방망이를 든 도깨비. 금 나와라 뚝딱, 하고 25배를 냈어요.' },
  'rare-mukbang': { name: '먹방 유튜버', hint: '아주 가끔 오는 특별한 손님', note: '카메라를 들고 온 먹방 유튜버. 한 번에 25인분을 시켰어요.' },
  'rare-king': { name: '암행 나온 임금님', hint: '아주 가끔 오는 특별한 손님', note: '백성의 맛을 살피러 몰래 나온 임금님이에요.' },
  'rare-alien': { name: '외계인 관광객', hint: '아주 가끔 오는 특별한 손님', note: '지구 야시장이 은하계 맛집으로 소문났대요.' },
  'rare-santa': { name: '산타 할아버지', hint: '눈 오는 골목에만 들르는 손님', note: '선물 돌리다 출출해서 들렀대요.' },
  xmas: { name: '메리 크리스마스', hint: '12월 24일이나 25일에 문을 열면', note: '사장님이 산타 모자를 쓰고 맞아 줘요.' },
  newyear: { name: '새해 첫 장사', hint: '1월 1일에 문을 열면', note: '새해 첫날에도 불을 켰어요. 복 많이 받으세요!' },
  owl: { name: '올빼미 장사', hint: '모두 잠든 새벽에 문을 열면', note: '새벽 0시에서 4시 사이에 가게를 봤어요.' },
};
// What the owner calls out when a special visitor has been served.
export const RARE_SAY = {
  mascot: '붕어빵 인형탈이 다녀갔어요!', dokkaebi: '방금… 도깨비였죠?', mukbang: '먹방에 우리 골목 나온대요!',
  king: '쉿, 임금님이 다녀가셨어요', alien: '외계에서도 소문났나 봐요', santa: '산타 할아버지다!',
};
// Said when the owner is poked, in turn.
export const POKES = ['네?', '왜요?', '간지러워요!', '장사해야 하는데…', '아이 참!', '그만, 그만!'];

// Every line the canvas may draw, so the signboard font can be fetched for all of them up front.
export const CANVAS_TEXT = [
  ...Object.values(SMALL_TALK).flat(), ...ANY_TALK,
  ...Object.values(SHOPS).flat().map((s) => s.name), '장부에 적을 게 생겼어요 임대 ?',
  '목표 달성! 위쪽 쪽지를 눌러요 자리, 계약할 돈이 모였어요 줄이 넘쳐요. 손놀림을 올려요 슬슬 새 골목으로 떠나 볼까요?',
  '어서 오세요! 버스 왔어요! 얼른 맞이해요 개업 축하해요 가격 2배 고마워요 내가 거들게요 영차 도착!',
  '북적 야시장 임대 맛 소문 24시 단체 손님! 눌러요 축제',
  ...Object.values(RARE_SAY), ...POKES,
  '야옹 발견! 뻐꾹 펑 아이고 어지러워라 춤춰요 누가 보따리를 두고 갔어요 메리 크리스마스 새해 복 많이 받으세요 이 시간까지 안 주무셨어요 수첩에 오늘 도장 찍었어요 짤랑 고마워요',
].join(' ');
