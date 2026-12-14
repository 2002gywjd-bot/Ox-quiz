/* ══════════════════════════════════════════════════════════
   실시간 OX 퀴즈  ·  app.js
   진행자 브라우저가 방장(호스트)이 되고, 참여자는 PeerJS(WebRTC)로
   직접 연결됩니다. 서버·회원가입 없이 동작합니다.
   ══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ─────────── 도우미 ─────────── */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const now = () => Date.now();
  const perf = () => (window.performance && performance.now ? performance.now() : Date.now());

/* ══════════════════════════════════════════════════════════
   전신 사람 캐릭터 — 표정 8 · 머리 12 · 체형 6 · 스타일 8
   머리 → 목 → 상의 → 하의 → 신발(발)까지 나오는 2~2.5등신.
   성별을 고정하지 않는 중성적인 톤으로 그린다.
   같은 조합이면 언제나 같은 SVG가 나오므로, 진행자 화면·참여자 화면·
   순위표에서 똑같은 캐릭터가 그려진다.
   ══════════════════════════════════════════════════════════ */
const AV_PART = {
  expr: ['smile', 'grin', 'wink', 'focus', 'wow', 'tongue', 'pout', 'star'],
  eyes: ['circle', 'big', 'small', 'up', 'down', 'thin', 'sleepy', 'wide'],
  skin: ['peach', 'light', 'honey', 'tan', 'deep', 'rose'],
  hair: ['mohawk', 'dread', 'perm', 'twoblock', 'part', 'pomade', 'buzz', 'spiky', 'wolf', 'bob', 'bun', 'wave'],
  body: ['petite', 'slim', 'normal', 'sturdy', 'round', 'tall'],
  style: ['hoodie', 'shirtvest', 'overalls', 'varsity', 'jersey', 'cardigan', 'stripe', 'anorak',
    'sweatshirt', 'knitvest', 'shirtslacks', 'jumper', 'teeshorts', 'pleats', 'denimjkt', 'padded']
};

const AV_LABEL = {
  smile: '미소', grin: '활짝', wink: '윙크', focus: '진지',
  wow: '놀람', tongue: '장난', pout: '입 내민', star: '반짝',
  circle: '동그란 눈', big: '큰 눈', small: '작은 눈', up: '올라간 눈',
  down: '내려간 눈', thin: '가는 눈', sleepy: '감은 눈', wide: '크게 뜬 눈',
  peach: '복숭아빛', light: '크림빛', honey: '꿀빛', tan: '구릿빛',
  deep: '진한 갈색', rose: '분홍빛',
  mohawk: '모히칸', dread: '레게머리', perm: '파마', twoblock: '투블럭',
  part: '가르마', pomade: '포마드', buzz: '반삭', spiky: '스파이크',
  wolf: '울프컷', bob: '단발', bun: '묶음', wave: '웨이브',
  short: '숏컷', curly: '곱슬', pony: '포니테일',
  petite: '아담한 편', slim: '마른 편', normal: '보통',
  sturdy: '어깨 넓은 편', round: '넉넉한 편', tall: '키 큰 편',
  hoodie: '후드+조거', shirtvest: '셔츠+베스트', overalls: '멜빵데님', varsity: '야구점퍼',
  jersey: '트레이닝', cardigan: '가디건+치노', stripe: '스트라이프', anorak: '아노락',
  sweatshirt: '맨투맨', knitvest: '니트조끼', shirtslacks: '셔츠+슬랙스', jumper: '바람막이',
  teeshorts: '반팔+반바지', pleats: '플리츠 스커트', denimjkt: '데님 재킷', padded: '숏패딩'
};

const AV_DEFAULT = { expr: 'smile', eyes: 'circle', skin: 'peach', hair: 'twoblock', body: 'normal', style: 'hoodie' };

/* 체형 — 머리 반지름(r) · 머리 중심(headCy) · 어깨(shw) · 허리(wst) · 엉덩이(hipw)
   · 상의 밑단(hemY) · 팔 두께(armW) · 목 두께(neck) */
const AV_BODY = {
  petite: { r: 25.0, headCy: 46, shw: 11.5, wst: 9.0, hipw: 11.0, hemY: 106, armW: 6.8, neck: 5.0 },
  slim:   { r: 26.0, headCy: 42, shw: 11.5, wst: 9.0, hipw: 11.2, hemY: 110, armW: 6.4, neck: 4.9 },
  normal: { r: 28.5, headCy: 39, shw: 15.5, wst: 12.5, hipw: 14.5, hemY: 112, armW: 8.0, neck: 6.0 },
  sturdy: { r: 28.0, headCy: 39, shw: 20.5, wst: 16.5, hipw: 18.0, hemY: 113, armW: 9.2, neck: 7.2 },
  round:  { r: 29.5, headCy: 41, shw: 19.0, wst: 18.5, hipw: 19.5, hemY: 114, armW: 9.4, neck: 6.4 },
  tall:   { r: 26.5, headCy: 36, shw: 14.5, wst: 11.5, hipw: 13.0, hemY: 118, armW: 7.4, neck: 5.2 }
};

/* 머리카락 색 — 자연스러운 블랙·다크브라운·애쉬 계열 */
const AV_HAIR_COLOR = {
  mohawk: '#2e2a34',
  dread: '#3b2f28',
  perm: '#5a4433',
  twoblock: '#322d3a',
  part: '#3f3229',
  pomade: '#2b2731',
  buzz: '#3a3540',
  spiky: '#3a3340',
  wolf: '#2f2b33',
  bob: '#4a3b2f',
  bun: '#3d3140',
  wave: '#5a4636'
};

/* 예전에 저장된 머리 키도 새 스타일로 이어 준다 (오류 없이 매핑) */
const AV_HAIR_ALIAS = {
  short: 'twoblock', crop: 'twoblock', dandy: 'twoblock', twoblockcut: 'twoblock', two: 'twoblock',
  curly: 'perm', afro: 'perm', volume: 'perm', pama: 'perm',
  pony: 'bun', ponytail: 'bun', lowbun: 'bun', braid: 'bun', updo: 'bun',
  slick: 'pomade', slickback: 'pomade', allback: 'pomade', back: 'pomade',
  fade: 'buzz', crew: 'buzz', crewcut: 'buzz', buzzcut: 'buzz', shaved: 'buzz',
  mohican: 'mohawk', mohegan: 'mohawk',
  dreads: 'dread', dreadlock: 'dread', dreadlocks: 'dread', reggae: 'dread', wig: 'dread',
  side: 'part', sidepart: 'part', '6:4': 'part', combover: 'part',
  spike: 'spiky', spikes: 'spiky',
  long: 'wave', layered: 'wolf', layer: 'wolf'
};

/* 스타일 — 상의 + 하의 + 신발 세트 코디 */
const AV_STYLE = {
  hoodie: {
    main: '#6ec9f2', dark: '#2f9fd0', light: '#e3f6fe', accent: '#ffffff',
    sleeve: '#6ec9f2', bottom: 'jogger', pants: '#425f8f', pantsDark: '#2f466b',
    shoe: '#ffffff', sole: '#c7d2e0', sock: '#ffffff'
  },
  shirtvest: {
    main: '#7d8fb3', dark: '#3f4d6b', light: '#fbfcff', accent: '#ffd45c',
    sleeve: '#fbfcff', bottom: 'slacks', pants: '#454f66', pantsDark: '#333b4f',
    shoe: '#3c3c46', sole: '#9aa0ad', sock: '#3c3c46'
  },
  overalls: {
    main: '#eef6ff', dark: '#3a63a8', light: '#eef6ff', accent: '#ffd45c',
    sleeve: '#eef6ff', bottom: 'denim', pants: '#5b8fd6', pantsDark: '#3a63a8',
    shoe: '#f6e7c8', sole: '#d3bb92', sock: '#ffffff'
  },
  varsity: {
    main: '#f7f7fb', dark: '#cfd6e6', light: '#ffffff', accent: '#e0556f',
    sleeve: '#e0556f', bottom: 'straight', pants: '#3d4a63', pantsDark: '#2c374b',
    shoe: '#2f3a4d', sole: '#9aa4b8', sock: '#2f3a4d'
  },
  jersey: {
    main: '#4ecb8d', dark: '#2a9d68', light: '#e9fbf2', accent: '#ffffff',
    sleeve: '#2a9d68', bottom: 'track', pants: '#2f3f57', pantsDark: '#22304a',
    shoe: '#20c7b0', sole: '#0f9488', sock: '#ffffff'
  },
  cardigan: {
    main: '#c9b6f5', dark: '#7c5fd3', light: '#fbf8ff', accent: '#ffd98a',
    sleeve: '#c9b6f5', bottom: 'chino', pants: '#d9c6a6', pantsDark: '#bda87f',
    shoe: '#6b5540', sole: '#3f3323', sock: '#6b5540'
  },
  stripe: {
    main: '#ffd166', dark: '#e0a93b', light: '#fff8e6', accent: '#ef6f6c',
    sleeve: '#ffd166', bottom: 'shorts', pants: '#4f6d9a', pantsDark: '#3c5480',
    shoe: '#ffffff', sole: '#c3cbdb', sock: '#ffffff'
  },
  anorak: {
    main: '#a3b8ff', dark: '#5468d4', light: '#eef1ff', accent: '#ffffff',
    sleeve: '#a3b8ff', bottom: 'track', pants: '#8b93c9', pantsDark: '#6f77b0',
    shoe: '#3f4bb0', sole: '#c7cdea', sock: '#ffffff'
  },
  sweatshirt: {
    main: '#a7c7e7', dark: '#5f8fbf', light: '#eef6ff', accent: '#ffffff',
    sleeve: '#a7c7e7', bottom: 'jogger', pants: '#5b6b8c', pantsDark: '#43506b',
    shoe: '#ffffff', sole: '#c7d2e0', sock: '#ffffff'
  },
  knitvest: {
    main: '#a8bf87', dark: '#6d8a52', light: '#fdf7ea', accent: '#f2b544',
    sleeve: '#fdf7ea', bottom: 'slacks', pants: '#4a5468', pantsDark: '#333c4d',
    shoe: '#4a3b2c', sole: '#8d7358', sock: '#ffffff'
  },
  shirtslacks: {
    main: '#c8dcef', dark: '#7f97b8', light: '#ffffff', accent: '#3b5b8c',
    sleeve: '#c8dcef', bottom: 'slacks', pants: '#38445c', pantsDark: '#283248',
    shoe: '#2f2a33', sole: '#8a8794', sock: '#2f2a33'
  },
  jumper: {
    main: '#7fd1c4', dark: '#2f9b8d', light: '#eafaf7', accent: '#ffffff',
    sleeve: '#7fd1c4', bottom: 'track', pants: '#3f4a63', pantsDark: '#2c3548',
    shoe: '#2f3f57', sole: '#9aa4b8', sock: '#ffffff'
  },
  teeshorts: {
    main: '#ffd9a0', dark: '#e0a851', light: '#fff6e4', accent: '#ef8f6c',
    sleeve: '#ffd9a0', bottom: 'shorts', pants: '#5a7fb5', pantsDark: '#41618f',
    shoe: '#ffffff', sole: '#c4cddb', sock: '#ffffff'
  },
  pleats: {
    main: '#c9c3ea', dark: '#8a80c0', light: '#f6f4ff', accent: '#f2b8c6',
    sleeve: '#c9c3ea', bottom: 'pleats', pants: '#5a5f8a', pantsDark: '#454a70',
    shoe: '#3b3446', sole: '#8f8a9c', sock: '#3b3446', tights: '#e8dfe9'
  },
  denimjkt: {
    main: '#8fb3d9', dark: '#4a6f9c', light: '#dbe9f7', accent: '#f0c04a',
    sleeve: '#8fb3d9', bottom: 'straight', pants: '#3f4557', pantsDark: '#2e3342',
    shoe: '#f2efe8', sole: '#cfc8ba', sock: '#ffffff'
  },
  padded: {
    main: '#a9c0d8', dark: '#5c7896', light: '#eef4fa', accent: '#ffffff',
    sleeve: '#a9c0d8', bottom: 'wide', pants: '#4a4f63', pantsDark: '#363a4a',
    shoe: '#2f3a4d', sole: '#9aa4b8', sock: '#2f3a4d'
  }
};

/* 피부톤 — base(얼굴·팔다리) mid(귀·목) deep(그늘) */
const AV_SKIN_TONES = {
  peach: { base: '#ffd9c0', mid: '#f0b995', deep: '#e0a07f' },
  light: { base: '#ffe8d9', mid: '#f7cdb4', deep: '#e7b39a' },
  honey: { base: '#f2c79c', mid: '#e0ac7c', deep: '#c9905f' },
  tan:   { base: '#dda478', mid: '#c98a5e', deep: '#b0754c' },
  deep:  { base: '#9c6a4d', mid: '#84563d', deep: '#6d452f' },
  rose:  { base: '#ffdfd6', mid: '#f5c2b6', deep: '#e3a89a' }
};

const AV_INK = '#3b2c3a';
const AV_GROUND = 149;          /* 발바닥이 닿는 선 */
const AV_VIEWBOX = '0 -9.5 100 167.5';   /* 솟은 머리(모히칸·스파이크)까지 잘리지 않게 위를 넓힌다 */

let AV_UID = 0;

function avn(v) { return Math.round(v * 10) / 10; }

function avPick(list, v, fallback) {
  return list.indexOf(v) >= 0 ? v : fallback;
}

function avHairPick(v) {
  if (AV_PART.hair.indexOf(v) >= 0) return v;
  const k = String(v == null ? '' : v).toLowerCase().replace(/[\s_-]/g, '');
  const al = AV_HAIR_ALIAS[k];
  return al && AV_PART.hair.indexOf(al) >= 0 ? al : AV_DEFAULT.hair;
}

/* 색을 어둡게(k<1) 만든다 — 머리 결·옷 주름에 쓴다 */
function avShade(hex, k) {
  const n = parseInt(String(hex).slice(1), 16);
  const f = function (v) { return Math.max(0, Math.min(255, Math.round(v * k))); };
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

/* 어떤 값이 와도 {expr,hair,body,style} 로 안전하게 바꾼다.
   예전 버전의 이모지 문자열은 {emoji:'🐰'} 로 남겨 그대로 그린다. */
function normalizeAvatar(v) {
  if (v && typeof v === 'object') {
    return {
      expr: avPick(AV_PART.expr, v.expr, AV_DEFAULT.expr),
      eyes: avPick(AV_PART.eyes, v.eyes === 'round' ? 'circle' : v.eyes, AV_DEFAULT.eyes),
      skin: avPick(AV_PART.skin, v.skin, AV_DEFAULT.skin),
      hair: avHairPick(v.hair),
      body: avPick(AV_PART.body, v.body, AV_DEFAULT.body),
      style: avPick(AV_PART.style, v.style, AV_DEFAULT.style)
    };
  }
  if (typeof v === 'string') {
    const s = v.trim();
    if (s && s.length <= 8) return { emoji: s };
  }
  return {
    expr: AV_DEFAULT.expr, eyes: AV_DEFAULT.eyes, skin: AV_DEFAULT.skin,
    hair: AV_DEFAULT.hair, body: AV_DEFAULT.body, style: AV_DEFAULT.style
  };
}

function avatarKey(v) {
  const a = normalizeAvatar(v);
  if (a.emoji) return 'e:' + a.emoji;
  return a.expr + '|' + a.eyes + '|' + a.skin + '|' + a.hair + '|' + a.body + '|' + a.style;
}

function randomAvatar() {
  const pick = function (list) { return list[Math.floor(Math.random() * list.length)]; };
  return {
    expr: pick(AV_PART.expr),
    eyes: pick(AV_PART.eyes),
    skin: pick(AV_PART.skin),
    hair: pick(AV_PART.hair),
    body: pick(AV_PART.body),
    style: pick(AV_PART.style)
  };
}

function avEsc(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

/* 화면에 넣을 실제 마크업 (이모지 예전 아바타도 안전) */
function avatarMarkup(v, opt) {
  const a = normalizeAvatar(v);
  if (a.emoji) return '<span class="av-emoji">' + avEsc(a.emoji) + '</span>';
  return avSVG(a, opt);
}

/* ─────────── 몸 좌표 ───────────
   발바닥(AV_GROUND)을 고정하고, 체형마다 머리 크기와 비율만 바꾼다. */
function avM(bodyKey) {
  const b = AV_BODY[bodyKey] || AV_BODY.normal;
  const r = b.r;
  const cy = b.headCy;
  const chin = cy + r * 1.02;
  const shoulderY = chin + 6.5;
  const hemY = b.hemY;
  const hipY = hemY - 1;
  const kneeY = hipY + (AV_GROUND - hipY) * 0.5;
  const ankleY = AV_GROUND - 5.5;
  const midY = shoulderY + (hemY - shoulderY) * 0.55;
  return {
    b: b, r: r, cy: cy, chin: chin,
    shoulderY: shoulderY, hemY: hemY, hipY: hipY, kneeY: kneeY,
    ankleY: ankleY, soleY: AV_GROUND, midY: midY,
    shw: b.shw, wst: b.wst, hipw: b.hipw, nw: b.neck, armW: b.armW,
    legW: b.hipw * 0.42, legX: b.hipw * 0.45 + 0.4,
    armY: shoulderY + (hemY - shoulderY) * 0.80,
    armX: b.shw + 2.4
  };
}

/* ─────────── 목 (옷보다 먼저 그려서 옷이 목 아래를 덮는다) ─────────── */
function avNeck(m, sk) {
  const topY = m.cy + m.r * 0.40;
  const w = m.nw;
  const h = m.shoulderY + 6 - topY;
  let s = '<rect x="' + avn(50 - w) + '" y="' + avn(topY) + '" width="' + avn(w * 2) +
    '" height="' + avn(h) + '" rx="' + avn(w * 0.72) + '" fill="' + sk.mid + '"/>';
  /* 턱 밑 옅은 그늘 */
  s += '<ellipse cx="50" cy="' + avn(topY + 1.2) + '" rx="' + avn(w * 0.94) + '" ry="' + avn(1.6) +
    '" fill="' + sk.deep + '" opacity=".55"/>';
  return s;
}

function avEars(m, sk) {
  const rr = avn(m.r * 0.155);
  return '<circle cx="' + avn(50 - m.r * 0.99) + '" cy="' + avn(m.cy + m.r * 0.14) + '" r="' + rr + '" fill="' + sk.mid + '"/>' +
    '<circle cx="' + avn(50 + m.r * 0.99) + '" cy="' + avn(m.cy + m.r * 0.14) + '" r="' + rr + '" fill="' + sk.mid + '"/>';
}

/* ─────────── 상의 몸통 ─────────── */
function avTorsoPath(m) {
  const shw = m.shw, wst = m.wst, hipw = m.hipw, sy = m.shoulderY, my = m.midY, hem = m.hemY;
  const L = 50 - shw, R = 50 + shw;
  const wL = 50 - wst, wR = 50 + wst;
  const hL = 50 - hipw, hR = 50 + hipw;
  return 'M' + avn(L) + ' ' + avn(sy + 2.5) +
    ' C' + avn(L - 1.8) + ' ' + avn(sy + (my - sy) * 0.5) + ' ' + avn(wL - 0.6) + ' ' + avn(my - 7) + ' ' + avn(wL) + ' ' + avn(my) +
    ' C' + avn(wL + 0.4) + ' ' + avn(my + 7) + ' ' + avn(hL + 1.4) + ' ' + avn(hem - 7) + ' ' + avn(hL) + ' ' + avn(hem) +
    ' L' + avn(hR) + ' ' + avn(hem) +
    ' C' + avn(hR - 1.4) + ' ' + avn(hem - 7) + ' ' + avn(wR - 0.4) + ' ' + avn(my + 7) + ' ' + avn(wR) + ' ' + avn(my) +
    ' C' + avn(wR + 0.6) + ' ' + avn(my - 7) + ' ' + avn(R + 1.8) + ' ' + avn(sy + (my - sy) * 0.5) + ' ' + avn(R) + ' ' + avn(sy + 2.5) +
    ' Q50 ' + avn(sy - 3) + ' ' + avn(L) + ' ' + avn(sy + 2.5) + ' Z';
}

/* ─────────── 다리 · 바지 ─────────── */
function avLegShape(cx, w, topY, botY, taper) {
  const tw = w * (taper || 0.95);
  const span = botY - topY;
  return 'M' + avn(cx - w) + ' ' + avn(topY) +
    ' L' + avn(cx + w) + ' ' + avn(topY) +
    ' C' + avn(cx + w) + ' ' + avn(topY + span * 0.5) + ' ' + avn(cx + tw) + ' ' + avn(botY - 4) + ' ' + avn(cx + tw) + ' ' + avn(botY) +
    ' L' + avn(cx - tw) + ' ' + avn(botY) +
    ' C' + avn(cx - tw) + ' ' + avn(botY - 4) + ' ' + avn(cx - w) + ' ' + avn(topY + span * 0.5) + ' ' + avn(cx - w) + ' ' + avn(topY) + ' Z';
}

/* ─────────── 신발 ─────────── */
function avShoe(cx, legW, ankleY, soleY, pal) {
  const w = legW * 1.24;
  const shoe2 = avShade(pal.shoe, 0.86);
  const body = 'M' + avn(cx - w) + ' ' + avn(ankleY) +
    ' L' + avn(cx + w) + ' ' + avn(ankleY) +
    ' Q' + avn(cx + w + 1.7) + ' ' + avn(ankleY + 1.4) + ' ' + avn(cx + w + 1.5) + ' ' + avn(soleY - 2.6) +
    ' Q' + avn(cx + w + 1.3) + ' ' + avn(soleY) + ' ' + avn(cx + w - 2.2) + ' ' + avn(soleY) +
    ' L' + avn(cx - w + 2.2) + ' ' + avn(soleY) +
    ' Q' + avn(cx - w - 1.3) + ' ' + avn(soleY) + ' ' + avn(cx - w - 1.5) + ' ' + avn(soleY - 2.6) +
    ' Q' + avn(cx - w - 1.7) + ' ' + avn(ankleY + 1.4) + ' ' + avn(cx - w) + ' ' + avn(ankleY) + ' Z';
  const sole = 'M' + avn(cx - w - 1.3) + ' ' + avn(soleY - 2.6) +
    ' L' + avn(cx + w + 1.3) + ' ' + avn(soleY - 2.6) +
    ' L' + avn(cx + w + 1.3) + ' ' + avn(soleY - 1.2) +
    ' Q' + avn(cx + w + 1.3) + ' ' + avn(soleY) + ' ' + avn(cx + w - 2.2) + ' ' + avn(soleY) +
    ' L' + avn(cx - w + 2.2) + ' ' + avn(soleY) +
    ' Q' + avn(cx - w - 1.3) + ' ' + avn(soleY) + ' ' + avn(cx - w - 1.3) + ' ' + avn(soleY - 1.2) + ' Z';
  let s = '<path d="' + body + '" fill="' + pal.shoe + '"/>';
  s += '<path d="' + sole + '" fill="' + pal.sole + '"/>';
  s += '<path d="M' + avn(cx - w + 0.6) + ' ' + avn(ankleY + 4.4) +
    ' Q' + avn(cx) + ' ' + avn(ankleY + 6.2) + ' ' + avn(cx + w - 0.6) + ' ' + avn(ankleY + 4.4) +
    '" stroke="' + shoe2 + '" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".85"/>';
  return s;
}

function avBottoms(m, pal, sk) {
  const kind = pal.bottom || 'straight';
  const topY = m.hemY - 7;
  let s = '';

  /* 플리츠 스커트 — 타이츠 다리를 깐 뒤 치마를 덮는다 */
  if (kind === 'pleats') {
    [1, -1].forEach(function (sd) {
      s += '<path d="' + avLegShape(50 + sd * m.legX, m.legW * 0.78, m.hemY - 6, m.ankleY + 1, 0.9) +
        '" fill="' + (pal.tights || sk.base) + '"/>';
    });
    const sTop = m.hemY - 9;
    const sBot = m.kneeY + 3;
    const wT = m.hipw + 0.8, wB = m.hipw + 7.4;
    s += '<path d="M' + avn(50 - wT) + ' ' + avn(sTop) + ' L' + avn(50 + wT) + ' ' + avn(sTop) +
      ' L' + avn(50 + wB) + ' ' + avn(sBot) + ' Q50 ' + avn(sBot + 2.8) + ' ' + avn(50 - wB) + ' ' + avn(sBot) + ' Z" fill="' + pal.pants + '"/>';
    /* 주름 — 밝고 어두운 면을 번갈아 */
    for (let pi = 0; pi < 6; pi++) {
      const k0 = -0.84 + pi * 0.34, k1 = k0 + 0.17;
      s += '<path d="M' + avn(50 + k0 * wT) + ' ' + avn(sTop + 1) + ' L' + avn(50 + (k0 + 0.05) * wB) + ' ' + avn(sBot - 0.6) +
        ' L' + avn(50 + (k1 + 0.05) * wB) + ' ' + avn(sBot - 0.6) + ' L' + avn(50 + k1 * wT) + ' ' + avn(sTop + 1) + ' Z" fill="' +
        (pi % 2 ? pal.pantsDark : pal.light) + '" opacity="' + (pi % 2 ? '.35' : '.45') + '"/>';
    }
    s += '<rect x="' + avn(50 - wT - 0.4) + '" y="' + avn(sTop) + '" width="' + avn(wT * 2 + 0.8) +
      '" height="4.4" rx="1.6" fill="' + pal.pantsDark + '"/>';
    s += '<rect x="' + avn(50 - wB * 0.92) + '" y="' + avn(sBot - 1.4) + '" width="' + avn(wB * 1.84) +
      '" height="2.2" fill="' + pal.accent + '" opacity=".55"/>';
    [1, -1].forEach(function (sd) {
      s += avShoe(50 + sd * m.legX, m.legW * 0.82, m.ankleY, m.soleY, pal);
    });
    return s;
  }

  /* 반바지 — 맨다리를 먼저 깐다 */
  if (kind === 'shorts') {
    [1, -1].forEach(function (sd) {
      s += '<path d="' + avLegShape(50 + sd * m.legX, m.legW * 0.80, m.hemY - 6, m.ankleY + 1, 0.88) +
        '" fill="' + sk.base + '"/>';
    });
  }

  const endY = kind === 'shorts' ? m.kneeY + 5 : m.ankleY;
  const taper = kind === 'jogger' ? 0.86 : kind === 'track' ? 0.92 : kind === 'wide' ? 1.05 : 0.95;
  [1, -1].forEach(function (sd) {
    s += '<path d="' + avLegShape(50 + sd * m.legX, m.legW, topY, endY, taper) + '" fill="' + pal.pants + '"/>';
  });

  /* 바지 디테일 */
  [1, -1].forEach(function (sd) {
    const x = 50 + sd * m.legX;
    const outer = x + sd * m.legW;
    if (kind === 'jogger') {
      s += '<rect x="' + avn(x - m.legW * 0.87) + '" y="' + avn(endY - 4.2) + '" width="' + avn(m.legW * 1.74) +
        '" height="4.2" rx="1.4" fill="' + pal.pantsDark + '"/>';
    } else if (kind === 'track') {
      s += '<path d="M' + avn(outer - sd * 0.8) + ' ' + avn(topY + 3) + ' L' + avn(x + sd * m.legW * 0.95) + ' ' + avn(endY - 2) +
        '" stroke="' + pal.accent + '" stroke-width="1.8" opacity=".9"/>';
    } else if (kind === 'denim') {
      s += '<path d="M' + avn(x) + ' ' + avn(topY + 2) + ' L' + avn(x) + ' ' + avn(endY - 4.5) +
        '" stroke="' + pal.light + '" stroke-width="1.1" opacity=".5" stroke-dasharray="2 2"/>';
      s += '<rect x="' + avn(x - m.legW * 0.98) + '" y="' + avn(endY - 4.6) + '" width="' + avn(m.legW * 1.96) +
        '" height="4.6" rx="1.2" fill="' + pal.light + '" opacity=".6"/>';
    } else if (kind === 'slacks') {
      s += '<path d="M' + avn(x) + ' ' + avn(topY + 4) + ' L' + avn(x) + ' ' + avn(endY - 3) +
        '" stroke="' + pal.pantsDark + '" stroke-width="1" opacity=".45"/>';
    } else if (kind === 'chino') {
      s += '<rect x="' + avn(x - m.legW * 0.92) + '" y="' + avn(endY - 3.6) + '" width="' + avn(m.legW * 1.84) +
        '" height="3.6" rx="1.2" fill="' + pal.pantsDark + '" opacity=".5"/>';
    } else if (kind === 'shorts') {
      s += '<rect x="' + avn(x - m.legW * 1.02) + '" y="' + avn(endY - 3.8) + '" width="' + avn(m.legW * 2.04) +
        '" height="3.8" rx="1.2" fill="' + pal.pantsDark + '" opacity=".5"/>';
    } else if (kind === 'wide') {
      s += '<path d="M' + avn(x) + ' ' + avn(topY + 3) + ' L' + avn(x) + ' ' + avn(endY - 3) +
        '" stroke="' + pal.pantsDark + '" stroke-width="1" opacity=".4"/>';
      s += '<rect x="' + avn(x - m.legW * 1.04) + '" y="' + avn(endY - 3.4) + '" width="' + avn(m.legW * 2.08) +
        '" height="3.4" rx="1.2" fill="' + pal.pantsDark + '" opacity=".45"/>';
    }
  });

  /* 반바지 양말 */
  if (kind === 'shorts') {
    [1, -1].forEach(function (sd) {
      const x = 50 + sd * m.legX;
      s += '<rect x="' + avn(x - m.legW * 0.84) + '" y="' + avn(m.ankleY - 7) + '" width="' + avn(m.legW * 1.68) +
        '" height="7.4" rx="2.6" fill="' + pal.sock + '"/>';
      s += '<rect x="' + avn(x - m.legW * 0.84) + '" y="' + avn(m.ankleY - 7) + '" width="' + avn(m.legW * 1.68) +
        '" height="2" rx="1" fill="' + pal.accent + '" opacity=".85"/>';
    });
  }

  /* 신발 */
  [1, -1].forEach(function (sd) {
    s += avShoe(50 + sd * m.legX, m.legW, m.ankleY, m.soleY, pal);
  });
  return s;
}

/* ─────────── 소매(팔) · 손 ─────────── */
function avArms(m, pal) {
  let s = '';
  const line = avShade(pal.sleeve, 0.72);
  [1, -1].forEach(function (sd) {
    const sx = 50 + sd * (m.shw - 1.0);
    const hx = 50 + sd * m.armX;
    const mx = 50 + sd * (m.shw + 1.2);
    const d = 'M' + avn(sx) + ' ' + avn(m.shoulderY + 3.5) +
      ' Q' + avn(mx) + ' ' + avn(m.shoulderY + (m.armY - m.shoulderY) * 0.55) + ' ' + avn(hx) + ' ' + avn(m.armY);
    s += '<path d="' + d + '" fill="none" stroke="' + line + '" stroke-width="' + avn(m.armW + 1.6) + '" stroke-linecap="round" opacity=".55"/>';
    s += '<path d="' + d + '" fill="none" stroke="' + pal.sleeve + '" stroke-width="' + avn(m.armW) + '" stroke-linecap="round"/>';
  });
  return s;
}

function avHands(m, sk) {
  const rr = avn(m.armW * 0.46);
  return '<circle cx="' + avn(50 - m.armX) + '" cy="' + avn(m.armY) + '" r="' + rr + '" fill="' + sk.base + '"/>' +
    '<circle cx="' + avn(50 + m.armX) + '" cy="' + avn(m.armY) + '" r="' + rr + '" fill="' + sk.base + '"/>';
}

/* ─────────── 옷 뒤에 깔리는 것 (후드) ─────────── */
function avStyleBehind(style, m, pal) {
  if (style !== 'hoodie' && style !== 'anorak' && style !== 'padded') return '';
  const big = style === 'hoodie' ? 1 : style === 'padded' ? 1.12 : 0.82;
  const L = 50 - m.shw - 2 * big;
  const R = 50 + m.shw + 2 * big;
  const top = m.shoulderY - 9 * big;
  const sy = m.shoulderY;
  return '<path d="M' + avn(L) + ' ' + avn(sy + 2) +
    ' C' + avn(L - 1.4) + ' ' + avn(sy - 5 * big) + ' ' + avn(50 - m.shw * 0.45) + ' ' + avn(top) + ' 50 ' + avn(top) +
    ' C' + avn(50 + m.shw * 0.45) + ' ' + avn(top) + ' ' + avn(R + 1.4) + ' ' + avn(sy - 5 * big) + ' ' + avn(R) + ' ' + avn(sy + 2) +
    ' Z" fill="' + pal.dark + '"/>';
}

/* ─────────── 스타일별 상의 디테일 ─────────── */
function avStyleFront(style, m, pal, torsoD, uid) {
  const cx = 50, sy = m.shoulderY, my = m.midY, hem = m.hemY, hipw = m.hipw, shw = m.shw, nw = m.nw;
  let s = '';

  if (style === 'hoodie') {
    s += '<rect x="' + avn(cx - 11.5) + '" y="' + avn(hem - 20) + '" width="23" height="11" rx="4.5" fill="' + pal.dark + '" opacity=".45"/>';
    s += '<rect x="' + avn(cx - hipw + 1.4) + '" y="' + avn(hem - 4.8) + '" width="' + avn(hipw * 2 - 2.8) +
      '" height="4.8" rx="1.8" fill="' + pal.dark + '" opacity=".55"/>';
    s += '<path d="M' + avn(cx - 3.6) + ' ' + avn(sy + 4) + ' L' + avn(cx - 4.2) + ' ' + avn(sy + 16) +
      '" stroke="' + pal.light + '" stroke-width="1.9" stroke-linecap="round"/>';
    s += '<path d="M' + avn(cx + 3.6) + ' ' + avn(sy + 4) + ' L' + avn(cx + 4.2) + ' ' + avn(sy + 15) +
      '" stroke="' + pal.light + '" stroke-width="1.9" stroke-linecap="round"/>';
    s += '<circle cx="' + avn(cx - 4.3) + '" cy="' + avn(sy + 17) + '" r="1.6" fill="' + pal.light + '"/>';
    s += '<circle cx="' + avn(cx + 4.3) + '" cy="' + avn(sy + 16) + '" r="1.6" fill="' + pal.light + '"/>';

  } else if (style === 'shirtvest') {
    const vy = sy + 16;
    s += '<path d="M' + avn(cx - nw - 4.5) + ' ' + avn(sy - 2) + ' L' + avn(cx) + ' ' + avn(vy) +
      ' L' + avn(cx + nw + 4.5) + ' ' + avn(sy - 2) + ' Z" fill="' + pal.light + '"/>';
    s += '<path d="M' + avn(cx - nw - 4.5) + ' ' + avn(sy - 2) + ' L' + avn(cx) + ' ' + avn(vy + 2) +
      ' L' + avn(cx + nw + 4.5) + ' ' + avn(sy - 2) + '" fill="none" stroke="' + pal.dark +
      '" stroke-width="2.4" stroke-linejoin="round" opacity=".9"/>';
    s += '<circle cx="' + avn(cx) + '" cy="' + avn(vy + 8) + '" r="1.7" fill="' + pal.accent + '"/>';
    s += '<circle cx="' + avn(cx) + '" cy="' + avn(vy + 16) + '" r="1.7" fill="' + pal.accent + '"/>';
    s += '<path d="M' + avn(cx - hipw + 1) + ' ' + avn(hem - 3.4) + ' Q' + avn(cx) + ' ' + avn(hem + 0.4) + ' ' + avn(cx + hipw - 1) + ' ' + avn(hem - 3.4) +
      '" stroke="' + pal.dark + '" stroke-width="1.8" fill="none" opacity=".35"/>';

  } else if (style === 'overalls') {
    const bibTop = sy + 7, bibW = 10.5;
    s += '<path d="M' + avn(cx - bibW) + ' ' + avn(bibTop) + ' L' + avn(cx + bibW) + ' ' + avn(bibTop) +
      ' L' + avn(cx + bibW - 0.6) + ' ' + avn(hem) + ' L' + avn(cx - bibW + 0.6) + ' ' + avn(hem) + ' Z" fill="' + pal.pants + '"/>';
    s += '<path d="M' + avn(cx - bibW + 0.8) + ' ' + avn(bibTop + 1) + ' L' + avn(cx - nw - 1.4) + ' ' + avn(sy - 1.5) +
      '" stroke="' + pal.pants + '" stroke-width="3.4" stroke-linecap="round"/>';
    s += '<path d="M' + avn(cx + bibW - 0.8) + ' ' + avn(bibTop + 1) + ' L' + avn(cx + nw + 1.4) + ' ' + avn(sy - 1.5) +
      '" stroke="' + pal.pants + '" stroke-width="3.4" stroke-linecap="round"/>';
    s += '<circle cx="' + avn(cx - bibW + 2.2) + '" cy="' + avn(bibTop + 3.2) + '" r="1.7" fill="' + pal.accent + '"/>';
    s += '<circle cx="' + avn(cx + bibW - 2.2) + '" cy="' + avn(bibTop + 3.2) + '" r="1.7" fill="' + pal.accent + '"/>';
    s += '<rect x="' + avn(cx - 6.4) + '" y="' + avn(bibTop + 6) + '" width="12.8" height="7.5" rx="2" fill="none" stroke="' + pal.light +
      '" stroke-width="1.3" opacity=".75"/>';
    s += '<path d="M' + avn(cx - bibW + 1.4) + ' ' + avn(bibTop + 1.4) + ' L' + avn(cx + bibW - 1.4) + ' ' + avn(bibTop + 1.4) +
      '" stroke="' + pal.light + '" stroke-width="1" stroke-dasharray="2 2" opacity=".8"/>';

  } else if (style === 'varsity') {
    s += '<rect x="' + avn(cx - hipw + 1.5) + '" y="' + avn(hem - 5) + '" width="' + avn(hipw * 2 - 3) +
      '" height="5" rx="1.6" fill="' + pal.dark + '"/>';
    s += '<rect x="' + avn(cx - hipw + 1.5) + '" y="' + avn(hem - 3.2) + '" width="' + avn(hipw * 2 - 3) +
      '" height="1.6" fill="' + pal.accent + '" opacity=".95"/>';
    s += '<path d="M' + avn(cx) + ' ' + avn(sy + 2) + ' L' + avn(cx) + ' ' + avn(hem - 5) +
      '" stroke="' + pal.dark + '" stroke-width="1.2" opacity=".55"/>';
    for (let i = 0; i < 3; i++) {
      s += '<circle cx="' + avn(cx) + '" cy="' + avn(sy + 10 + i * 8) + '" r="1.3" fill="' + pal.accent + '"/>';
    }
    s += '<circle cx="' + avn(cx - shw * 0.46) + '" cy="' + avn(sy + 11) + '" r="3.4" fill="' + pal.accent + '" opacity=".85"/>';
    s += '<path d="M' + avn(cx - shw * 0.46 - 2) + ' ' + avn(sy + 11) + ' L' + avn(cx - shw * 0.46 + 2) + ' ' + avn(sy + 11) +
      '" stroke="#ffffff" stroke-width="1.2" opacity=".9"/>';

  } else if (style === 'jersey') {
    s += '<defs><clipPath id="' + uid + 'c"><path d="' + torsoD + '"/></clipPath></defs>';
    s += '<g clip-path="url(#' + uid + 'c)">';
    s += '<path d="M' + avn(cx - shw - 2) + ' ' + avn(sy + 26) + ' L' + avn(cx + shw + 2) + ' ' + avn(sy + 14) +
      ' L' + avn(cx + shw + 2) + ' ' + avn(sy + 20) + ' L' + avn(cx - shw - 2) + ' ' + avn(sy + 32) + ' Z" fill="' + pal.light + '" opacity=".55"/>';
    s += '<path d="M' + avn(cx - shw - 2) + ' ' + avn(sy + 36) + ' L' + avn(cx + shw + 2) + ' ' + avn(sy + 24) +
      ' L' + avn(cx + shw + 2) + ' ' + avn(sy + 28) + ' L' + avn(cx - shw - 2) + ' ' + avn(sy + 40) + ' Z" fill="' + pal.accent + '" opacity=".85"/>';
    s += '</g>';
    s += '<rect x="' + avn(cx - hipw + 1.6) + '" y="' + avn(hem - 4.4) + '" width="' + avn(hipw * 2 - 3.2) +
      '" height="4.4" rx="1.4" fill="' + pal.dark + '" opacity=".8"/>';
    s += '<path d="M' + avn(cx - 3.4) + ' ' + avn(sy + 5) + ' L' + avn(cx - 3.4) + ' ' + avn(sy + 9) +
      '" stroke="' + pal.accent + '" stroke-width="2" stroke-linecap="round"/>';
    s += '<path d="M' + avn(cx + 3.4) + ' ' + avn(sy + 5) + ' L' + avn(cx + 3.4) + ' ' + avn(sy + 9) +
      '" stroke="' + pal.accent + '" stroke-width="2" stroke-linecap="round"/>';

  } else if (style === 'cardigan') {
    s += '<rect x="' + avn(cx - 4.6) + '" y="' + avn(sy + 2) + '" width="9.2" height="' + avn(hem - sy - 2) +
      '" fill="' + pal.light + '"/>';
    s += '<path d="M' + avn(cx - 4.6) + ' ' + avn(sy + 2) + ' L' + avn(cx - 4.6) + ' ' + avn(hem) +
      '" stroke="' + pal.dark + '" stroke-width="1.3" opacity=".55"/>';
    s += '<path d="M' + avn(cx + 4.6) + ' ' + avn(sy + 2) + ' L' + avn(cx + 4.6) + ' ' + avn(hem) +
      '" stroke="' + pal.dark + '" stroke-width="1.3" opacity=".55"/>';
    for (let i = 0; i < 3; i++) {
      s += '<circle cx="' + avn(cx - 2.2) + '" cy="' + avn(my - 8 + i * 10) + '" r="1.5" fill="' + pal.accent + '"/>';
    }
    s += '<rect x="' + avn(cx - hipw + 1.4) + '" y="' + avn(hem - 4.6) + '" width="' + avn(hipw * 2 - 2.8) +
      '" height="4.6" rx="1.6" fill="' + pal.dark + '" opacity=".28"/>';

  } else if (style === 'stripe') {
    s += '<defs><clipPath id="' + uid + 'c"><path d="' + torsoD + '"/></clipPath></defs>';
    s += '<g clip-path="url(#' + uid + 'c)">';
    s += '<rect x="' + avn(cx - shw - 3) + '" y="' + avn(sy + 11) + '" width="' + avn(shw * 2 + 6) + '" height="4.4" fill="' + pal.accent + '"/>';
    s += '<rect x="' + avn(cx - shw - 3) + '" y="' + avn(sy + 20) + '" width="' + avn(shw * 2 + 6) + '" height="4.4" fill="' + pal.accent + '"/>';
    s += '<rect x="' + avn(cx - shw - 3) + '" y="' + avn(sy + 29) + '" width="' + avn(shw * 2 + 6) + '" height="4.4" fill="' + pal.accent + '"/>';
    s += '</g>';
    s += '<rect x="' + avn(cx - hipw + 1.6) + '" y="' + avn(hem - 4.4) + '" width="' + avn(hipw * 2 - 3.2) +
      '" height="4.4" rx="1.4" fill="' + pal.light + '"/>';

  } else if (style === 'sweatshirt') {
    /* 맨투맨 — 밑단 리브 · 목선 · 작은 가슴 로고 */
    s += '<rect x="' + avn(cx - hipw + 1.2) + '" y="' + avn(hem - 6) + '" width="' + avn(hipw * 2 - 2.4) +
      '" height="6" rx="1.8" fill="' + pal.dark + '" opacity=".5"/>';
    s += '<path d="M' + avn(cx - hipw + 1.2) + ' ' + avn(hem - 3) + ' L' + avn(cx + hipw - 1.2) + ' ' + avn(hem - 3) +
      '" stroke="' + pal.light + '" stroke-width="1" opacity=".5"/>';
    s += '<path d="M' + avn(cx - nw - 3.4) + ' ' + avn(sy + 1.5) + ' Q' + avn(cx) + ' ' + avn(sy + 9) + ' ' + avn(cx + nw + 3.4) + ' ' + avn(sy + 1.5) +
      '" stroke="' + pal.dark + '" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".75"/>';
    s += '<path d="M' + avn(cx - 7.4) + ' ' + avn(my - 6) + ' L' + avn(cx - 7.4) + ' ' + avn(my + 3) + ' Q' + avn(cx) + ' ' + avn(my + 8.5) + ' ' + avn(cx + 7.4) + ' ' + avn(my + 3) +
      ' L' + avn(cx + 7.4) + ' ' + avn(my - 6) + '" stroke="' + pal.dark + '" stroke-width="1.2" fill="none" opacity=".4"/>';
    s += '<circle cx="' + avn(cx - shw * 0.42) + '" cy="' + avn(sy + 12) + '" r="3" fill="' + pal.accent + '" opacity=".9"/>';
    s += '<path d="M' + avn(cx - shw * 0.42 - 1.6) + ' ' + avn(sy + 12) + ' h3.2 M' + avn(cx - shw * 0.42) + ' ' + avn(sy + 10.4) + ' v3.2' +
      '" stroke="' + pal.dark + '" stroke-width=".9" opacity=".8"/>';

  } else if (style === 'knitvest') {
    /* 니트 조끼 — 셔츠 위에 V넥 조끼, 밑단 리브 */
    const vy = sy + 20;
    s += '<path d="M' + avn(cx - shw - 1) + ' ' + avn(sy + 6) + ' L' + avn(cx - 5.6) + ' ' + avn(vy) +
      ' L' + avn(cx - 5.6) + ' ' + avn(hem) + ' L' + avn(cx - shw - 1) + ' ' + avn(hem) + ' Z" fill="' + pal.main + '"/>';
    s += '<path d="M' + avn(cx + shw + 1) + ' ' + avn(sy + 6) + ' L' + avn(cx + 5.6) + ' ' + avn(vy) +
      ' L' + avn(cx + 5.6) + ' ' + avn(hem) + ' L' + avn(cx + shw + 1) + ' ' + avn(hem) + ' Z" fill="' + pal.main + '"/>';
    s += '<path d="M' + avn(cx - shw - 1) + ' ' + avn(sy + 6) + ' L' + avn(cx - 5.6) + ' ' + avn(vy) + ' L' + avn(cx + 5.6) + ' ' + avn(vy) +
      ' L' + avn(cx + shw + 1) + ' ' + avn(sy + 6) + '" fill="none" stroke="' + pal.dark + '" stroke-width="2" opacity=".55" stroke-linejoin="round"/>';
    s += '<path d="M' + avn(cx - shw + 1.6) + ' ' + avn(hem - 5.4) + ' L' + avn(cx + shw - 1.6) + ' ' + avn(hem - 5.4) +
      '" stroke="' + pal.dark + '" stroke-width="1.4" opacity=".5"/>';
    s += '<path d="M' + avn(cx - 3.2) + ' ' + avn(sy + 5) + ' L' + avn(cx - 3.2) + ' ' + avn(hem - 6) + ' M' + avn(cx + 3.2) + ' ' + avn(sy + 5) + ' L' + avn(cx + 3.2) + ' ' + avn(hem - 6) +
      '" stroke="' + pal.light + '" stroke-width="1.6" opacity=".95"/>';
    s += '<circle cx="' + avn(cx) + '" cy="' + avn(my) + '" r="1.7" fill="' + pal.accent + '"/>';
    s += '<circle cx="' + avn(cx) + '" cy="' + avn(my + 9) + '" r="1.7" fill="' + pal.accent + '"/>';

  } else if (style === 'shirtslacks') {
    /* 셔츠 — 단추 여밈 · 가슴 포켓 */
    s += '<path d="M' + avn(cx) + ' ' + avn(sy + 4) + ' L' + avn(cx) + ' ' + avn(hem - 1) +
      '" stroke="' + pal.dark + '" stroke-width="1.1" opacity=".45"/>';
    for (let i = 0; i < 4; i++) {
      s += '<circle cx="' + avn(cx + 1.6) + '" cy="' + avn(sy + 13 + i * 8) + '" r="1.3" fill="' + pal.accent + '" opacity=".85"/>';
    }
    s += '<rect x="' + avn(cx - shw * 0.62) + '" y="' + avn(sy + 13) + '" width="7" height="8" rx="1.4" fill="none" stroke="' + pal.dark + '" stroke-width="1" opacity=".55"/>';
    s += '<rect x="' + avn(cx - hipw + 1.4) + '" y="' + avn(hem - 4.6) + '" width="' + avn(hipw * 2 - 2.8) +
      '" height="4.6" rx="1.4" fill="' + pal.dark + '" opacity=".3"/>';

  } else if (style === 'jumper') {
    /* 바람막이 — 지퍼 · 가슴 반사띠 · 밴딩 */
    s += '<path d="M' + avn(cx) + ' ' + avn(sy + 3) + ' L' + avn(cx) + ' ' + avn(hem - 4) +
      '" stroke="' + pal.dark + '" stroke-width="1.8" opacity=".75"/>';
    s += '<path d="M' + avn(cx - shw + 2) + ' ' + avn(sy + 14) + ' L' + avn(cx + shw - 2) + ' ' + avn(sy + 14) +
      '" stroke="' + pal.accent + '" stroke-width="3" opacity=".9"/>';
    s += '<path d="M' + avn(cx - shw + 2) + ' ' + avn(sy + 19) + ' L' + avn(cx + shw - 2) + ' ' + avn(sy + 19) +
      '" stroke="' + pal.dark + '" stroke-width="1" opacity=".5"/>';
    s += '<rect x="' + avn(cx - hipw + 1.2) + '" y="' + avn(hem - 5) + '" width="' + avn(hipw * 2 - 2.4) +
      '" height="5" rx="1.6" fill="' + pal.dark + '" opacity=".55"/>';
    s += '<circle cx="' + avn(cx) + '" cy="' + avn(sy + 5) + '" r="1.8" fill="' + pal.light + '"/>';

  } else if (style === 'teeshorts') {
    /* 반팔 티 — 목선 · 가슴 프린트 */
    s += '<path d="M' + avn(cx - nw - 3.6) + ' ' + avn(sy + 1) + ' Q' + avn(cx) + ' ' + avn(sy + 9.5) + ' ' + avn(cx + nw + 3.6) + ' ' + avn(sy + 1) +
      '" stroke="' + pal.dark + '" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".7"/>';
    s += '<circle cx="' + avn(cx) + '" cy="' + avn(my - 2) + '" r="5.2" fill="none" stroke="' + pal.accent + '" stroke-width="1.8" opacity=".9"/>';
    s += '<path d="M' + avn(cx - 3) + ' ' + avn(my - 2) + ' L' + avn(cx + 3) + ' ' + avn(my - 2) +
      '" stroke="' + pal.accent + '" stroke-width="1.6" opacity=".9"/>';
    s += '<rect x="' + avn(cx - hipw + 1.4) + '" y="' + avn(hem - 3.4) + '" width="' + avn(hipw * 2 - 2.8) +
      '" height="3.4" rx="1.2" fill="' + pal.dark + '" opacity=".22"/>';

  } else if (style === 'pleats') {
    /* 짧은 소매 톱 + 리본 클립 */
    s += '<path d="M' + avn(cx - nw - 3.6) + ' ' + avn(sy + 1) + ' Q' + avn(cx) + ' ' + avn(sy + 9.5) + ' ' + avn(cx + nw + 3.6) + ' ' + avn(sy + 1) +
      '" stroke="' + pal.dark + '" stroke-width="2.1" fill="none" stroke-linecap="round" opacity=".65"/>';
    s += '<path d="M' + avn(cx - hipw + 1.2) + ' ' + avn(hem - 3.6) + ' Q' + avn(cx) + ' ' + avn(hem + 0.6) + ' ' + avn(cx + hipw - 1.2) + ' ' + avn(hem - 3.6) +
      '" stroke="' + pal.dark + '" stroke-width="1.6" fill="none" opacity=".35"/>';
    s += '<circle cx="' + avn(cx) + '" cy="' + avn(sy + 5.5) + '" r="1.9" fill="' + pal.accent + '"/>';
    s += '<path d="M' + avn(cx - 2.6) + ' ' + avn(sy + 7.4) + ' L' + avn(cx - 4.4) + ' ' + avn(sy + 12) + ' M' + avn(cx + 2.6) + ' ' + avn(sy + 7.4) + ' L' + avn(cx + 4.4) + ' ' + avn(sy + 12) +
      '" stroke="' + pal.accent + '" stroke-width="1.5" stroke-linecap="round" opacity=".9"/>';

  } else if (style === 'denimjkt') {
    /* 데님 재킷 — 단추 · 가슴 포켓 2 · 요크 */
    s += '<path d="M' + avn(cx - shw) + ' ' + avn(sy + 9) + ' Q50 ' + avn(sy + 14) + ' ' + avn(cx + shw) + ' ' + avn(sy + 9) +
      '" stroke="' + pal.dark + '" stroke-width="1.1" fill="none" opacity=".5"/>';
    s += '<path d="M' + avn(cx) + ' ' + avn(sy + 3) + ' L' + avn(cx) + ' ' + avn(hem - 4) +
      '" stroke="' + pal.light + '" stroke-width="1.4" opacity=".7"/>';
    for (let i = 0; i < 3; i++) {
      s += '<circle cx="' + avn(cx + 1.8) + '" cy="' + avn(sy + 14 + i * 11) + '" r="1.4" fill="' + pal.accent + '"/>';
    }
    s += '<rect x="' + avn(cx - shw * 0.72) + '" y="' + avn(sy + 17) + '" width="7.4" height="8" rx="1.2" fill="none" stroke="' + pal.light + '" stroke-width="1" opacity=".65"/>';
    s += '<rect x="' + avn(cx + shw * 0.72 - 7.4) + '" y="' + avn(sy + 17) + '" width="7.4" height="8" rx="1.2" fill="none" stroke="' + pal.light + '" stroke-width="1" opacity=".65"/>';
    s += '<rect x="' + avn(cx - hipw + 1.3) + '" y="' + avn(hem - 4.6) + '" width="' + avn(hipw * 2 - 2.6) +
      '" height="4.6" rx="1.4" fill="' + pal.dark + '" opacity=".45"/>';

  } else if (style === 'padded') {
    /* 숏패딩 — 가로 퀼팅 · 지퍼 · 넓은 카라 */
    s += '<defs><clipPath id="' + uid + 'c"><path d="' + torsoD + '"/></clipPath></defs>';
    s += '<g clip-path="url(#' + uid + 'c)">';
    for (let i = 0; i < 4; i++) {
      const yy = sy + 12 + i * 13;
      s += '<path d="M' + avn(cx - shw - 2) + ' ' + avn(yy) + ' Q50 ' + avn(yy + 3) + ' ' + avn(cx + shw + 2) + ' ' + avn(yy) +
        '" stroke="' + pal.dark + '" stroke-width="1.3" fill="none" opacity=".45"/>';
      s += '<path d="M' + avn(cx - shw - 2) + ' ' + avn(yy - 2.6) + ' Q50 ' + avn(yy + 0.4) + ' ' + avn(cx + shw + 2) + ' ' + avn(yy - 2.6) +
        '" stroke="' + pal.light + '" stroke-width="1.4" fill="none" opacity=".55"/>';
    }
    s += '</g>';
    s += '<path d="M' + avn(cx) + ' ' + avn(sy + 5) + ' L' + avn(cx) + ' ' + avn(hem) +
      '" stroke="' + pal.dark + '" stroke-width="1.7" opacity=".7"/>';
    s += '<path d="M' + avn(cx - nw - 7) + ' ' + avn(sy - 3) + ' Q' + avn(cx) + ' ' + avn(sy + 10) + ' ' + avn(cx + nw + 7) + ' ' + avn(sy - 3) +
      '" stroke="' + pal.dark + '" stroke-width="3.4" fill="none" stroke-linecap="round" opacity=".85"/>';

  } else {
    s += '<path d="M' + avn(cx) + ' ' + avn(sy + 3) + ' L' + avn(cx) + ' ' + avn(sy + 17) +
      '" stroke="' + pal.dark + '" stroke-width="2.3" stroke-linecap="round"/>';
    s += '<circle cx="' + avn(cx) + '" cy="' + avn(sy + 18.5) + '" r="1.9" fill="' + pal.accent + '"/>';
    s += '<path d="M' + avn(cx - 9.5) + ' ' + avn(sy + 14) + ' L' + avn(cx - 4.2) + ' ' + avn(sy + 12.4) +
      '" stroke="' + pal.dark + '" stroke-width="1.7" stroke-linecap="round" opacity=".75"/>';
    s += '<path d="M' + avn(cx - hipw + 3) + ' ' + avn(hem - 12) + ' L' + avn(cx - 1.5) + ' ' + avn(hem - 4) +
      '" stroke="' + pal.dark + '" stroke-width="1.5" opacity=".45" stroke-linecap="round"/>';
    s += '<path d="M' + avn(cx + hipw - 3) + ' ' + avn(hem - 12) + ' L' + avn(cx + 1.5) + ' ' + avn(hem - 4) +
      '" stroke="' + pal.dark + '" stroke-width="1.5" opacity=".45" stroke-linecap="round"/>';
    s += '<rect x="' + avn(cx - hipw + 1.3) + '" y="' + avn(hem - 4.2) + '" width="' + avn(hipw * 2 - 2.6) +
      '" height="4.2" rx="1.5" fill="' + pal.dark + '" opacity=".35"/>';
  }
  return s;
}

/* ─────────── 목둘레(칼라) — 목 아래를 자연스럽게 덮는다 ─────────── */
function avCollar(style, m, pal) {
  const cx = 50;
  const y = m.shoulderY - 1;
  const w = m.nw + 3.4;
  const rim = 'M' + avn(cx - w) + ' ' + avn(y - 3) + ' Q' + avn(cx) + ' ' + avn(y + 6.5) + ' ' + avn(cx + w) + ' ' + avn(y - 3);
  const lw = avn(Math.max(2.6, m.armW * 0.42));

  if (style === 'shirtvest') {
    return '<path d="' + rim + '" stroke="' + pal.light + '" stroke-width="' + lw + '" fill="none" stroke-linecap="round"/>' +
      '<path d="M' + avn(cx - w + 0.6) + ' ' + avn(y - 3.4) + ' L' + avn(cx - 1.4) + ' ' + avn(y + 11) +
      ' L' + avn(cx - w - 1.6) + ' ' + avn(y + 4) + ' Z" fill="' + pal.light + '" stroke="' + pal.dark +
      '" stroke-width=".8" stroke-linejoin="round"/>' +
      '<path d="M' + avn(cx + w - 0.6) + ' ' + avn(y - 3.4) + ' L' + avn(cx + 1.4) + ' ' + avn(y + 11) +
      ' L' + avn(cx + w + 1.6) + ' ' + avn(y + 4) + ' Z" fill="' + pal.light + '" stroke="' + pal.dark +
      '" stroke-width=".8" stroke-linejoin="round"/>';
  }
  if (style === 'cardigan') {
    return '<path d="' + rim + '" stroke="' + pal.light + '" stroke-width="' + lw + '" fill="none" stroke-linecap="round"/>';
  }
  if (style === 'varsity') {
    return '<path d="' + rim + '" stroke="' + pal.dark + '" stroke-width="' + lw + '" fill="none" stroke-linecap="round"/>' +
      '<path d="' + rim + '" stroke="' + pal.accent + '" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".9"/>';
  }
  if (style === 'stripe') {
    return '<path d="' + rim + '" stroke="' + pal.accent + '" stroke-width="' + lw + '" fill="none" stroke-linecap="round"/>';
  }
  if (style === 'jersey') {
    return '<path d="' + rim + '" stroke="' + pal.dark + '" stroke-width="' + avn(Number(lw) + 1) + '" fill="none" stroke-linecap="round"/>';
  }
  if (style === 'anorak') {
    return '<path d="' + rim + '" stroke="' + pal.dark + '" stroke-width="' + avn(Number(lw) + 1.4) + '" fill="none" stroke-linecap="round"/>' +
      '<path d="' + rim + '" stroke="' + pal.main + '" stroke-width="1" fill="none" stroke-linecap="round" opacity=".6"/>';
  }
  if (style === 'overalls') {
    return '<path d="' + rim + '" stroke="' + avShade(pal.light, 0.94) + '" stroke-width="' + lw + '" fill="none" stroke-linecap="round"/>';
  }
  if (style === 'sweatshirt' || style === 'teeshorts' || style === 'pleats') {
    return '<path d="' + rim + '" stroke="' + pal.dark + '" stroke-width="' + avn(Number(lw) + .6) + '" fill="none" stroke-linecap="round"/>';
  }
  if (style === 'knitvest') {
    return '<path d="' + rim + '" stroke="' + pal.light + '" stroke-width="' + lw + '" fill="none" stroke-linecap="round"/>' +
      '<path d="M' + avn(cx - w + 0.4) + ' ' + avn(y - 3.2) + ' L' + avn(cx - 1.6) + ' ' + avn(y + 10) +
      ' L' + avn(cx - w - 1.8) + ' ' + avn(y + 3.4) + ' Z" fill="' + pal.light + '" stroke="' + pal.dark +
      '" stroke-width=".8" stroke-linejoin="round"/>' +
      '<path d="M' + avn(cx + w - 0.4) + ' ' + avn(y - 3.2) + ' L' + avn(cx + 1.6) + ' ' + avn(y + 10) +
      ' L' + avn(cx + w + 1.8) + ' ' + avn(y + 3.4) + ' Z" fill="' + pal.light + '" stroke="' + pal.dark +
      '" stroke-width=".8" stroke-linejoin="round"/>';
  }
  if (style === 'shirtslacks' || style === 'denimjkt') {
    const col = style === 'denimjkt' ? pal.dark : pal.light;
    return '<path d="' + rim + '" stroke="' + col + '" stroke-width="' + lw + '" fill="none" stroke-linecap="round"/>' +
      '<path d="M' + avn(cx - w + 0.6) + ' ' + avn(y - 3.6) + ' L' + avn(cx - 1.4) + ' ' + avn(y + 10) +
      ' L' + avn(cx - w - 1.7) + ' ' + avn(y + 3.5) + ' Z" fill="' + col + '" stroke="' + pal.dark +
      '" stroke-width=".8" stroke-linejoin="round"/>' +
      '<path d="M' + avn(cx + w - 0.6) + ' ' + avn(y - 3.6) + ' L' + avn(cx + 1.4) + ' ' + avn(y + 10) +
      ' L' + avn(cx + w + 1.7) + ' ' + avn(y + 3.5) + ' Z" fill="' + col + '" stroke="' + pal.dark +
      '" stroke-width=".8" stroke-linejoin="round"/>';
  }
  if (style === 'jumper' || style === 'padded') {
    return '<path d="' + rim + '" stroke="' + pal.dark + '" stroke-width="' + avn(Number(lw) + 2) + '" fill="none" stroke-linecap="round"/>';
  }
  return '<path d="' + rim + '" stroke="' + pal.dark + '" stroke-width="' + lw + '" fill="none" stroke-linecap="round"/>';
}

function avTop(m, pal, a, uid) {
  const d = avTorsoPath(m);
  let s = '<path d="' + d + '" fill="' + pal.main + '"/>';
  s += avStyleFront(a.style, m, pal, d, uid);
  s += avCollar(a.style, m, pal);
  s += '<path d="' + d + '" fill="none" stroke="' + avShade(pal.main, 0.76) + '" stroke-width="1.1" opacity=".5"/>';
  return s;
}

/* ─────────── 머리카락 ───────────
   다섯 가지 모두 성별을 고정하지 않는 실루엣.
   공통으로 정수리를 감싸는 '헤어 셸'을 얼굴 위에 얹고,
   스타일마다 앞머리 · 옆머리 · 뒤머리를 덧붙인다.
   side: 옆머리가 귀 아래로 내려오는 정도(r 배수)
   line: 이마 헤어라인 높이(r 배수, 클수록 이마가 넓다)
   w:    머리 폭 여유(px) */
function avHairShell(cx, hy, r, col, side, line, w) {
  const L = avn(cx - r - w), R = avn(cx + r + w);
  const sIn = avn(hy + r * side);
  const sTop = avn(hy + r * side * 0.5);
  return '<path d="M' + L + ' ' + sIn +
    ' C' + avn(cx - r - w * 1.25) + ' ' + avn(hy - r * 0.55) + ' ' + avn(cx - r * 0.95) + ' ' + avn(hy - r * 1.34) + ' ' + avn(cx) + ' ' + avn(hy - r * 1.36) +
    ' C' + avn(cx + r * 0.95) + ' ' + avn(hy - r * 1.34) + ' ' + avn(cx + r + w * 1.25) + ' ' + avn(hy - r * 0.55) + ' ' + R + ' ' + sIn +
    ' L' + avn(cx + r * 0.94) + ' ' + sTop +
    ' C' + avn(cx + r * 0.94) + ' ' + avn(hy + r * 0.02) + ' ' + avn(cx + r * 0.86) + ' ' + avn(hy - r * (line - 0.22)) + ' ' + avn(cx + r * 0.5) + ' ' + avn(hy - r * line) +
    ' C' + avn(cx + r * 0.22) + ' ' + avn(hy - r * (line + 0.15)) + ' ' + avn(cx - r * 0.22) + ' ' + avn(hy - r * (line + 0.15)) + ' ' + avn(cx - r * 0.5) + ' ' + avn(hy - r * line) +
    ' C' + avn(cx - r * 0.86) + ' ' + avn(hy - r * (line - 0.22)) + ' ' + avn(cx - r * 0.94) + ' ' + avn(hy + r * 0.02) + ' ' + avn(cx - r * 0.94) + ' ' + sTop +
    ' Z" fill="' + col + '"/>';
}

/* 짧은 머리 캡 — 머리통에 딱 붙는 짧은 머리를 그린다.
   outer: 정수리 높이(r 배수), inner: 이마 헤어라인 높이(r 배수),
   temple: 옆머리가 내려오는 정도(r 배수) */
function avHairCap(cx, hy, r, col, outer, inner, temple) {
  const L = cx - r, R = cx + r;
  const ty = hy + r * temple;
  return '<path d="M' + avn(L) + ' ' + avn(ty) +
    ' C' + avn(cx - r * 1.02) + ' ' + avn(hy - r * outer * 0.6) + ' ' + avn(cx - r * 0.6) + ' ' + avn(hy - r * outer) + ' ' + avn(cx) + ' ' + avn(hy - r * outer) +
    ' C' + avn(cx + r * 0.6) + ' ' + avn(hy - r * outer) + ' ' + avn(cx + r * 1.02) + ' ' + avn(hy - r * outer * 0.6) + ' ' + avn(R) + ' ' + avn(ty) +
    ' L' + avn(cx + r * 0.92) + ' ' + avn(hy + r * temple * 0.55) +
    ' C' + avn(cx + r * 0.94) + ' ' + avn(hy - r * inner * 0.55) + ' ' + avn(cx + r * 0.52) + ' ' + avn(hy - r * inner) + ' ' + avn(cx) + ' ' + avn(hy - r * inner) +
    ' C' + avn(cx - r * 0.52) + ' ' + avn(hy - r * inner) + ' ' + avn(cx - r * 0.94) + ' ' + avn(hy - r * inner * 0.55) + ' ' + avn(cx - r * 0.92) + ' ' + avn(hy + r * temple * 0.55) +
    ' Z" fill="' + col + '"/>';
}

/* 굵은 가닥 하나 — 드레드록·긴 머리카락을 둥근 획으로 그린다 */
function avHairStrand(x1, y1, qx, qy, x2, y2, w, col, op) {
  return '<path d="M' + avn(x1) + ' ' + avn(y1) + ' Q' + avn(qx) + ' ' + avn(qy) + ' ' + avn(x2) + ' ' + avn(y2) +
    '" stroke="' + col + '" stroke-width="' + avn(w) + '" fill="none" stroke-linecap="round"' +
    (op == null ? '' : ' opacity="' + op + '"') + '/>';
}

/* 뒤통수 쪽 머리 (얼굴 뒤에 깔린다) */
function avHairBack(a, cx, hy, r, col) {
  const sh = avShade(col, 0.78);

  if (a.hair === 'wolf') {
    // 목덜미에 닿는 레이어드 끝 — 뾰족한 결
    return '<path d="M' + avn(cx - r - 1) + ' ' + avn(hy - r * 0.38) +
      ' C' + avn(cx - r - 3.8) + ' ' + avn(hy + r * 0.4) + ' ' + avn(cx - r - 3.2) + ' ' + avn(hy + r * 0.78) + ' ' + avn(cx - r - 2.1) + ' ' + avn(hy + r * 0.92) +
      ' L' + avn(cx - r * 1.0) + ' ' + avn(hy + r * 1.14) +
      ' L' + avn(cx - r * 0.72) + ' ' + avn(hy + r * 0.9) +
      ' L' + avn(cx - r * 0.36) + ' ' + avn(hy + r * 1.16) +
      ' L' + avn(cx + r * 0.02) + ' ' + avn(hy + r * 0.92) +
      ' L' + avn(cx + r * 0.4) + ' ' + avn(hy + r * 1.16) +
      ' L' + avn(cx + r * 0.74) + ' ' + avn(hy + r * 0.9) +
      ' L' + avn(cx + r * 1.0) + ' ' + avn(hy + r * 1.14) +
      ' C' + avn(cx + r + 3.2) + ' ' + avn(hy + r * 0.78) + ' ' + avn(cx + r + 3.8) + ' ' + avn(hy + r * 0.4) + ' ' + avn(cx + r + 1) + ' ' + avn(hy - r * 0.38) + ' Z" fill="' + col + '"/>';
  }
  if (a.hair === 'bob') {
    // 단발의 뒤판 — 턱선 아래에서 살짝 말린 끝
    return '<path d="M' + avn(cx - r - 1) + ' ' + avn(hy - r * 0.3) +
      ' C' + avn(cx - r - 4.2) + ' ' + avn(hy + r * 0.5) + ' ' + avn(cx - r - 3.6) + ' ' + avn(hy + r * 0.92) + ' ' + avn(cx - r - 2.0) + ' ' + avn(hy + r * 1.0) +
      ' Q' + cx + ' ' + avn(hy + r * 1.22) + ' ' + avn(cx + r + 2.0) + ' ' + avn(hy + r * 1.0) +
      ' C' + avn(cx + r + 3.6) + ' ' + avn(hy + r * 0.92) + ' ' + avn(cx + r + 4.2) + ' ' + avn(hy + r * 0.5) + ' ' + avn(cx + r + 1) + ' ' + avn(hy - r * 0.3) + ' Z" fill="' + col + '"/>';
  }
  if (a.hair === 'bun') {
    // 낮게 묶은 번 — 뒤통수 아래로 도톰하게 보인다
    return '<circle cx="' + avn(cx - r * 0.9) + '" cy="' + avn(hy + r * 1.0) + '" r="' + avn(r * 0.46) + '" fill="' + col + '"/>' +
      '<path d="M' + avn(cx - r * 1.12) + ' ' + avn(hy + r * 0.86) +
      ' q' + avn(r * 0.3) + ' ' + avn(r * 0.26) + ' ' + avn(r * 0.52) + ' ' + avn(-r * 0.02) +
      '" stroke="' + sh + '" stroke-width="' + avn(r * 0.1) + '" fill="none" stroke-linecap="round" opacity=".8"/>' +
      '<path d="M' + avn(cx - r * 1.14) + ' ' + avn(hy + r * 1.12) +
      ' q' + avn(r * 0.26) + ' ' + avn(r * 0.2) + ' ' + avn(r * 0.5) + ' ' + avn(r * 0.04) +
      '" stroke="' + sh + '" stroke-width="' + avn(r * 0.09) + '" fill="none" stroke-linecap="round" opacity=".55"/>' +
      '<ellipse cx="' + avn(cx - r * 1.02) + '" cy="' + avn(hy + r * 0.72) + '" rx="' + avn(r * 0.13) + '" ry="' + avn(r * 0.1) + '" fill="' + sh + '" opacity=".9"/>';
  }
  if (a.hair === 'wave') {
    // 어깨까지 내려오는 물결 — 끝은 안쪽으로 말린다
    return '<path d="M' + avn(cx - r - 1) + ' ' + avn(hy - r * 0.35) +
      ' C' + avn(cx - r - 5.4) + ' ' + avn(hy + r * 0.45) + ' ' + avn(cx - r - 5.8) + ' ' + avn(hy + r * 0.95) + ' ' + avn(cx - r - 4.4) + ' ' + avn(hy + r * 1.22) +
      ' C' + avn(cx - r - 3.6) + ' ' + avn(hy + r * 1.4) + ' ' + avn(cx - r - 4.4) + ' ' + avn(hy + r * 1.5) + ' ' + avn(cx - r - 3.2) + ' ' + avn(hy + r * 1.54) +
      ' C' + avn(cx - r - 2.2) + ' ' + avn(hy + r * 1.58) + ' ' + avn(cx - r - 1.6) + ' ' + avn(hy + r * 1.4) + ' ' + avn(cx - r * 0.6) + ' ' + avn(hy + r * 1.42) +
      ' C' + avn(cx + r * 0.4) + ' ' + avn(hy + r * 1.46) + ' ' + avn(cx + r + 1.6) + ' ' + avn(hy + r * 1.56) + ' ' + avn(cx + r + 3.0) + ' ' + avn(hy + r * 1.5) +
      ' C' + avn(cx + r + 4.4) + ' ' + avn(hy + r * 1.42) + ' ' + avn(cx + r + 3.8) + ' ' + avn(hy + r * 1.3) + ' ' + avn(cx + r + 4.6) + ' ' + avn(hy + r * 1.18) +
      ' C' + avn(cx + r + 5.8) + ' ' + avn(hy + r * 0.95) + ' ' + avn(cx + r + 5.4) + ' ' + avn(hy + r * 0.45) + ' ' + avn(cx + r + 1) + ' ' + avn(hy - r * 0.35) + ' Z" fill="' + col + '"/>';
  }
  if (a.hair === 'spiky') {
    // 짧게 친 목덜미 — 뾰족한 끝
    return '<path d="M' + avn(cx - r - 0.6) + ' ' + avn(hy - r * 0.34) +
      ' C' + avn(cx - r - 1.8) + ' ' + avn(hy + r * 0.3) + ' ' + avn(cx - r * 1.2) + ' ' + avn(hy + r * 0.5) + ' ' + avn(cx - r * 0.96) + ' ' + avn(hy + r * 0.6) +
      ' L' + avn(cx - r * 0.6) + ' ' + avn(hy + r * 0.44) +
      ' L' + avn(cx - r * 0.2) + ' ' + avn(hy + r * 0.62) +
      ' L' + avn(cx + r * 0.2) + ' ' + avn(hy + r * 0.44) +
      ' L' + avn(cx + r * 0.62) + ' ' + avn(hy + r * 0.6) +
      ' C' + avn(cx + r * 1.2) + ' ' + avn(hy + r * 0.5) + ' ' + avn(cx + r + 1.8) + ' ' + avn(hy + r * 0.3) + ' ' + avn(cx + r + 0.6) + ' ' + avn(hy - r * 0.34) + ' Z" fill="' + col + '"/>';
  }
  if (a.hair === 'curly') {
    // 뒤통수를 감싸는 곱슬 덩어리
    let c = '';
    [[-0.94, 0.05, 0.26], [0.94, 0.05, 0.26], [-0.86, -0.5, 0.24], [0.86, -0.5, 0.24], [0, 0.42, 0.3]].forEach(function (p) {
      c += '<circle cx="' + avn(cx + p[0] * r) + '" cy="' + avn(hy + p[1] * r) + '" r="' + avn(r * p[2]) + '" fill="' + col + '"/>';
    });
    return c;
  }
  if (a.hair === 'pony') {
    // 한쪽으로 흘러내리는 포니테일 — 뒤통수에 묶은 결
    return '<path d="M' + avn(cx + r * 0.46) + ' ' + avn(hy - r * 0.96) +
      ' C' + avn(cx + r * 1.46) + ' ' + avn(hy - r * 1.06) + ' ' + avn(cx + r * 1.56) + ' ' + avn(hy - r * 0.16) + ' ' + avn(cx + r * 1.16) + ' ' + avn(hy + r * 0.52) +
      '" stroke="' + col + '" stroke-width="' + avn(r * 0.46) + '" stroke-linecap="round" fill="none"/>' +
      '<path d="M' + avn(cx + r * 0.7) + ' ' + avn(hy - r * 0.72) +
      ' C' + avn(cx + r * 1.3) + ' ' + avn(hy - r * 0.72) + ' ' + avn(cx + r * 1.36) + ' ' + avn(hy - r * 0.1) + ' ' + avn(cx + r * 1.1) + ' ' + avn(hy + r * 0.3) +
      '" stroke="' + sh + '" stroke-width="' + avn(r * 0.09) + '" fill="none" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M' + avn(cx + r * 0.94) + ' ' + avn(hy + r * 0.28) +
      ' C' + avn(cx + r * 1.16) + ' ' + avn(hy + r * 0.42) + ' ' + avn(cx + r * 1.06) + ' ' + avn(hy + r * 0.6) + ' ' + avn(cx + r * 0.94) + ' ' + avn(hy + r * 0.56) +
      '" stroke="' + sh + '" stroke-width="' + avn(r * 0.08) + '" fill="none" stroke-linecap="round" opacity=".45"/>';
  }
  if (a.hair === 'mohawk') {
    // 민 머리 — 뒤통수는 거의 드러나고 목덜미에 잔털만 남는다
    return '<path d="M' + avn(cx - r * 0.82) + ' ' + avn(hy + r * 0.82) +
      ' Q' + avn(cx) + ' ' + avn(hy + r * 1.04) + ' ' + avn(cx + r * 0.82) + ' ' + avn(hy + r * 0.82) +
      '" stroke="' + sh + '" stroke-width="' + avn(r * 0.09) + '" fill="none" stroke-linecap="round" opacity=".5"/>';
  }
  if (a.hair === 'dread') {
    // 귀 뒤로 늘어뜨린 굵은 드레드 가닥 — 실루엣을 만든다
    let d = '';
    [[-1.06, 1.34, 0.22], [-1.22, 1.56, 0.2], [-1.34, 1.16, 0.17],
      [1.06, 1.34, 0.22], [1.22, 1.56, 0.2], [1.34, 1.16, 0.17]].forEach(function (st) {
      const sd = st[0] < 0 ? -1 : 1;
      d += avHairStrand(cx + sd * r * 0.76, hy - r * 0.56, cx + sd * r * (Math.abs(st[0]) + 0.12), hy + r * 0.5,
        cx + st[0] * r, hy + st[1] * r, r * st[2], col, 1);
      d += avHairStrand(cx + sd * r * 0.76, hy - r * 0.52, cx + sd * r * (Math.abs(st[0]) + 0.1), hy + r * 0.5,
        cx + st[0] * r, hy + st[1] * r, r * st[2] * 0.3, sh, 0.5);
    });
    // 가닥을 묶은 구슬
    d += '<ellipse cx="' + avn(cx - r * 1.2) + '" cy="' + avn(hy + r * 0.5) + '" rx="' + avn(r * 0.09) + '" ry="' + avn(r * 0.065) + '" fill="#e8b56a"/>';
    d += '<ellipse cx="' + avn(cx + r * 1.2) + '" cy="' + avn(hy + r * 0.76) + '" rx="' + avn(r * 0.08) + '" ry="' + avn(r * 0.06) + '" fill="#7fd3c8"/>';
    return d;
  }
  if (a.hair === 'perm') {
    // 뒤통수를 감싸고 옆으로 크게 부푼 컬 덩어리
    let c = '';
    [[-1.0, -0.5, 0.27], [-1.14, -0.06, 0.26], [-1.04, 0.38, 0.24], [-0.72, 0.86, 0.25],
      [0, 1.04, 0.28], [0.72, 0.86, 0.25], [1.04, 0.38, 0.24], [1.14, -0.06, 0.26], [1.0, -0.5, 0.27],
      [-0.62, -0.98, 0.26], [0.04, -1.2, 0.27], [0.62, -0.98, 0.26]].forEach(function (p) {
      c += '<circle cx="' + avn(cx + p[0] * r) + '" cy="' + avn(hy + p[1] * r) + '" r="' + avn(r * p[2]) + '" fill="' + col + '"/>';
    });
    return c;
  }
  return '';
}

/* 얼굴 위에 얹는 앞머리 · 옆머리 */
function avHairFront(a, cx, hy, r, col, sk) {
  const sh = avShade(col, 0.76);
  const hi = avShade(col, 1.5);
  let s = '';

  if (a.hair === 'short') {
    s += avHairShell(cx, hy, r, col, 0.34, 0.66, 1.5);
    // 옆으로 넘긴 앞머리
    s += '<path d="M' + avn(cx - r * 0.98) + ' ' + avn(hy - r * 0.12) +
      ' C' + avn(cx - r * 0.92) + ' ' + avn(hy - r * 0.62) + ' ' + avn(cx - r * 0.3) + ' ' + avn(hy - r * 0.9) + ' ' + avn(cx + r * 0.3) + ' ' + avn(hy - r * 0.92) +
      ' C' + avn(cx + r * 0.8) + ' ' + avn(hy - r * 0.9) + ' ' + avn(cx + r * 0.98) + ' ' + avn(hy - r * 0.55) + ' ' + avn(cx + r * 0.98) + ' ' + avn(hy - r * 0.14) +
      ' L' + avn(cx + r * 0.74) + ' ' + avn(hy - r * 0.42) +
      ' C' + avn(cx + r * 0.4) + ' ' + avn(hy - r * 0.58) + ' ' + avn(cx - r * 0.2) + ' ' + avn(hy - r * 0.56) + ' ' + avn(cx - r * 0.52) + ' ' + avn(hy - r * 0.34) +
      ' Z" fill="' + col + '"/>';
    // 귀 앞 짧은 옆머리
    s += '<path d="M' + avn(cx - r * 0.99) + ' ' + avn(hy - r * 0.2) + ' L' + avn(cx - r * 0.94) + ' ' + avn(hy + r * 0.22) +
      ' Q' + avn(cx - r * 0.86) + ' ' + avn(hy + r * 0.3) + ' ' + avn(cx - r * 0.82) + ' ' + avn(hy + r * 0.18) +
      ' L' + avn(cx - r * 0.88) + ' ' + avn(hy - r * 0.22) + ' Z" fill="' + col + '"/>';
    s += '<path d="M' + avn(cx + r * 0.99) + ' ' + avn(hy - r * 0.2) + ' L' + avn(cx + r * 0.94) + ' ' + avn(hy + r * 0.22) +
      ' Q' + avn(cx + r * 0.86) + ' ' + avn(hy + r * 0.3) + ' ' + avn(cx + r * 0.82) + ' ' + avn(hy + r * 0.18) +
      ' L' + avn(cx + r * 0.88) + ' ' + avn(hy - r * 0.22) + ' Z" fill="' + col + '"/>';
    // 결
    s += '<path d="M' + avn(cx - r * 0.34) + ' ' + avn(hy - r * 1.02) + ' C' + avn(cx - r * 0.1) + ' ' + avn(hy - r * 0.86) + ' ' + avn(cx + r * 0.3) + ' ' + avn(hy - r * 0.86) + ' ' + avn(cx + r * 0.6) + ' ' + avn(hy - r * 0.66) +
      '" stroke="' + hi + '" stroke-width="' + avn(r * 0.075) + '" fill="none" stroke-linecap="round" opacity=".28"/>';
  } else if (a.hair === 'wolf') {
    s += avHairShell(cx, hy, r, col, 0.5, 0.58, 1.8);
    // 가운데서 갈라져 양옆으로 흐르는 커튼 앞머리 — 층마다 끝이 뾰족하다
    s += '<path d="M' + avn(cx - r * 0.04) + ' ' + avn(hy - r * 1.14) +
      ' C' + avn(cx - r * 0.5) + ' ' + avn(hy - r * 1.12) + ' ' + avn(cx - r * 0.9) + ' ' + avn(hy - r * 0.74) + ' ' + avn(cx - r * 0.95) + ' ' + avn(hy - r * 0.14) +
      ' L' + avn(cx - r * 0.8) + ' ' + avn(hy - r * 0.26) +
      ' L' + avn(cx - r * 0.7) + ' ' + avn(hy - r * 0.14) +
      ' L' + avn(cx - r * 0.56) + ' ' + avn(hy - r * 0.34) +
      ' L' + avn(cx - r * 0.38) + ' ' + avn(hy - r * 0.3) +
      ' C' + avn(cx - r * 0.24) + ' ' + avn(hy - r * 0.42) + ' ' + avn(cx - r * 0.1) + ' ' + avn(hy - r * 0.66) + ' ' + avn(cx - r * 0.04) + ' ' + avn(hy - r * 0.92) + ' Z" fill="' + col + '"/>';
    s += '<path d="M' + avn(cx + r * 0.05) + ' ' + avn(hy - r * 1.14) +
      ' C' + avn(cx + r * 0.5) + ' ' + avn(hy - r * 1.12) + ' ' + avn(cx + r * 0.9) + ' ' + avn(hy - r * 0.74) + ' ' + avn(cx + r * 0.95) + ' ' + avn(hy - r * 0.14) +
      ' L' + avn(cx + r * 0.8) + ' ' + avn(hy - r * 0.26) +
      ' L' + avn(cx + r * 0.7) + ' ' + avn(hy - r * 0.14) +
      ' L' + avn(cx + r * 0.56) + ' ' + avn(hy - r * 0.34) +
      ' L' + avn(cx + r * 0.38) + ' ' + avn(hy - r * 0.3) +
      ' C' + avn(cx + r * 0.24) + ' ' + avn(hy - r * 0.42) + ' ' + avn(cx + r * 0.1) + ' ' + avn(hy - r * 0.66) + ' ' + avn(cx + r * 0.05) + ' ' + avn(hy - r * 0.92) + ' Z" fill="' + col + '"/>';
    // 가운데 가르마 — 살결이 드러나는 가는 틈
    s += '<path d="M' + avn(cx + r * 0.01) + ' ' + avn(hy - r * 0.96) + ' L' + avn(cx + r * 0.02) + ' ' + avn(hy - r * 0.6) + '" stroke="' + sk.base + '" stroke-width="' + avn(r * 0.05) + '" stroke-linecap="round"/>';
    // 층이 진 머리카락 선
    s += '<path d="M' + avn(cx + r * 0.74) + ' ' + avn(hy - r * 0.78) + ' C' + avn(cx + r * 0.9) + ' ' + avn(hy - r * 0.5) + ' ' + avn(cx + r * 0.94) + ' ' + avn(hy - r * 0.28) + ' ' + avn(cx + r * 0.86) + ' ' + avn(hy - r * 0.12) +
      '" stroke="' + sh + '" stroke-width="' + avn(r * 0.07) + '" fill="none" stroke-linecap="round" opacity=".5"/>';
    s += '<path d="M' + avn(cx - r * 0.64) + ' ' + avn(hy - r * 0.8) + ' C' + avn(cx - r * 0.82) + ' ' + avn(hy - r * 0.58) + ' ' + avn(cx - r * 0.9) + ' ' + avn(hy - r * 0.44) + ' ' + avn(cx - r * 0.9) + ' ' + avn(hy - r * 0.3) +
      '" stroke="' + sh + '" stroke-width="' + avn(r * 0.07) + '" fill="none" stroke-linecap="round" opacity=".45"/>';
    // 귀 앞으로 흘러내린 옆머리 — 끝은 뾰족하게
    s += '<path d="M' + avn(cx - r * 0.98) + ' ' + avn(hy - r * 0.12) +
      ' C' + avn(cx - r * 1.12) + ' ' + avn(hy + r * 0.24) + ' ' + avn(cx - r * 1.06) + ' ' + avn(hy + r * 0.5) + ' ' + avn(cx - r * 0.9) + ' ' + avn(hy + r * 0.76) +
      ' L' + avn(cx - r * 0.78) + ' ' + avn(hy + r * 0.46) +
      ' L' + avn(cx - r * 0.72) + ' ' + avn(hy + r * 0.4) +
      ' C' + avn(cx - r * 0.8) + ' ' + avn(hy + r * 0.16) + ' ' + avn(cx - r * 0.86) + ' ' + avn(hy + r * 0.02) + ' ' + avn(cx - r * 0.84) + ' ' + avn(hy - r * 0.12) + ' Z" fill="' + col + '"/>';
    s += '<path d="M' + avn(cx + r * 0.98) + ' ' + avn(hy - r * 0.12) +
      ' C' + avn(cx + r * 1.12) + ' ' + avn(hy + r * 0.24) + ' ' + avn(cx + r * 1.06) + ' ' + avn(hy + r * 0.5) + ' ' + avn(cx + r * 0.9) + ' ' + avn(hy + r * 0.76) +
      ' L' + avn(cx + r * 0.78) + ' ' + avn(hy + r * 0.46) +
      ' L' + avn(cx + r * 0.72) + ' ' + avn(hy + r * 0.4) +
      ' C' + avn(cx + r * 0.8) + ' ' + avn(hy + r * 0.16) + ' ' + avn(cx + r * 0.86) + ' ' + avn(hy + r * 0.02) + ' ' + avn(cx + r * 0.84) + ' ' + avn(hy - r * 0.12) + ' Z" fill="' + col + '"/>';
    s += '<path d="M' + avn(cx - r * 0.5) + ' ' + avn(hy - r * 1.02) + ' C' + avn(cx - r * 0.1) + ' ' + avn(hy - r * 0.9) + ' ' + avn(cx + r * 0.4) + ' ' + avn(hy - r * 0.92) + ' ' + avn(cx + r * 0.72) + ' ' + avn(hy - r * 0.72) +
      '" stroke="' + hi + '" stroke-width="' + avn(r * 0.07) + '" fill="none" stroke-linecap="round" opacity=".26"/>'
  } else if (a.hair === 'bob') {
    s += avHairShell(cx, hy, r, col, 0.82, 0.54, 1.7);
    // 턱선에서 둥글게 끝나는 옆머리
    s += '<path d="M' + avn(cx - r * 0.98) + ' ' + avn(hy - r * 0.2) +
      ' C' + avn(cx - r * 1.16) + ' ' + avn(hy + r * 0.24) + ' ' + avn(cx - r * 1.12) + ' ' + avn(hy + r * 0.66) + ' ' + avn(cx - r * 0.86) + ' ' + avn(hy + r * 0.9) +
      ' Q' + avn(cx - r * 0.66) + ' ' + avn(hy + r * 1.0) + ' ' + avn(cx - r * 0.62) + ' ' + avn(hy + r * 0.8) +
      ' C' + avn(cx - r * 0.78) + ' ' + avn(hy + r * 0.5) + ' ' + avn(cx - r * 0.84) + ' ' + avn(hy + r * 0.1) + ' ' + avn(cx - r * 0.8) + ' ' + avn(hy - r * 0.2) + ' Z" fill="' + col + '"/>';
    s += '<path d="M' + avn(cx + r * 0.98) + ' ' + avn(hy - r * 0.2) +
      ' C' + avn(cx + r * 1.16) + ' ' + avn(hy + r * 0.24) + ' ' + avn(cx + r * 1.12) + ' ' + avn(hy + r * 0.66) + ' ' + avn(cx + r * 0.86) + ' ' + avn(hy + r * 0.9) +
      ' Q' + avn(cx + r * 0.66) + ' ' + avn(hy + r * 1.0) + ' ' + avn(cx + r * 0.62) + ' ' + avn(hy + r * 0.8) +
      ' C' + avn(cx + r * 0.78) + ' ' + avn(hy + r * 0.5) + ' ' + avn(cx + r * 0.84) + ' ' + avn(hy + r * 0.1) + ' ' + avn(cx + r * 0.8) + ' ' + avn(hy - r * 0.2) + ' Z" fill="' + col + '"/>';
    // 가지런한 앞머리
    s += '<path d="M' + avn(cx - r * 0.97) + ' ' + avn(hy - r * 0.16) +
      ' C' + avn(cx - r * 0.9) + ' ' + avn(hy - r * 0.7) + ' ' + avn(cx - r * 0.3) + ' ' + avn(hy - r * 0.98) + ' ' + avn(cx + r * 0.2) + ' ' + avn(hy - r * 0.96) +
      ' C' + avn(cx + r * 0.76) + ' ' + avn(hy - r * 0.94) + ' ' + avn(cx + r * 0.97) + ' ' + avn(hy - r * 0.6) + ' ' + avn(cx + r * 0.97) + ' ' + avn(hy - r * 0.16) +
      ' Q' + avn(cx + r * 0.52) + ' ' + avn(hy - r * 0.46) + ' ' + avn(cx) + ' ' + avn(hy - r * 0.44) +
      ' Q' + avn(cx - r * 0.52) + ' ' + avn(hy - r * 0.46) + ' ' + avn(cx - r * 0.97) + ' ' + avn(hy - r * 0.16) + ' Z" fill="' + col + '"/>';
  } else if (a.hair === 'bun') {
    s += avHairShell(cx, hy, r, col, 0.22, 0.74, 1.2);
    // 옆 가르마 — 한쪽으로 넘긴 결
    s += '<path d="M' + avn(cx - r * 0.36) + ' ' + avn(hy - r * 1.24) +
      ' C' + avn(cx - r * 0.72) + ' ' + avn(hy - r * 0.9) + ' ' + avn(cx - r * 0.94) + ' ' + avn(hy - r * 0.5) + ' ' + avn(cx - r * 0.9) + ' ' + avn(hy - r * 0.06) +
      ' C' + avn(cx - r * 0.55) + ' ' + avn(hy - r * 0.44) + ' ' + avn(cx - r * 0.3) + ' ' + avn(hy - r * 0.82) + ' ' + avn(cx - r * 0.24) + ' ' + avn(hy - r * 1.18) + ' Z" fill="' + col + '"/>';
    s += '<path d="M' + avn(cx - r * 0.36) + ' ' + avn(hy - r * 1.22) +
      ' C' + avn(cx - r * 0.1) + ' ' + avn(hy - r * 0.94) + ' ' + avn(cx + r * 0.5) + ' ' + avn(hy - r * 0.9) + ' ' + avn(cx + r * 0.8) + ' ' + avn(hy - r * 0.56) + ' Z" fill="' + sh + '"/>';
    // 귀 앞 잔머리
    s += '<path d="M' + avn(cx - r * 0.94) + ' ' + avn(hy - r * 0.24) + ' L' + avn(cx - r * 0.88) + ' ' + avn(hy + r * 0.3) +
      ' Q' + avn(cx - r * 0.8) + ' ' + avn(hy + r * 0.38) + ' ' + avn(cx - r * 0.74) + ' ' + avn(hy + r * 0.26) +
      ' L' + avn(cx - r * 0.82) + ' ' + avn(hy - r * 0.24) + ' Z" fill="' + col + '"/>';
    s += '<path d="M' + avn(cx + r * 0.94) + ' ' + avn(hy - r * 0.24) + ' L' + avn(cx + r * 0.88) + ' ' + avn(hy + r * 0.3) +
      ' Q' + avn(cx + r * 0.8) + ' ' + avn(hy + r * 0.38) + ' ' + avn(cx + r * 0.74) + ' ' + avn(hy + r * 0.26) +
      ' L' + avn(cx + r * 0.82) + ' ' + avn(hy - r * 0.24) + ' Z" fill="' + col + '"/>';
    s += '<path d="M' + avn(cx + r * 0.1) + ' ' + avn(hy - r * 1.2) + ' C' + avn(cx + r * 0.45) + ' ' + avn(hy - r * 0.98) + ' ' + avn(cx + r * 0.72) + ' ' + avn(hy - r * 0.74) + ' ' + avn(cx + r * 0.86) + ' ' + avn(hy - r * 0.5) +
      '" stroke="' + hi + '" stroke-width="' + avn(r * 0.07) + '" fill="none" stroke-linecap="round" opacity=".26"/>';
  } else if (a.hair === 'spiky') {
    s += avHairShell(cx, hy, r, col, 0.3, 0.84, 1.3);
    // 정수리 스파이크 — 위로 뾰족하게 솟은 결
    s += '<path d="M' + avn(cx - r * 0.86) + ' ' + avn(hy - r * 0.9) +
      ' L' + avn(cx - r * 0.72) + ' ' + avn(hy - r * 1.5) +
      ' L' + avn(cx - r * 0.46) + ' ' + avn(hy - r * 1.08) +
      ' L' + avn(cx - r * 0.18) + ' ' + avn(hy - r * 1.62) +
      ' L' + avn(cx + r * 0.06) + ' ' + avn(hy - r * 1.14) +
      ' L' + avn(cx + r * 0.34) + ' ' + avn(hy - r * 1.56) +
      ' L' + avn(cx + r * 0.56) + ' ' + avn(hy - r * 1.08) +
      ' L' + avn(cx + r * 0.8) + ' ' + avn(hy - r * 1.44) +
      ' L' + avn(cx + r * 0.86) + ' ' + avn(hy - r * 0.9) + ' Z" fill="' + col + '"/>';
    // 삐죽삐죽 앞머리 — 이마로 뾰족하게 내려오는 결
    s += '<path d="M' + avn(cx - r * 0.99) + ' ' + avn(hy - r * 0.86) +
      ' L' + avn(cx - r * 0.82) + ' ' + avn(hy - r * 0.38) +
      ' L' + avn(cx - r * 0.62) + ' ' + avn(hy - r * 0.88) +
      ' L' + avn(cx - r * 0.4) + ' ' + avn(hy - r * 0.34) +
      ' L' + avn(cx - r * 0.18) + ' ' + avn(hy - r * 0.88) +
      ' L' + avn(cx + r * 0.04) + ' ' + avn(hy - r * 0.36) +
      ' L' + avn(cx + r * 0.26) + ' ' + avn(hy - r * 0.88) +
      ' L' + avn(cx + r * 0.48) + ' ' + avn(hy - r * 0.34) +
      ' L' + avn(cx + r * 0.7) + ' ' + avn(hy - r * 0.86) +
      ' L' + avn(cx + r * 0.88) + ' ' + avn(hy - r * 0.4) +
      ' L' + avn(cx + r * 0.99) + ' ' + avn(hy - r * 0.86) + ' Z" fill="' + col + '"/>';
    // 정수리 결
    s += '<path d="M' + avn(cx - r * 0.3) + ' ' + avn(hy - r * 1.0) + ' C' + avn(cx + r * 0.1) + ' ' + avn(hy - r * 0.92) + ' ' + avn(cx + r * 0.5) + ' ' + avn(hy - r * 0.9) + ' ' + avn(cx + r * 0.8) + ' ' + avn(hy - r * 0.66) +
      '" stroke="' + hi + '" stroke-width="' + avn(r * 0.07) + '" fill="none" stroke-linecap="round" opacity=".26"/>';
  } else if (a.hair === 'curly') {
    s += avHairShell(cx, hy, r, col, 0.36, 0.72, 1.1);
    // 곱슬곱슬 — 동그란 컬을 둥글게
    [[-0.84, -0.6, 0.29], [-0.56, -0.98, 0.27], [-0.12, -1.14, 0.3], [0.36, -1.08, 0.27],
      [0.76, -0.84, 0.29], [0.98, -0.38, 0.25], [-0.98, -0.16, 0.24], [0.98, -0.1, 0.23],
      [-0.34, -0.62, 0.22], [0.3, -0.66, 0.22]].forEach(function (p) {
      s += '<circle cx="' + avn(cx + p[0] * r) + '" cy="' + avn(hy + p[1] * r) + '" r="' + avn(r * p[2]) + '" fill="' + col + '"/>';
    });
    s += '<path d="M' + avn(cx - r * 0.04) + ' ' + avn(hy - r * 0.96) + ' q' + avn(r * 0.3) + ' ' + avn(r * 0.16) + ' ' + avn(r * 0.1) + ' ' + avn(r * 0.34) +
      '" stroke="' + sh + '" stroke-width="' + avn(r * 0.06) + '" fill="none" stroke-linecap="round" opacity=".45"/>';
  } else if (a.hair === 'pony') {
    s += avHairShell(cx, hy, r, col, 0.3, 0.66, 1.2);
    // 옆으로 넘긴 앞머리
    s += '<path d="M' + avn(cx - r * 0.96) + ' ' + avn(hy - r * 0.2) +
      ' C' + avn(cx - r * 0.9) + ' ' + avn(hy - r * 0.74) + ' ' + avn(cx - r * 0.2) + ' ' + avn(hy - r * 0.98) + ' ' + avn(cx + r * 0.36) + ' ' + avn(hy - r * 0.9) +
      ' C' + avn(cx + r * 0.82) + ' ' + avn(hy - r * 0.84) + ' ' + avn(cx + r * 0.97) + ' ' + avn(hy - r * 0.54) + ' ' + avn(cx + r * 0.96) + ' ' + avn(hy - r * 0.2) +
      ' C' + avn(cx + r * 0.66) + ' ' + avn(hy - r * 0.54) + ' ' + avn(cx + r * 0.2) + ' ' + avn(hy - r * 0.62) + ' ' + avn(cx - r * 0.16) + ' ' + avn(hy - r * 0.5) +
      ' C' + avn(cx - r * 0.5) + ' ' + avn(hy - r * 0.38) + ' ' + avn(cx - r * 0.78) + ' ' + avn(hy - r * 0.42) + ' ' + avn(cx - r * 0.96) + ' ' + avn(hy - r * 0.2) + ' Z" fill="' + col + '"/>';
    // 묶은 머리끈
    s += '<ellipse cx="' + avn(cx + r * 0.62) + '" cy="' + avn(hy - r * 1.02) + '" rx="' + avn(r * 0.16) + '" ry="' + avn(r * 0.11) +
      '" fill="#f26d8d" transform="rotate(-24 ' + avn(cx + r * 0.62) + ' ' + avn(hy - r * 1.02) + ')"/>';
    s += '<path d="M' + avn(cx - r * 0.3) + ' ' + avn(hy - r * 1.02) + ' C' + avn(cx + r * 0.1) + ' ' + avn(hy - r * 0.94) + ' ' + avn(cx + r * 0.42) + ' ' + avn(hy - r * 0.92) + ' ' + avn(cx + r * 0.7) + ' ' + avn(hy - r * 0.7) +
      '" stroke="' + hi + '" stroke-width="' + avn(r * 0.07) + '" fill="none" stroke-linecap="round" opacity=".26"/>';
  } else if (a.hair === 'mohawk') {
    /* 옆머리는 밀어낸 모히칸 — 가운데 볏만 시원하게 솟는다 */
    // 민 머리 — 두피에 옅게 남은 잔털 틴트
    s += '<g opacity=".18">' + avHairCap(cx, hy, r, col, 1.02, 0.66, 0.04) + '</g>';
    // 귀 앞 잔털
    s += '<path d="M' + avn(cx - r * 0.95) + ' ' + avn(hy + r * 0.06) + ' L' + avn(cx - r * 0.9) + ' ' + avn(hy + r * 0.24) + '" stroke="' + col + '" stroke-width="' + avn(r * 0.05) + '" stroke-linecap="round" opacity=".3"/>';
    s += '<path d="M' + avn(cx + r * 0.95) + ' ' + avn(hy + r * 0.06) + ' L' + avn(cx + r * 0.9) + ' ' + avn(hy + r * 0.24) + '" stroke="' + col + '" stroke-width="' + avn(r * 0.05) + '" stroke-linecap="round" opacity=".3"/>';
    // 볏 — 가운데만 다섯 갈래로 뾰족하게 솟은 모히칸
    s += '<path d="M' + avn(cx - r * 0.42) + ' ' + avn(hy - r * 0.9) +
      ' C' + avn(cx - r * 0.46) + ' ' + avn(hy - r * 1.06) + ' ' + avn(cx - r * 0.45) + ' ' + avn(hy - r * 1.2) + ' ' + avn(cx - r * 0.4) + ' ' + avn(hy - r * 1.3) +
      ' L' + avn(cx - r * 0.3) + ' ' + avn(hy - r * 1.12) +
      ' L' + avn(cx - r * 0.2) + ' ' + avn(hy - r * 1.42) +
      ' L' + avn(cx - r * 0.1) + ' ' + avn(hy - r * 1.16) +
      ' L' + avn(cx + r * 0.02) + ' ' + avn(hy - r * 1.66) +
      ' L' + avn(cx + r * 0.12) + ' ' + avn(hy - r * 1.18) +
      ' L' + avn(cx + r * 0.24) + ' ' + avn(hy - r * 1.44) +
      ' L' + avn(cx + r * 0.32) + ' ' + avn(hy - r * 1.12) +
      ' L' + avn(cx + r * 0.42) + ' ' + avn(hy - r * 1.3) +
      ' C' + avn(cx + r * 0.46) + ' ' + avn(hy - r * 1.18) + ' ' + avn(cx + r * 0.46) + ' ' + avn(hy - r * 1.02) + ' ' + avn(cx + r * 0.4) + ' ' + avn(hy - r * 0.9) + ' Z" fill="' + col + '"/>';
    // 볏 밑동의 그늘 — 두피에 붙은 느낌
    s += '<path d="M' + avn(cx - r * 0.36) + ' ' + avn(hy - r * 0.92) + ' Q' + avn(cx) + ' ' + avn(hy - r * 1.04) + ' ' + avn(cx + r * 0.36) + ' ' + avn(hy - r * 0.92) + '" stroke="' + sh + '" stroke-width="' + avn(r * 0.09) + '" fill="none" stroke-linecap="round" opacity=".45"/>';
    // 볏의 광택
    s += '<path d="M' + avn(cx - r * 0.16) + ' ' + avn(hy - r * 1.02) + ' L' + avn(cx - r * 0.06) + ' ' + avn(hy - r * 1.44) + '" stroke="' + hi + '" stroke-width="' + avn(r * 0.07) + '" fill="none" stroke-linecap="round" opacity=".35"/>'
  } else if (a.hair === 'dread') {
    /* 굵은 드레드록 가닥이 정수리에서 이마와 볼 옆으로 늘어진다 */
    // 가닥 사이로 살결이 보이도록, 매끈한 덩어리 없이 밧줄만 세운다
    [[-1.04, 0.72, 0.2], [-0.74, -0.3, 0.2], [-0.42, -0.42, 0.21], [-0.08, -0.48, 0.21],
      [0.26, -0.46, 0.21], [0.58, -0.38, 0.2], [0.88, 0.02, 0.2], [1.08, 0.62, 0.19]].forEach(function (p) {
      const x0 = cx + p[0] * r * 0.6;
      const x1 = cx + p[0] * r;
      const y1 = hy + p[1] * r;
      const top = hy - r * (Math.abs(p[0]) > 0.9 ? 0.86 : 1.02);
      s += avHairStrand(x0, top, cx + p[0] * r * 0.92, hy - r * 0.5, x1, y1, r * p[2], col, 1);
      s += avHairStrand(x0, top + r * 0.04, cx + p[0] * r * 0.92, hy - r * 0.5, x1, y1, r * p[2] * 0.24, hi, 0.28);
      // 꼬인 결 — 가닥을 가로지르는 짧은 선
      [0.36, 0.62, 0.84].forEach(function (t) {
        const px = x0 + (x1 - x0) * t;
        const py = top + (y1 - top) * t;
        s += '<path d="M' + avn(px - r * 0.055) + ' ' + avn(py) + ' L' + avn(px + r * 0.055) + ' ' + avn(py + r * 0.05) +
          '" stroke="' + sh + '" stroke-width="' + avn(r * 0.045) + '" stroke-linecap="round" opacity=".45"/>';
      });
    });
    // 귀 앞으로 늘어진 긴 밧줄 가닥
    [[-1.12, 1.14, 0.21], [1.12, 1.14, 0.21], [-1.26, 0.74, 0.18], [1.26, 0.74, 0.18]].forEach(function (p) {
      const sd = p[0] < 0 ? -1 : 1;
      s += avHairStrand(cx + sd * r * 0.84, hy - r * 0.24, cx + sd * r * 1.16, hy + r * 0.46, cx + p[0] * r, hy + p[1] * r, r * p[2], col, 1);
      s += avHairStrand(cx + sd * r * 0.84, hy - r * 0.2, cx + sd * r * 1.16, hy + r * 0.46, cx + p[0] * r, hy + p[1] * r, r * p[2] * 0.24, hi, 0.24);
    });
    // 가닥을 묶은 구슬
    s += '<ellipse cx="' + avn(cx - r * 1.06) + '" cy="' + avn(hy + r * 0.46) + '" rx="' + avn(r * 0.095) + '" ry="' + avn(r * 0.07) + '" fill="#e0a86a"/>';
    s += '<ellipse cx="' + avn(cx + r * 1.06) + '" cy="' + avn(hy + r * 0.74) + '" rx="' + avn(r * 0.09) + '" ry="' + avn(r * 0.065) + '" fill="#78cfc4"/>'
  } else if (a.hair === 'perm') {
    /* 몽글몽글 풍성하게 부푼 볼륨 펌 */
    s += avHairShell(cx, hy, r, col, 0.62, 0.5, 1.5);
    // 머리보다 넓게 부풀어 오른 컬 덩어리
    [[-1.0, -0.66, 0.27], [-1.14, -0.22, 0.26], [-1.08, 0.26, 0.24], [-0.84, -1.04, 0.27], [-0.42, -1.22, 0.27],
      [0.04, -1.28, 0.27], [0.5, -1.2, 0.27], [0.86, -1.02, 0.27], [1.12, -0.2, 0.26], [1.06, 0.28, 0.24],
      [-0.66, -0.42, 0.22], [0.66, -0.42, 0.22]].forEach(function (p) {
      s += '<circle cx="' + avn(cx + p[0] * r) + '" cy="' + avn(hy + p[1] * r) + '" r="' + avn(r * p[2]) + '" fill="' + col + '"/>';
    });
    // 이마 위 둥근 앞머리 컬
    [[-0.6, -0.5, 0.23], [-0.2, -0.56, 0.24], [0.22, -0.54, 0.24], [0.62, -0.48, 0.22]].forEach(function (p) {
      s += '<circle cx="' + avn(cx + p[0] * r) + '" cy="' + avn(hy + p[1] * r) + '" r="' + avn(r * p[2]) + '" fill="' + col + '"/>';
    });
    // 컬의 결 — 몽글몽글한 소용돌이
    s += '<path d="M' + avn(cx - r * 1.08) + ' ' + avn(hy - r * 0.44) + ' q' + avn(r * 0.16) + ' ' + avn(r * 0.16) + ' ' + avn(r * 0.02) + ' ' + avn(r * 0.32) + '" stroke="' + sh + '" stroke-width="' + avn(r * 0.055) + '" fill="none" stroke-linecap="round" opacity=".5"/>';
    s += '<path d="M' + avn(cx + r * 1.06) + ' ' + avn(hy - r * 0.4) + ' q' + avn(-r * 0.16) + ' ' + avn(r * 0.16) + ' ' + avn(-r * 0.02) + ' ' + avn(r * 0.32) + '" stroke="' + sh + '" stroke-width="' + avn(r * 0.055) + '" fill="none" stroke-linecap="round" opacity=".5"/>';
    s += '<path d="M' + avn(cx - r * 0.3) + ' ' + avn(hy - r * 1.12) + ' q' + avn(r * 0.2) + ' ' + avn(-r * 0.1) + ' ' + avn(r * 0.36) + ' ' + avn(r * 0.04) + '" stroke="' + hi + '" stroke-width="' + avn(r * 0.06) + '" fill="none" stroke-linecap="round" opacity=".3"/>';
    s += '<path d="M' + avn(cx + r * 0.82) + ' ' + avn(hy - r * 0.86) + ' q' + avn(r * 0.16) + ' ' + avn(r * 0.14) + ' ' + avn(r * 0.1) + ' ' + avn(r * 0.3) + '" stroke="' + hi + '" stroke-width="' + avn(r * 0.06) + '" fill="none" stroke-linecap="round" opacity=".3"/>';
  } else if (a.hair === 'twoblock') {
    /* 투블럭 · 댄디 — 옆은 짧게, 윗머리는 반듯한 앞머리로 덮는다 */
    s += avHairCap(cx, hy, r, col, 1.05, 0.5, 0.06);
    // 윗머리 — 옆으로 살짝 넘치는 반듯한 덩어리
    s += '<path d="M' + avn(cx - r * 1.05) + ' ' + avn(hy - r * 0.36) +
      ' C' + avn(cx - r * 1.09) + ' ' + avn(hy - r * 0.96) + ' ' + avn(cx - r * 0.62) + ' ' + avn(hy - r * 1.24) + ' ' + avn(cx) + ' ' + avn(hy - r * 1.24) +
      ' C' + avn(cx + r * 0.62) + ' ' + avn(hy - r * 1.24) + ' ' + avn(cx + r * 1.09) + ' ' + avn(hy - r * 0.96) + ' ' + avn(cx + r * 1.05) + ' ' + avn(hy - r * 0.36) +
      ' L' + avn(cx + r * 0.9) + ' ' + avn(hy - r * 0.44) +
      ' C' + avn(cx + r * 0.56) + ' ' + avn(hy - r * 0.52) + ' ' + avn(cx + r * 0.2) + ' ' + avn(hy - r * 0.48) + ' ' + avn(cx) + ' ' + avn(hy - r * 0.48) +
      ' C' + avn(cx - r * 0.2) + ' ' + avn(hy - r * 0.48) + ' ' + avn(cx - r * 0.56) + ' ' + avn(hy - r * 0.52) + ' ' + avn(cx - r * 0.9) + ' ' + avn(hy - r * 0.44) + ' Z" fill="' + col + '"/>';
    // 투블럭 경계 — 귀 위에서 반듯하게 끊기는 선
    s += '<path d="M' + avn(cx - r * 1.04) + ' ' + avn(hy - r * 0.34) + ' L' + avn(cx - r * 0.84) + ' ' + avn(hy - r * 0.48) + '" stroke="' + avShade(col, 0.45) + '" stroke-width="' + avn(r * 0.06) + '" stroke-linecap="round" opacity=".55"/>';
    s += '<path d="M' + avn(cx + r * 1.04) + ' ' + avn(hy - r * 0.34) + ' L' + avn(cx + r * 0.84) + ' ' + avn(hy - r * 0.48) + '" stroke="' + avShade(col, 0.45) + '" stroke-width="' + avn(r * 0.06) + '" stroke-linecap="round" opacity=".55"/>';
    // 앞머리 결
    s += '<path d="M' + avn(cx - r * 0.4) + ' ' + avn(hy - r * 1.14) + ' C' + avn(cx - r * 0.34) + ' ' + avn(hy - r * 0.92) + ' ' + avn(cx - r * 0.3) + ' ' + avn(hy - r * 0.7) + ' ' + avn(cx - r * 0.28) + ' ' + avn(hy - r * 0.5) + '" stroke="' + hi + '" stroke-width="' + avn(r * 0.055) + '" fill="none" stroke-linecap="round" opacity=".28"/>';
    s += '<path d="M' + avn(cx + r * 0.4) + ' ' + avn(hy - r * 1.14) + ' C' + avn(cx + r * 0.44) + ' ' + avn(hy - r * 0.92) + ' ' + avn(cx + r * 0.46) + ' ' + avn(hy - r * 0.7) + ' ' + avn(cx + r * 0.46) + ' ' + avn(hy - r * 0.5) + '" stroke="' + hi + '" stroke-width="' + avn(r * 0.055) + '" fill="none" stroke-linecap="round" opacity=".28"/>'
  } else if (a.hair === 'part') {
    /* 6:4 가르마 — 한쪽으로 크게 넘긴 앞머리 */
    s += avHairCap(cx, hy, r, col, 1.06, 0.52, 0.26);
    // 큰 쪽 — 오른쪽으로 크게 넘긴 앞머리
    s += '<path d="M' + avn(cx + r * 0.18) + ' ' + avn(hy - r * 1.16) +
      ' C' + avn(cx + r * 0.5) + ' ' + avn(hy - r * 1.14) + ' ' + avn(cx + r * 0.94) + ' ' + avn(hy - r * 0.88) + ' ' + avn(cx + r * 0.98) + ' ' + avn(hy - r * 0.34) +
      ' L' + avn(cx + r * 0.86) + ' ' + avn(hy - r * 0.36) +
      ' C' + avn(cx + r * 0.82) + ' ' + avn(hy - r * 0.6) + ' ' + avn(cx + r * 0.56) + ' ' + avn(hy - r * 0.76) + ' ' + avn(cx + r * 0.34) + ' ' + avn(hy - r * 0.7) +
      ' C' + avn(cx + r * 0.28) + ' ' + avn(hy - r * 0.9) + ' ' + avn(cx + r * 0.23) + ' ' + avn(hy - r * 1.04) + ' ' + avn(cx + r * 0.18) + ' ' + avn(hy - r * 1.16) + ' Z" fill="' + col + '"/>';
    // 작은 쪽 — 가르마에서 왼쪽으로 흐르는 결
    s += '<path d="M' + avn(cx + r * 0.14) + ' ' + avn(hy - r * 1.14) +
      ' C' + avn(cx - r * 0.1) + ' ' + avn(hy - r * 0.98) + ' ' + avn(cx - r * 0.58) + ' ' + avn(hy - r * 0.88) + ' ' + avn(cx - r * 0.86) + ' ' + avn(hy - r * 0.54) +
      ' L' + avn(cx - r * 0.88) + ' ' + avn(hy - r * 0.3) +
      ' C' + avn(cx - r * 0.86) + ' ' + avn(hy - r * 0.56) + ' ' + avn(cx - r * 0.48) + ' ' + avn(hy - r * 0.68) + ' ' + avn(cx - r * 0.1) + ' ' + avn(hy - r * 0.62) +
      ' C' + avn(cx + r * 0.02) + ' ' + avn(hy - r * 0.86) + ' ' + avn(cx + r * 0.1) + ' ' + avn(hy - r * 1.02) + ' ' + avn(cx + r * 0.14) + ' ' + avn(hy - r * 1.14) + ' Z" fill="' + col + '"/>';
    // 가르마 선 — 살결이 드러나는 가는 틈
    s += '<path d="M' + avn(cx + r * 0.21) + ' ' + avn(hy - r * 1.12) + ' L' + avn(cx + r * 0.15) + ' ' + avn(hy - r * 0.58) + '" stroke="' + sk.base + '" stroke-width="' + avn(r * 0.055) + '" stroke-linecap="round"/>';
    // 넘긴 결의 광택과 그늘
    s += '<path d="M' + avn(cx + r * 0.42) + ' ' + avn(hy - r * 0.98) + ' C' + avn(cx + r * 0.72) + ' ' + avn(hy - r * 0.82) + ' ' + avn(cx + r * 0.86) + ' ' + avn(hy - r * 0.62) + ' ' + avn(cx + r * 0.88) + ' ' + avn(hy - r * 0.44) + '" stroke="' + hi + '" stroke-width="' + avn(r * 0.07) + '" fill="none" stroke-linecap="round" opacity=".3"/>';
    s += '<path d="M' + avn(cx - r * 0.42) + ' ' + avn(hy - r * 0.92) + ' C' + avn(cx - r * 0.66) + ' ' + avn(hy - r * 0.8) + ' ' + avn(cx - r * 0.8) + ' ' + avn(hy - r * 0.58) + ' ' + avn(cx - r * 0.84) + ' ' + avn(hy - r * 0.34) + '" stroke="' + sh + '" stroke-width="' + avn(r * 0.055) + '" fill="none" stroke-linecap="round" opacity=".4"/>'
  } else if (a.hair === 'pomade') {
    /* 올백 · 포마드 — 이마를 드러내고 위로 매끈하게 넘긴 스타일 */
    s += '<path d="M' + avn(cx - r * 1.02) + ' ' + avn(hy - r * 0.1) +
      ' C' + avn(cx - r * 1.06) + ' ' + avn(hy - r * 0.86) + ' ' + avn(cx - r * 0.56) + ' ' + avn(hy - r * 1.34) + ' ' + avn(cx + r * 0.04) + ' ' + avn(hy - r * 1.34) +
      ' C' + avn(cx + r * 0.6) + ' ' + avn(hy - r * 1.34) + ' ' + avn(cx + r * 1.06) + ' ' + avn(hy - r * 0.86) + ' ' + avn(cx + r * 1.02) + ' ' + avn(hy - r * 0.1) +
      ' L' + avn(cx + r * 0.96) + ' ' + avn(hy - r * 0.14) +
      ' C' + avn(cx + r * 0.9) + ' ' + avn(hy - r * 0.44) + ' ' + avn(cx + r * 0.86) + ' ' + avn(hy - r * 0.6) + ' ' + avn(cx + r * 0.66) + ' ' + avn(hy - r * 0.72) +
      ' C' + avn(cx + r * 0.44) + ' ' + avn(hy - r * 0.84) + ' ' + avn(cx - r * 0.02) + ' ' + avn(hy - r * 0.86) + ' ' + avn(cx - r * 0.36) + ' ' + avn(hy - r * 0.78) +
      ' C' + avn(cx - r * 0.68) + ' ' + avn(hy - r * 0.7) + ' ' + avn(cx - r * 0.86) + ' ' + avn(hy - r * 0.56) + ' ' + avn(cx - r * 0.94) + ' ' + avn(hy - r * 0.3) + ' Z" fill="' + col + '"/>';
    // 빗질한 결 — 뒤통수로 흐르는 선
    [[-0.68, -0.66, -0.5, -1.16], [-0.26, -0.78, -0.14, -1.24], [0.24, -0.78, 0.34, -1.22], [0.66, -0.66, 0.76, -1.12]].forEach(function (p) {
      s += '<path d="M' + avn(cx + r * p[0]) + ' ' + avn(hy + r * p[1]) + ' Q' + avn(cx + r * (p[0] + p[2]) / 2) + ' ' + avn(hy + r * ((p[1] + p[3]) / 2) - r * 0.05) + ' ' + avn(cx + r * p[2]) + ' ' + avn(hy + r * p[3]) + '" stroke="' + sh + '" stroke-width="' + avn(r * 0.045) + '" fill="none" stroke-linecap="round" opacity=".4"/>';
    });
    // 광택 — 매끈하게 넘긴 윤
    s += '<path d="M' + avn(cx - r * 0.62) + ' ' + avn(hy - r * 1.06) + ' C' + avn(cx - r * 0.24) + ' ' + avn(hy - r * 1.2) + ' ' + avn(cx + r * 0.26) + ' ' + avn(hy - r * 1.18) + ' ' + avn(cx + r * 0.6) + ' ' + avn(hy - r * 1.02) + '" stroke="' + hi + '" stroke-width="' + avn(r * 0.07) + '" fill="none" stroke-linecap="round" opacity=".26"/>';
    // 헤어라인 결 — 이마 위로 넘긴 잔머리
    s += '<path d="M' + avn(cx - r * 0.5) + ' ' + avn(hy - r * 0.78) + ' C' + avn(cx - r * 0.2) + ' ' + avn(hy - r * 0.84) + ' ' + avn(cx + r * 0.2) + ' ' + avn(hy - r * 0.84) + ' ' + avn(cx + r * 0.5) + ' ' + avn(hy - r * 0.76) + '" stroke="' + sh + '" stroke-width="' + avn(r * 0.05) + '" fill="none" stroke-linecap="round" opacity=".35"/>';
  } else if (a.hair === 'buzz') {
    /* 반삭 — 아주 짧고 깔끔하게 머리에 붙는 버즈컷 */
    s += avHairCap(cx, hy, r, col, 1.05, 0.52, 0.02);
    // 잔털 질감 — 짧은 머리의 결
    [[-0.66, -0.72], [-0.36, -0.84], [-0.04, -0.9], [0.34, -0.86], [0.66, -0.7],
      [-0.88, -0.34], [-0.9, -0.1], [0.88, -0.34], [0.9, -0.1], [-0.8, -0.52], [0.8, -0.52],
      [-0.5, -0.5], [0.5, -0.5], [-0.18, -0.56], [0.2, -0.54], [-0.3, -0.24], [0.32, -0.26]].forEach(function (p) {
      s += '<circle cx="' + avn(cx + p[0] * r) + '" cy="' + avn(hy + p[1] * r) + '" r="' + avn(r * 0.036) + '" fill="' + hi + '" opacity=".3"/>';
    });
    // 짧은 구레나룻
    s += '<path d="M' + avn(cx - r * 0.96) + ' ' + avn(hy + r * 0.02) + ' L' + avn(cx - r * 0.9) + ' ' + avn(hy + r * 0.26) + '" stroke="' + col + '" stroke-width="' + avn(r * 0.1) + '" stroke-linecap="round"/>';
    s += '<path d="M' + avn(cx + r * 0.96) + ' ' + avn(hy + r * 0.02) + ' L' + avn(cx + r * 0.9) + ' ' + avn(hy + r * 0.26) + '" stroke="' + col + '" stroke-width="' + avn(r * 0.1) + '" stroke-linecap="round"/>'
  } else if (a.hair === 'wave') {
    // wave — 물결 펌
    s += avHairShell(cx, hy, r, col, 0.9, 0.56, 1.8);
    // 옆으로 흐르는 물결 결
    s += '<path d="M' + avn(cx - r * 1.02) + ' ' + avn(hy - r * 0.02) +
      ' C' + avn(cx - r * 1.12) + ' ' + avn(hy + r * 0.4) + ' ' + avn(cx - r * 1.0) + ' ' + avn(hy + r * 0.66) + ' ' + avn(cx - r * 0.9) + ' ' + avn(hy + r * 0.94) +
      '" stroke="' + sh + '" stroke-width="' + avn(r * 0.09) + '" fill="none" stroke-linecap="round" opacity=".55"/>';
    s += '<path d="M' + avn(cx + r * 1.02) + ' ' + avn(hy - r * 0.02) +
      ' C' + avn(cx + r * 1.12) + ' ' + avn(hy + r * 0.4) + ' ' + avn(cx + r * 1.0) + ' ' + avn(hy + r * 0.66) + ' ' + avn(cx + r * 0.9) + ' ' + avn(hy + r * 0.94) +
      '" stroke="' + sh + '" stroke-width="' + avn(r * 0.09) + '" fill="none" stroke-linecap="round" opacity=".55"/>';
    // 부드러운 가르마 앞머리
    s += '<path d="M' + avn(cx - r * 0.94) + ' ' + avn(hy - r * 0.18) +
      ' C' + avn(cx - r * 0.86) + ' ' + avn(hy - r * 0.74) + ' ' + avn(cx - r * 0.24) + ' ' + avn(hy - r * 0.99) + ' ' + avn(cx + r * 0.24) + ' ' + avn(hy - r * 0.96) +
      ' C' + avn(cx + r * 0.8) + ' ' + avn(hy - r * 0.92) + ' ' + avn(cx + r * 0.95) + ' ' + avn(hy - r * 0.58) + ' ' + avn(cx + r * 0.94) + ' ' + avn(hy - r * 0.18) +
      ' C' + avn(cx + r * 0.72) + ' ' + avn(hy - r * 0.5) + ' ' + avn(cx + r * 0.3) + ' ' + avn(hy - r * 0.4) + ' ' + avn(cx - r * 0.02) + ' ' + avn(hy - r * 0.52) +
      ' C' + avn(cx - r * 0.36) + ' ' + avn(hy - r * 0.66) + ' ' + avn(cx - r * 0.7) + ' ' + avn(hy - r * 0.44) + ' ' + avn(cx - r * 0.94) + ' ' + avn(hy - r * 0.18) + ' Z" fill="' + col + '"/>';
  }
  return s;
}

/* ─────────── 눈 종류 ───────────
   크기(rx·ry 비율) · 모양(oval/lens/white) · 눈꼬리 각도(a 내꼬리, b 외꼬리) ·
   반쯤 감은 눈(lid) · 눈썹 기울기(brow)가 눈마다 다르다. */
const AV_EYES = {
  circle: { rx: .175, ry: .205, shape: 'oval',  brow: 0 },
  big:    { rx: .232, ry: .272, shape: 'oval',  brow: -.03 },
  small:  { rx: .124, ry: .145, shape: 'oval',  brow: .03 },
  up:     { rx: .205, ry: .170, shape: 'lens',  a: .12, b: -.62, brow: .11 },
  down:   { rx: .205, ry: .170, shape: 'lens',  a: -.06, b: .58, brow: -.13 },
  thin:   { rx: .228, ry: .098, shape: 'oval',  brow: .05 },
  sleepy: { rx: .196, ry: .166, shape: 'oval',  lid: .56, brow: -.05 },
  wide:   { rx: .190, ry: .205, shape: 'white', brow: -.09 }
};

/* ─────────── 표정 ───────────
   눈·눈썹·입을 크고 선명하게 그려, 무대 위 작은 크기에서도 읽힌다.
   눈 모양은 참여자가 고른 눈 종류를 따르고, 표정은 눈썹과 입으로 만든다.
   성별을 고정하지 않는 톤 유지. */
function avFace(kind, cx, hy, r, eyeKind, sk) {
  const ex = r * 0.42;
  const ey = hy + r * 0.10;
  const erx = r * 0.175, ery = r * 0.21;
  const browY = ey - r * 0.46;
  const my = hy + r * 0.62;
  const LIP = '#8a5a4c';
  const E = AV_EYES[eyeKind] || AV_EYES.circle;
  const skin = sk || AV_SKIN_TONES.peach;
  let s = '';

  /* 눈 — 고른 눈 종류의 크기·모양·각도로 그린다.
     opt.sx/sy: 표정에 따라 조금 더 키우거나 가늘게 */
  const eyeBall = function (x, y, rx, ry, opt) {
    const o = opt || {};
    const rx2 = rx * (E.rx / 0.175) * (o.sx || 1);
    const ry2 = ry * (E.ry / 0.21) * (o.sy || 1);
    const outer = (x < cx ? -1 : 1);
    let e = '';
    if (o.pale) {
      e += '<ellipse cx="' + avn(x) + '" cy="' + avn(y) + '" rx="' + avn(rx2 * 1.08) + '" ry="' + avn(ry2 * 1.08) + '" fill="#ffffff"/>';
    }
    if (E.shape === 'white') {
      e += '<circle cx="' + avn(x) + '" cy="' + avn(y) + '" r="' + avn(ry2) + '" fill="#ffffff" stroke="' + AV_INK + '" stroke-width="' + avn(r * 0.042) + '"/>';
      e += '<circle cx="' + avn(x) + '" cy="' + avn(y + ry2 * 0.08) + '" r="' + avn(ry2 * 0.48) + '" fill="' + AV_INK + '"/>';
      e += '<circle cx="' + avn(x + ry2 * 0.22) + '" cy="' + avn(y - ry2 * 0.22) + '" r="' + avn(r * 0.048) + '" fill="#ffffff"/>';
      return e;
    }
    if (E.shape === 'lens') {
      const xi = x - outer * rx2, xo = x + outer * rx2;
      const yi = y + E.a * ry2, yo = y + E.b * ry2;
      const d = 'M' + avn(xi) + ' ' + avn(yi) +
        ' Q' + avn(x) + ' ' + avn(y - ry2 * 1.5) + ' ' + avn(xo) + ' ' + avn(yo) +
        ' Q' + avn(x) + ' ' + avn(y + ry2 * 0.95) + ' ' + avn(xi) + ' ' + avn(yi) + ' Z';
      e += '<path d="' + d + '" fill="' + AV_INK + '"/>';
      e += '<circle cx="' + avn(x + outer * rx2 * 0.3) + '" cy="' + avn(y - ry2 * 0.2) + '" r="' + avn(r * 0.048) + '" fill="#ffffff"/>';
      e += '<circle cx="' + avn(x - outer * rx2 * 0.34) + '" cy="' + avn(y + ry2 * 0.18) + '" r="' + avn(r * 0.024) + '" fill="#ffffff" opacity=".75"/>';
      return e;
    }
    e += '<ellipse cx="' + avn(x) + '" cy="' + avn(y) + '" rx="' + avn(rx2) + '" ry="' + avn(ry2) + '" fill="' + AV_INK + '"/>';
    /* 반쯤 감은 눈 — 위쪽을 살색으로 덮고 눈꺼풀 선을 긋는다 */
    if (E.lid) {
      const lidY = y - ry2 + ry2 * 2 * E.lid;
      e += '<rect x="' + avn(x - rx2 - 1.4) + '" y="' + avn(y - ry2 - 1.4) + '" width="' + avn(rx2 * 2 + 2.8) +
        '" height="' + avn(lidY - (y - ry2) + 1.4) + '" fill="' + (o.lidCol || skin.base) + '"/>';
      e += '<path d="M' + avn(x - rx2) + ' ' + avn(lidY + 0.2) + ' Q' + avn(x) + ' ' + avn(lidY - ry2 * 0.26) + ' ' + avn(x + rx2) + ' ' + avn(lidY + 0.2) +
        '" stroke="' + AV_INK + '" stroke-width="' + avn(r * 0.055) + '" fill="none" stroke-linecap="round"/>';
    }
    e += '<circle cx="' + avn(x + rx2 * 0.34) + '" cy="' + avn(y - ry2 * 0.42) + '" r="' + avn(r * 0.05) + '" fill="#ffffff"/>';
    e += '<circle cx="' + avn(x - rx2 * 0.3) + '" cy="' + avn(y + ry2 * 0.36) + '" r="' + avn(r * 0.026) + '" fill="#ffffff" opacity=".75"/>';
    return e;
  };
  const brow = function (x, y, tilt, w) {
    const hw = (w || r * 0.225);
    return '<path d="M' + avn(x - hw) + ' ' + avn(y + tilt) + ' Q' + avn(x) + ' ' + avn(y - r * 0.095 + tilt) +
      ' ' + avn(x + hw) + ' ' + avn(y - tilt) + '" stroke="' + AV_INK + '" stroke-width="' + avn(r * 0.095) +
      '" fill="none" stroke-linecap="round" opacity=".92"/>';
  };
  /* 눈 종류에 맞춰 눈썹도 같이 올라가고 내려간다 (extra: 표정에 따른 추가 기울기) */
  const brows = function (dy, extra) {
    const t = (E.brow || 0) * r + (extra || 0);
    const y = browY + (dy || 0);
    return brow(cx - ex, y, t) + brow(cx + ex, y, -t);
  };
  const happyEye = function (x, y) {
    return '<path d="M' + avn(x - r * 0.155) + ' ' + avn(y + r * 0.06) + ' Q' + avn(x) + ' ' + avn(y - r * 0.14) +
      ' ' + avn(x + r * 0.155) + ' ' + avn(y + r * 0.06) + '" stroke="' + AV_INK +
      '" stroke-width="' + avn(r * 0.105) + '" fill="none" stroke-linecap="round"/>';
  };
  const starEye = function (x, y, sc) {
    const k = r * (sc || 0.21);
    return '<path d="M' + avn(x) + ' ' + avn(y - k) +
      ' L' + avn(x + k * 0.32) + ' ' + avn(y - k * 0.32) + ' L' + avn(x + k) + ' ' + avn(y) +
      ' L' + avn(x + k * 0.32) + ' ' + avn(y + k * 0.32) + ' L' + avn(x) + ' ' + avn(y + k) +
      ' L' + avn(x - k * 0.32) + ' ' + avn(y + k * 0.32) + ' L' + avn(x - k) + ' ' + avn(y) +
      ' L' + avn(x - k * 0.32) + ' ' + avn(y - k * 0.32) + ' Z" fill="#fbbf24" stroke="' + AV_INK +
      '" stroke-width="' + avn(r * 0.035) + '" stroke-linejoin="round"/>';
  };
  const blush = '<ellipse cx="' + avn(cx - r * 0.60) + '" cy="' + avn(hy + r * 0.44) + '" rx="' + avn(r * 0.16) +
    '" ry="' + avn(r * 0.09) + '" fill="#f6a9a0" opacity=".34"/>' +
    '<ellipse cx="' + avn(cx + r * 0.60) + '" cy="' + avn(hy + r * 0.44) + '" rx="' + avn(r * 0.16) +
    '" ry="' + avn(r * 0.09) + '" fill="#f6a9a0" opacity=".34"/>';
  const openMouth = function (w, h) {
    return '<path d="M' + avn(cx - w) + ' ' + avn(my - r * 0.05) + ' Q' + avn(cx) + ' ' + avn(my + h) +
      ' ' + avn(cx + w) + ' ' + avn(my - r * 0.05) + ' Z" fill="#a85452"/>' +
      '<path d="M' + avn(cx - w * 0.6) + ' ' + avn(my + h * 0.40) + ' Q' + avn(cx) + ' ' + avn(my + h * 0.74) +
      ' ' + avn(cx + w * 0.6) + ' ' + avn(my + h * 0.40) + ' Z" fill="#e08f8c"/>';
  };
  const sparkle = function (x, y, sc) {
    const k = r * (sc || 0.1);
    return '<path d="M' + avn(x) + ' ' + avn(y - k) + ' l' + avn(k * 0.32) + ' ' + avn(k * 0.68) +
      ' l' + avn(k * 0.68) + ' ' + avn(k * 0.32) + ' l' + avn(-k * 0.68) + ' ' + avn(k * 0.32) +
      ' l' + avn(-k * 0.32) + ' ' + avn(k * 0.68) + ' l' + avn(-k * 0.32) + ' ' + avn(-k * 0.68) +
      ' l' + avn(-k * 0.68) + ' ' + avn(-k * 0.32) + ' l' + avn(k * 0.68) + ' ' + avn(-k * 0.32) + ' Z" fill="#fbbf24"/>';
  };

  if (kind === 'smile') {
    s += brows(0);
    s += eyeBall(cx - ex, ey, erx, ery) + eyeBall(cx + ex, ey, erx, ery);
    s += blush;
    s += '<path d="M' + avn(cx - r * 0.25) + ' ' + avn(my - r * 0.06) + ' Q' + avn(cx) + ' ' + avn(my + r * 0.34) +
      ' ' + avn(cx + r * 0.25) + ' ' + avn(my - r * 0.06) + '" stroke="' + LIP +
      '" stroke-width="' + avn(r * 0.11) + '" fill="none" stroke-linecap="round"/>';

  } else if (kind === 'grin') {
    s += brows(-r * 0.06);
    s += eyeBall(cx - ex, ey, erx, ery, { sx: 1.04, sy: 1.02 }) + eyeBall(cx + ex, ey, erx, ery, { sx: 1.04, sy: 1.02 });
    s += blush;
    s += openMouth(r * 0.27, r * 0.36);

  } else if (kind === 'wink') {
    s += brows(0, -r * 0.02);
    s += eyeBall(cx - ex, ey, erx, ery);
    s += happyEye(cx + ex, ey);
    s += blush;
    s += '<path d="M' + avn(cx - r * 0.2) + ' ' + avn(my) + ' Q' + avn(cx + r * 0.05) + ' ' + avn(my + r * 0.26) +
      ' ' + avn(cx + r * 0.23) + ' ' + avn(my - r * 0.06) + '" stroke="' + LIP +
      '" stroke-width="' + avn(r * 0.1) + '" fill="none" stroke-linecap="round"/>';

  } else if (kind === 'focus') {
    s += brows(r * 0.03, r * 0.11);
    s += eyeBall(cx - ex, ey, erx, ery, { sy: 0.56 }) + eyeBall(cx + ex, ey, erx, ery, { sy: 0.56 });
    s += '<path d="M' + avn(cx - r * 0.17) + ' ' + avn(my + r * 0.04) + ' L' + avn(cx + r * 0.17) + ' ' + avn(my + r * 0.04) +
      '" stroke="' + LIP + '" stroke-width="' + avn(r * 0.1) + '" stroke-linecap="round"/>';

  } else if (kind === 'wow') {
    s += brows(-r * 0.11);
    s += eyeBall(cx - ex, ey, erx, ery, { pale: true, sx: 1.12, sy: 1.12 }) +
      eyeBall(cx + ex, ey, erx, ery, { pale: true, sx: 1.12, sy: 1.12 });
    s += blush;
    s += '<ellipse cx="' + avn(cx) + '" cy="' + avn(my + r * 0.04) + '" rx="' + avn(r * 0.15) + '" ry="' + avn(r * 0.19) +
      '" fill="#a85452"/>';
    s += '<ellipse cx="' + avn(cx) + '" cy="' + avn(my + r * 0.13) + '" rx="' + avn(r * 0.1) + '" ry="' + avn(r * 0.07) +
      '" fill="#e08f8c"/>';
    s += sparkle(cx + r * 0.86, hy - r * 0.72, 0.11) + sparkle(cx - r * 1.14, hy - r * 0.5, 0.08);

  } else if (kind === 'tongue') {
    s += brows(-r * 0.02, r * 0.02);
    s += happyEye(cx - ex, ey);
    s += eyeBall(cx + ex, ey, erx, ery, { sx: 0.98 });
    s += blush;
    s += openMouth(r * 0.24, r * 0.3);
    s += '<ellipse cx="' + avn(cx + r * 0.04) + '" cy="' + avn(my + r * 0.26) + '" rx="' + avn(r * 0.115) + '" ry="' + avn(r * 0.13) +
      '" fill="#e08f8c" stroke="#a85452" stroke-width="' + avn(r * 0.03) + '"/>';

  } else if (kind === 'pout') {
    s += brows(r * 0.04, -r * 0.08);
    s += eyeBall(cx - ex, ey, erx, ery, { sx: 0.94 }) + eyeBall(cx + ex, ey, erx, ery, { sx: 0.94 });
    s += blush;
    s += '<path d="M' + avn(cx - r * 0.13) + ' ' + avn(my + r * 0.09) + ' Q' + avn(cx) + ' ' + avn(my - r * 0.06) +
      ' ' + avn(cx + r * 0.13) + ' ' + avn(my + r * 0.09) + '" stroke="' + LIP +
      '" stroke-width="' + avn(r * 0.1) + '" fill="none" stroke-linecap="round"/>';
    s += '<ellipse cx="' + avn(cx) + '" cy="' + avn(my + r * 0.14) + '" rx="' + avn(r * 0.075) + '" ry="' + avn(r * 0.05) +
      '" fill="#c9736b" opacity=".85"/>';

  } else {
    /* star — 반짝이는 눈 */
    s += brows(-r * 0.06);
    s += starEye(cx - ex, ey, 0.22) + starEye(cx + ex, ey, 0.22);
    s += blush;
    s += openMouth(r * 0.24, r * 0.3);
    s += sparkle(cx + r * 0.92, hy - r * 0.62, 0.09);
  }
  return s;
}

/* ─────────── 완성 ─────────── */
function avSVG(value, opt) {
  const a = normalizeAvatar(value);
  if (a.emoji) return '';
  const o = opt || {};
  const m = avM(a.body);
  const pal = AV_STYLE[a.style] || AV_STYLE.hoodie;
  const hair = AV_HAIR_COLOR[a.hair] || '#302c38';
  const sk = AV_SKIN_TONES[a.skin] || AV_SKIN_TONES.peach;
  const uid = 'av' + (++AV_UID);

  let g = '';
  /* 발밑 그림자 — 무대 위에 서 있는 느낌 */
  g += '<ellipse cx="50" cy="' + avn(m.soleY + 3.4) + '" rx="' + avn(m.hipw + 4.5) + '" ry="3.2" fill="#1e1b4b" opacity=".16"/>';
  g += avHairBack(a, 50, m.cy, m.r, hair);
  g += avStyleBehind(a.style, m, pal);
  g += avBottoms(m, pal, sk);
  g += avNeck(m, sk);             /* 옷보다 먼저 — 옷이 목 아래를 덮는다 */
  g += avArms(m, pal);
  g += avTop(m, pal, a, uid);
  g += avHands(m, sk);
  g += avEars(m, sk);
  g += '<ellipse cx="50" cy="' + avn(m.cy) + '" rx="' + avn(m.r) + '" ry="' + avn(m.r * 1.03) + '" fill="' + sk.base + '"/>';
  g += avFace(a.expr, 50, m.cy, m.r, a.eyes, sk);
  g += avHairFront(a, 50, m.cy, m.r, hair, sk);

  const view = o.view || 'full';
  let vb = o.viewBox;
  if (!vb) {
    if (view === 'head') {
      const side = avn(m.r * 3.2);
      vb = avn(50 - side / 2) + ' ' + avn(m.cy - m.r * 1.86) + ' ' + side + ' ' + side;
    } else {
      vb = AV_VIEWBOX;
    }
  }

  return '<svg class="av-svg" viewBox="' + vb + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
    g + '</svg>';
}

  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 O·0·I·1 제외
  const MAX_PLAYERS = 40;
  const SIDE_O = 0.35;   // u < 0.35  → O
  const SIDE_X = 0.65;   // u > 0.65  → X
  const LS_QUESTIONS = 'oxquiz.questions.v1';
  const LS_NICK = 'oxquiz.nick';
  const LS_AVATAR = 'oxquiz.avatar';
  const SS_ROOM = 'oxquiz.hostcode';

  /* 예전 기본 문제 — 저장된 문제가 이 묶음과 똑같으면 아래 새 기본 문제로 바꾼다 */
  const OLD_DEFAULT_QUESTIONS = [
    { text: '대한민국의 수도는 서울이다.', answer: 'O' },
    { text: '펭귄은 하늘을 날 수 있다.', answer: 'X' },
    { text: '바나나는 나무에서 열린다.', answer: 'X' },
    { text: '거미는 곤충이다.', answer: 'X' },
    { text: '세종대왕은 훈민정음을 만들었다.', answer: 'O' }
  ];

  /* 직전 기본 문제(v12) — 저장된 문제가 이 묶음과 똑같으면 아래 새 기본 문제로 바꾼다 */
  const PREV_DEFAULT_QUESTIONS = [
    { text: '동의는 한 번 받으면 상황이 바뀌어도 계속 유효하다.', answer: 'X' },
    { text: '스트레스는 면역력에 영향을 줄 수 있다.', answer: 'O' },
    { text: 'SNS에 올린 사진은 삭제하면 완전히 사라진다.', answer: 'X' },
    { text: '직업 적성은 성별보다 개인차로 설명되는 부분이 크다.', answer: 'O' },
    { text: '하루 2리터의 물은 모든 사람에게 필요한 양이다.', answer: 'X' }
  ];

  /* 기본 문제 — 발달장애인 성인 대상 성교육 마무리 수업용 15문항 */
  const DEFAULT_QUESTIONS = [
    { text: '친구의 말이나 행동이 불편하면 “기분 나빠”, “하지 마”라고 말해도 됩니다.', answer: 'O' },
    { text: '성적인 욕구가 생기면 장소에 상관없이 성적인 행동을 해도 됩니다.', answer: 'X' },
    { text: '친한 친구라면 허락 없이 손을 잡거나 몸을 만져도 됩니다.', answer: 'X' },
    { text: '좋아하는 사람에게 고백했는데 거절당했어요. 상대방의 마음을 존중해야 합니다.', answer: 'O' },
    { text: '처음에는 손을 잡고 싶었지만 나중에 마음이 바뀌었어요. 손을 놓아 달라고 말해도 됩니다.', answer: 'O' },
    { text: '연인이 생기면 다른 친구들을 만나지 않아야 합니다.', answer: 'X' },
    { text: '친구가 카톡을 읽고 답장하지 않았어요. 나를 싫어한다는 뜻입니다.', answer: 'X' },
    { text: '게임이나 SNS에서 만난 사람과도 좋은 친구가 될 수 있습니다.', answer: 'O' },
    { text: '온라인에서 매일 연락하는 친구라면 내 휴대전화 비밀번호를 알려줘도 안전합니다.', answer: 'X' },
    { text: '친구가 사진을 찍어도 된다고 했어요. SNS에 올릴 때는 다시 물어봐야 합니다.', answer: 'O' },
    { text: '친구와 통화한 내용을 녹음했어요. 재미있는 이야기라면 친구의 허락 없이 다른 사람에게 들려줘도 됩니다.', answer: 'X' },
    { text: '단톡방에서 친구의 몸을 놀리고 있어요. 나도 함께 웃으면 친구에게 상처를 줄 수 있습니다.', answer: 'O' },
    { text: 'AI로 친구의 얼굴을 야한 사진에 합성했어요. 실제 사진이 아니니까 괜찮습니다.', answer: 'X' },
    { text: '내가 먼저 보낸 사진으로 협박을 받고 있어요. 내가 먼저 사진을 보냈어도 도움을 요청할 수 있습니다.', answer: 'O' },
    { text: '성폭력 피해를 이야기했는데 아무도 도와주지 않았어요. 다른 사람에게 다시 도움을 요청해도 됩니다.', answer: 'O' }
  ];

  const SCREENS = {
    landing: 'screen-landing',
    join: 'screen-join',
    student: 'screen-student',
    host: 'screen-host'
  };

  /* ─────────── 상태 ─────────── */
  const S = {
    role: null,               // 'host' | 'student'
    code: '',
    peer: null,
    conns: new Map(),         // host: peerId → DataConnection
    conn: null,               // student: 호스트와의 연결
    players: new Map(),       // host: peerId→p / student: n→p
    nseq: 1,
    resetSeq: 0,
    phase: 'lobby',           // lobby | q | r
    qi: 0,
    qAnswer: null,            // 정답(호스트만 알고 있음)
    answer: null,             // 참여자에게 공개된 정답
    timer: { dur: 0, endAt: 0 },
    timerSel: 0,
    timerDur: 0,
    rem: 0,
    remAt: 0,
    questions: [],
    myN: null,
    myName: '나',
    myAvatar: '🙂',
    me: { u: 0.5, v: 0.5 },
    myReason: '',          /* 내가 쓴 중간 이유 */
    midWanted: null,       /* 이유를 쓰면 가려던 중간 위치 */
    reasonEdit: false,     /* 지금 이유 창이 수정인지 */
    qn: 0,
    resetSeq: 0,           /* 진행자가 자리를 초기화한 횟수 */
    moved: false,
    qText: '',
    qNo: 0,
    editIndex: null,
    editAnswer: 'O',
    lastScore: 0,
    dirty: true,
    lastSend: 0,
    joined: false
  };

  /* ─────────── 화면 / 토스트 ─────────── */
  function show(name) {
    Object.keys(SCREENS).forEach(function (k) {
      const el = document.getElementById(SCREENS[k]);
      if (el) el.hidden = k !== name;
    });
    document.body.classList.toggle('locked', name === 'student' || name === 'host');
  }

  let toastTimer = null;
  function toast(msg, ms) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove('show');
      setTimeout(function () { t.hidden = true; }, 240);
    }, ms || 2200);
  }

  function openModal(id) { const m = document.getElementById(id); if (m) m.hidden = false; }
  function closeModal(id) { const m = document.getElementById(id); if (m) m.hidden = true; }

  /* ─────────── 아레나(무대) 공용 렌더러 ─────────── */
  function createArena(root) {
    const layer = $('.avatar-layer', root);
    const els = new Map();
    let lastList = [];
    let lastOpts = {};

    function isVertical() {
      const r = root.getBoundingClientRect();
      return r.height >= r.width;
    }

    function avSize() {
      const v = parseFloat(layer.style.getPropertyValue('--av'));
      return isFinite(v) && v > 0 ? v : 60;
    }

    /* 전신 캐릭터는 발밑이 (left, top) 지점에 서므로, 머리나 이름표가
       무대 밖으로 잘리지 않도록 캐릭터 키에 맞춰 위치를 제한한다. */
    function clampUV(u, v) {
      const h = root.clientHeight || 1;
      const w = root.clientWidth || 1;
      const yMin = Math.min(0.62, (avSize() * 1.06) / Math.max(1, h));
      const xMin = Math.min(0.28, (avSize() * 0.40) / Math.max(1, w));
      const vert = isVertical();
      if (vert) return { u: clamp(u, yMin, 0.99), v: clamp(v, xMin, 1 - xMin) };
      return { u: clamp(u, xMin, 1 - xMin), v: clamp(v, yMin, 0.99) };
    }

    function ripple(clientX, clientY) {
      const r = root.getBoundingClientRect();
      const d = document.createElement('span');
      d.className = 'tap-ripple';
      d.style.left = avn(clientX - r.left) + 'px';
      d.style.top = avn(clientY - r.top) + 'px';
      root.appendChild(d);
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 640);
    }

    /* 중간 칸 참여자의 이유 말풍선 배치 —
       캐릭터 머리 위에서 시작해, 이미 놓인 말풍선과 겹치면 한 층씩 위로 올린다.
       좌우로는 무대 밖으로 나가지 않게 붙잡고, 꼬리는 주인 쪽으로 옮긴다. */
    function layoutBubbles() {
      const box = root.getBoundingClientRect();
      const W = box.width || 1;
      const H = box.height || 1;
      const avH = avSize();
      const items = [];
      els.forEach(function (el) {
        const b = el.querySelector('.bub');
        if (!b || b.hidden) return;
        items.push({
          b: b,
          ax: (parseFloat(el.style.left) || 0) / 100 * W,
          ay: (parseFloat(el.style.top) || 0) / 100 * H
        });
      });
      if (!items.length) return;

      const placed = [];
      function hits(r) {
        for (let i = 0; i < placed.length; i++) {
          const q = placed[i];
          if (!(r.x + r.w <= q.x || q.x + q.w <= r.x || r.y + r.h <= q.y || q.y + q.h <= r.y)) return true;
        }
        return false;
      }

      /* 말풍선이 많으면 조금씩 좁게 — 무대 안에 더 많이 들어간다 */
      root.classList.toggle('bub-dense', items.length > 4);

      items.sort(function (a, b) { return a.ax - b.ax || a.ay - b.ay; });
      items.forEach(function (it) {
        const bw = it.b.offsetWidth || 120;
        const bh = it.b.offsetHeight || 24;
        const half = bw / 2 + 4;
        const baseX = clamp(it.ax, half, Math.max(half, W - half));
        const base = it.ay - avH - 24;      /* 머리(이름표) 바로 위 */

        /* 후보: 머리 위를 중심으로 가까운 칸부터 (대각선·옆 칸 포함) */
        const cands = [];
        for (let lv = 0; lv < 18; lv++) {
          for (let k = -4; k <= 4; k++) {
            cands.push({ dx: k * (bw * 0.52), dy: lv * (bh + 5) });
          }
        }
        cands.sort(function (a, b) {
          return (Math.abs(a.dx) + Math.abs(a.dy) * 0.35) - (Math.abs(b.dx) + Math.abs(b.dy) * 0.35);
        });

        let spot = null;
        for (let i = 0; i < cands.length && !spot; i++) {
          const c = cands[i];
          const by = base - c.dy;
          if (by - bh < 3 || by > H - 2) continue;
          const bx = clamp(baseX + c.dx, half, Math.max(half, W - half));
          const r = { x: bx - half, y: by - bh - 3, w: bw + 8, h: bh + 6 };
          if (!hits(r)) spot = { bx: bx, by: by, r: r };
        }
        if (!spot) {
          const dir = it.ax < W / 2 ? 1 : -1;
          const bx2 = clamp(it.ax + dir * (bw * 0.42), half, Math.max(half, W - half));
          const by = Math.max(bh + 4, base);
          spot = { bx: bx2, by: by, r: { x: bx2 - half, y: by - bh - 3, w: bw + 8, h: bh + 6 } };
        }
        placed.push(spot.r);
        it.b.style.transform = 'translate(calc(-50% + ' + avn(spot.bx - it.ax) + 'px), ' +
          avn(spot.by - (it.ay - avH)) + 'px)';
        it.b.style.setProperty('--tail', avn(clamp(it.ax - spot.bx, -bw / 2 + 14, bw / 2 - 14)) + 'px');
      });
    }

    function update(list, opts) {
      lastList = list || lastList;
      lastOpts = opts || lastOpts;
      const vert = isVertical();
      root.classList.toggle('vertical', vert);
      root.classList.toggle('horizontal', !vert);

      const n = lastList.length;
      const base = n >= 30 ? 46 : n >= 24 ? 52 : n >= 16 ? 58 : n >= 9 ? 66 : 78;
      /* 큰 화면(진행자 화면·태블릿)에서는 캐릭터를 더 크게 */
      const box = root.getBoundingClientRect();
      const k = clamp(Math.min(box.width, box.height) / 430, 1, 1.75);
      const size = Math.round(base * k);
      layer.style.setProperty('--av', size + 'px');

      const seen = {};
      lastList.forEach(function (p) {
        seen[p.id] = 1;
        let el = els.get(p.id);
        if (!el) {
          el = document.createElement('div');
          el.className = 'avatar';
          el.innerHTML = '<span class="ring"></span>' +
            '<span class="face"><span class="av-in"></span></span>' +
            '<span class="nm"></span><span class="me-tag">나</span><span class="mk">✓</span>' +
            '<span class="bub" hidden><b class="bub-tx"></b></span>';
          layer.appendChild(el);
          els.set(p.id, el);
        }
        const face = $('.av-in', el);
        const nm = $('.nm', el);
        const avk = avatarKey(p.avatar);
        if (el.dataset.avk !== avk) {
          el.dataset.avk = avk;
          face.innerHTML = avatarMarkup(p.avatar);
        }
        if (nm.textContent !== p.name) nm.textContent = p.name || '';

        el.classList.toggle('side-o', p.side === 'O');
        el.classList.toggle('side-x', p.side === 'X');
        el.classList.toggle('side-m', p.side === 'M');
        el.classList.toggle('me', p.id === lastOpts.me);
        el.classList.toggle('winner', !!p.winner);
        el.classList.toggle('dim', !!(lastOpts.answer && p.side && p.side !== lastOpts.answer));

        /* 말풍선 — 중간에 선 참여자의 이유만 띄운다 */
        const bub = $('.bub', el);
        if (bub) {
          const reason = String(p.reason || '').trim();
          const mine = p.id === lastOpts.me;
          const show = p.side === 'M' && !!reason;
          const ask = p.side === 'M' && !reason && mine && lastOpts.phase === 'q';
          bub.hidden = !(show || ask);
          bub.classList.toggle('ask', !show && ask);
          if (show || ask) {
            const tx = show ? reason : '이유를 적어 주세요';
            if (bub.dataset.tx !== tx) {
              bub.dataset.tx = tx;
              const b = $('.bub-tx', bub);
              if (b) b.textContent = tx;
            }
          } else {
            bub.dataset.tx = '';
          }
        }

        const uv = clampUV(p.u, p.v);
        el.style.left = (vert ? uv.v : uv.u) * 100 + '%';
        el.style.top = (vert ? uv.u : uv.v) * 100 + '%';
      });

      els.forEach(function (el, id) {
        if (!seen[id]) { if (el.parentNode) el.parentNode.removeChild(el); els.delete(id); }
      });

      layoutBubbles();
    }

    function toUV(clientX, clientY) {
      const r = root.getBoundingClientRect();
      const px = (clientX - r.left) / Math.max(1, r.width);
      const py = (clientY - r.top) / Math.max(1, r.height);
      const vert = isVertical();
      return clampUV(vert ? py : px, vert ? px : py);
    }

    return {
      root: root,
      update: update,
      toUV: toUV,
      clampUV: clampUV,
      ripple: ripple,
      isVertical: isVertical,
      redraw: function () { update(lastList, lastOpts); }
    };
  }

  const hostArena = createArena(document.getElementById('h-arena'));
  const stuArena = createArena(document.getElementById('s-arena'));

  /* ─────────── 문제 저장소 ─────────── */
  /* ?reset=1 로 열면 저장된 문제를 지우고 기본 15문항을 새로 불러온다 (한 번만) */
  function applyResetParam() {
    try {
      const params = new URLSearchParams(location.search);
      if (params.get('reset') !== '1') return;
      try { localStorage.removeItem(LS_QUESTIONS); } catch (e) {}
      params.delete('reset');
      const qs = params.toString();
      const url = location.pathname + (qs ? '?' + qs : '') + (location.hash || '');
      history.replaceState(null, '', url);
    } catch (e) {}
  }
  function freshDefaults() {
    return DEFAULT_QUESTIONS.map(function (q) { return { text: q.text, answer: q.answer }; });
  }
  function loadQuestions() {
    try {
      const raw = localStorage.getItem(LS_QUESTIONS);
      if (!raw) return DEFAULT_QUESTIONS.map(function (q) { return { text: q.text, answer: q.answer }; });
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return DEFAULT_QUESTIONS.slice();
      const list = arr
        .filter(function (q) { return q && typeof q.text === 'string' && q.text.trim(); })
        .map(function (q) {
          return { text: String(q.text).slice(0, 140), answer: q.answer === 'X' ? 'X' : 'O' };
        });
      /* 예전 기본 문제가 그대로 저장돼 있으면 새 기본 문제로 교체 (직접 고친 문제는 그대로 둔다) */
      const matchesPreset = function (preset) {
        return list.length === preset.length && list.every(function (q, i) {
          return q.text === preset[i].text && q.answer === preset[i].answer;
        });
      };
      const onlyOldDefaults = matchesPreset(OLD_DEFAULT_QUESTIONS) || matchesPreset(PREV_DEFAULT_QUESTIONS);
      if (onlyOldDefaults) {
        const fresh = DEFAULT_QUESTIONS.map(function (q) { return { text: q.text, answer: q.answer }; });
        try { localStorage.setItem(LS_QUESTIONS, JSON.stringify(fresh)); } catch (e) {}
        return fresh;
      }
      return list;
    } catch (e) {
      return DEFAULT_QUESTIONS.slice();
    }
  }
  function saveQuestions() {
    try { localStorage.setItem(LS_QUESTIONS, JSON.stringify(S.questions)); } catch (e) {}
  }

  /* ─────────── 공통 계산 ─────────── */
  /* O · 중간(M) · X — 가운데 폭(SIDE_O~SIDE_X)은 '애매함' 구역 */
  function sideOf(u) {
    if (u === null || u === undefined) return null;
    if (u < SIDE_O) return 'O';
    if (u > SIDE_X) return 'X';
    return 'M';
  }
  function genCode(len) {
    let s = '';
    for (let i = 0; i < (len || 4); i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return s;
  }
  function sanitizeName(v) {
    const s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 10);
    return s || '참여자';
  }
  function hostPeerId(code) { return 'oxq' + String(code).toLowerCase(); }

  function joinUrl() {
    return location.origin + location.pathname + '?room=' + S.code;
  }

  /* ═══════════════════════════════════════════
     네트워크 설정 · 연결 진단
     ─ STUN(Google) + 무료 공개 TURN. 학교 와이파이의 기기 간 차단(클라이언트 격리·
       대칭 NAT)에서도 TCP 443 경로로 중계되도록 TURN을 함께 넣는다.
       2026-12-14 확인: webrtc.free-solutions.org 는 TCP 443 TURN 할당(Allocate) 성공,
       turn.bettercrewl.ink 는 공개 모니터(warpgate)가 같은 날 07:16 UTC까지 정상 확인.
     ═══════════════════════════════════════════ */
  const ICE_SERVERS = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    {
      urls: ['turn:webrtc.free-solutions.org:443?transport=tcp',
             'turn:webrtc.free-solutions.org:3478?transport=udp'],
      username: 'tatafutz',
      credential: 'turnuser'
    },
    {
      urls: ['turn:turn.bettercrewl.ink:3478?transport=udp',
             'turn:turn.bettercrewl.ink:3478?transport=tcp'],
      username: 'M9DRVaByiujoXeuYAAAG',
      credential: 'TpHR9HQNZ8taxjb3'
    }
  ];
  function peerOpts() {
    return { debug: 1, config: { iceServers: ICE_SERVERS, iceCandidatePoolSize: 2 } };
  }

  const HOST_WATCH_MS = 3000;      // 진행자 신호 서버 상태 점검 주기
  const STU_LOOKUP_MS = 60000;     // '방을 찾을 수 없습니다' 재시도 한도
  const STU_DROP_MS = 90000;       // 입장 후 끊김 재연결 한도
  const STU_NET_TRIES = 3;         // 그 밖의 연결 실패 재시도 횟수

  let hostWatchTimer = null;
  let hostRecoverBusy = false;
  let hostOpenTry = 0;
  let hostChangedOnce = false;
  let hostLastCode = '';
  let lastRoute = '';
  let lastNetError = '';
  const netEvents = [];

  function netLog(msg) {
    netEvents.push(msg);
    if (netEvents.length > 40) netEvents.shift();
    try { console.log('[net]', msg); } catch (e) {}
    updateConnLine();
  }
  function netError(msg) {
    lastNetError = msg;
    netLog('오류 · ' + msg);
  }

  function updateConnLine() {
    const el = $('#h-net-txt');
    if (!el) return;
    const bits = [];
    bits.push('접속 ' + (S.players ? S.players.size : 0) + '명');
    bits.push(S.hostOnline ? '신호 서버 정상' : '신호 서버 끊김');
    if (lastRoute) bits.push('경로 ' + lastRoute);
    bits.push('마지막 오류: ' + (lastNetError || '없음'));
    el.textContent = bits.join(' · ');
    const box = $('#h-net');
    if (box) box.classList.toggle('bad', !S.hostOnline);
  }

  function bannerShow(text, kind) {
    const b = $('#net-banner');
    if (!b) return;
    b.textContent = text;
    b.className = 'net-banner show ' + (kind || 'warn');
    b.hidden = false;
  }
  function bannerHide() {
    const b = $('#net-banner');
    if (!b) return;
    b.className = 'net-banner';
    b.hidden = true;
  }

  /* 연결 하나가 직접인지 TURN 중계인지 확인 (ICE candidate 유형) */
  function sampleRoute(conn) {
    if (!conn || !conn.peerConnection || !conn.peerConnection.getStats) return;
    const pc = conn.peerConnection;
    let pr;
    try { pr = pc.getStats(); } catch (e) { return; }
    if (!pr || !pr.then) return;
    pr.then(function (stats) {
      const byId = {};
      const pairs = [];
      stats.forEach(function (s) {
        byId[s.id] = s;
        if (s.type === 'candidate-pair' && s.state === 'succeeded') pairs.push(s);
      });
      if (!pairs.length) return;
      const pair = pairs.filter(function (p) { return p.nominated; })[0] || pairs[0];
      const l = byId[pair.localCandidateId] || {};
      const r = byId[pair.remoteCandidateId] || {};
      const relay = (l.candidateType === 'relay') || (r.candidateType === 'relay');
      const tag = relay ? '중계(TURN)' : '직접(P2P)';
      lastRoute = tag;
      const p = S.players && S.players.get(conn.peer);
      if (p) p.route = tag;
      netLog('연결 ' + conn.peer + ' → ' + tag + ' [' + (l.candidateType || '?') + '↔' + (r.candidateType || '?') + ']');
    }).catch(function () {});
  }

  /* ═══════════════════════════════════════════
     방장(진행자)
     ═══════════════════════════════════════════ */
  function startHost(forceCode) {
    if (!window.Peer) {
      toast('연결 프로그램을 불러오지 못했습니다. 새로고침해 주세요.', 4000);
      return;
    }
    let code = forceCode || '';
    if (!code) {
      try { code = sessionStorage.getItem(SS_ROOM) || ''; } catch (e) { code = ''; }
    }
    if (!code) code = genCode(4);
    S.code = code;
    S.role = 'host';
    S.hostOnline = false;
    hostOpenTry = 0;
    hostChangedOnce = false;
    hostRecoverBusy = false;
    hostLastCode = '';
    hostOpenPeer(code, false);
  }

  function hostOpenPeer(code, recovering) {
    if (S.role !== 'host') return;
    S.code = code;
    let peer;
    try {
      peer = new Peer(hostPeerId(code), peerOpts());
    } catch (e) {
      setTimeout(function () { hostRecoverNow('피어 생성 실패'); }, 1500);
      return;
    }
    S.peer = peer;
    let opened = false;
    let failed = false;

    const openTimer = setTimeout(function () {
      if (!opened) hostPeerFailed('등록 응답 없음');
    }, 13000);

    function hostPeerFailed(why) {
      if (opened || failed) return;
      failed = true;
      clearTimeout(openTimer);
      try { peer.destroy(); } catch (e) {}
      if (S.peer === peer) S.peer = null;
      netError('신호 서버 등록 실패(' + why + ')');
      hostOpenFail(why);
    }

    peer.on('open', function () {
      clearTimeout(openTimer);
      S.hostOnline = true;
      S.hostMisses = 0;
      hostRecoverBusy = false;
      startHostWatch();

      if (opened) {           // 재연결로 다시 열린 경우
        netLog('신호 서버 재연결됨');
        bannerShow('연결이 복구되었습니다 (코드 ' + S.code + ')', 'ok');
        setTimeout(bannerHide, 3500);
        updateConnLine();
        return;
      }
      opened = true;
      hostOpenTry = 0;
      hostChangedOnce = false;
      try { sessionStorage.setItem(SS_ROOM, code); } catch (e) {}
      show('host');
      $('#h-code').textContent = code;
      $('#h-code2').textContent = code;
      makeQR();
      renderHost();
      updateConnLine();
      netLog('방 ' + code + ' 열림');
      if (hostLastCode && hostLastCode !== code) {
        bannerShow('방 코드가 ' + code + '(으)로 바뀌었습니다 — 학생들에게 새 QR을 보여 주세요', 'alert');
        toast('코드가 바뀌었습니다: ' + code + ' — 새 QR을 보여 주세요', 7000);
      } else if (recovering) {
        bannerShow('연결이 복구되었습니다 (코드 ' + code + ')', 'ok');
        setTimeout(bannerHide, 4000);
      } else {
        toast('방을 열었습니다. 코드 ' + code, 2600);
      }
      hostLastCode = code;
      setTimeout(function () { S.hostRecovering = false; }, 5000);
      S.dirty = true;
    });

    peer.on('error', function (err) {
      const type = (err && err.type) || 'unknown';
      netError('peer ' + type + (err && err.message ? ' · ' + String(err.message).slice(0, 60) : ''));
      if (!opened) {
        if (type === 'unavailable-id') {
          clearTimeout(openTimer);
          failed = true;
          try { peer.destroy(); } catch (e) {}
          if (S.peer === peer) S.peer = null;
          /* 내 피어를 막 닫은 직후에는 서버가 ID를 잠시 더 쥐고 있다.
             같은 코드로 참을성 있게 다시 등록하는 편이 코드를 바꾸는 것보다 낫다. */
          hostOpenFail('ID 잠김');
          return;
        }
        if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'timeout') {
          hostPeerFailed(type);
          return;
        }
        if (type === 'browser-incompatible' || type === 'invalid-id' || type === 'invalid-key') {
          toast('이 브라우저에서는 연결을 시작할 수 없습니다.', 5000);
          return;
        }
        hostPeerFailed(type);
        return;
      }
      if (type === 'network' || type === 'server-error' || type === 'socket-error') {
        S.hostOnline = false;
        updateConnLine();
        startHostWatch();
      }
    });

    peer.on('disconnected', function () {
      S.hostOnline = false;
      if (opened) netError('신호 서버 연결 끊김');
      updateConnLine();
      bannerShow('연결이 끊겼습니다 — 복구 중…', 'warn');
      try { peer.reconnect(); } catch (e) { hostRecoverNow('재연결 실패'); return; }
      startHostWatch();
    });

    peer.on('close', function () {
      if (!opened) return;
      if (S.role !== 'host' || S.peer !== peer) return;
      hostRecoverNow('피어 닫힘');
    });

    peer.on('connection', function (conn) {
      netLog('참여자 접속 시도 · ' + conn.peer);
      conn.on('open', function () { sampleRoute(conn); });
      conn.on('data', function (d) { handleHostData(conn, d); });
      conn.on('close', function () { removePlayer(conn.peer, '연결 종료'); });
      conn.on('error', function (e) {
        netError('참여자 연결 오류 · ' + ((e && e.type) || 'unknown'));
        removePlayer(conn.peer, '연결 오류');
      });
    });
  }

  function startHostWatch() {
    stopHostWatch();
    hostWatchTimer = setInterval(hostWatchTick, HOST_WATCH_MS);
  }
  function stopHostWatch() {
    if (hostWatchTimer) { clearInterval(hostWatchTimer); hostWatchTimer = null; }
  }

  /* 3초마다: 피어가 살아 있는지, 신호 서버에 붙어 있는지 확인하고 스스로 복구한다 */
  function hostWatchTick() {
    if (S.role !== 'host') { stopHostWatch(); return; }
    const p = S.peer;
    if (!p) { if (!hostRecoverBusy) hostRecoverNow('피어 없음'); return; }
    if (p.destroyed) { hostRecoverNow('피어 파괴됨'); return; }
    if (p.disconnected) {
      S.hostMisses = (S.hostMisses || 0) + 1;
      S.hostOnline = false;
      updateConnLine();
      netLog('신호 서버 재연결 시도 ' + S.hostMisses + '/3');
      try { p.reconnect(); } catch (e) { hostRecoverNow('reconnect 예외'); return; }
      if (S.hostMisses >= 3) hostRecoverNow('재연결 3회 실패');
      return;
    }
    if (p.open) {
      S.hostMisses = 0;
      if (!S.hostOnline) {
        S.hostOnline = true;
        bannerShow('연결이 복구되었습니다', 'ok');
        setTimeout(bannerHide, 3500);
        updateConnLine();
      }
      if (now() - (S.lastRouteAt || 0) > 5000) {
        S.lastRouteAt = now();
        S.conns.forEach(function (c) { sampleRoute(c); });
      }
    }
  }

  /* 끊긴 피어를 버리고 같은 코드로 다시 등록 → 안 되면 새 코드로 재생성 */
  function hostRecoverNow(why) {
    if (S.role !== 'host' || hostRecoverBusy) return;
    hostRecoverBusy = true;
    S.hostOnline = false;
    stopHostWatch();
    bannerShow('연결이 끊겼습니다 — 복구 중…', 'warn');
    netLog('진행자 복구 시작 · ' + why);
    updateConnLine();
    const oldPeer = S.peer;
    S.peer = null;
    try { if (oldPeer) oldPeer.destroy(); } catch (e) {}
    if (S.players.size || S.conns.size) {
      const gone = S.players.size;
      S.players.clear();
      S.conns.clear();
      S.hostRecovering = true;
      renderHost();
      if (gone) netLog('기존 참여자 ' + gone + '명 연결 해제 — 자동 재입장 대기');
    }
    const wait = hostChangedOnce ? 8000 : 800;
    setTimeout(function () { hostOpenPeer(S.code, true); }, wait);
  }

  /* 등록 실패 — 같은 코드로 참고 기다리며 다시 시도하고, 한 번만 코드를 바꿉니다. */
  function hostOpenFail(why) {
    if (S.role !== 'host') return;
    hostRecoverBusy = true;
    S.hostOnline = false;
    updateConnLine();
    bannerShow('연결이 끊겼습니다 — 복구 중…', 'warn');
    const waits = [3000, 6000, 9000, 12000];
    if (hostOpenTry < waits.length) {
      const wait = waits[hostOpenTry];
      hostOpenTry++;
      netLog('재등록 시도 ' + hostOpenTry + '/' + waits.length + ' · ' + (wait / 1000) + '초 후 (' + why + ')');
      setTimeout(function () { hostOpenPeer(S.code, true); }, wait);
      return;
    }
    if (!hostChangedOnce) {
      hostChangedOnce = true;
      hostOpenTry = 0;
      netLog('같은 코드로 등록 실패 — 새 코드로 다시 시도');
      hostChangeCode();
      return;
    }
    netLog('등록 계속 실패 — 10초마다 다시 시도');
    hostOpenTry = 2;
    setTimeout(function () { hostOpenPeer(S.code, true); }, 10000);
  }

  function hostChangeCode() {
    if (S.role !== 'host') return;
    const oldCode = S.code;
    const code = genCode(4);
    S.code = code;
    S.players.clear();
    S.conns.clear();
    S.hostRecovering = true;
    try { sessionStorage.setItem(SS_ROOM, code); } catch (e) {}
    $('#h-code').textContent = code;
    $('#h-code2').textContent = code;
    makeQR();
    renderHost();
    S.dirty = true;
    netError('코드 변경 ' + oldCode + ' → ' + code);
    bannerShow('방 코드가 ' + code + '(으)로 바뀌었습니다 — 학생들에게 새 QR을 보여 주세요', 'alert');
    holdOldCode(oldCode);
    setTimeout(function () { hostOpenPeer(code, true); }, 1200);
  }

  /* 이전 코드로 들어온 학생에게 '새 QR을 찍어 달라'고 알려 주는 임시 안내 피어 */
  function holdOldCode(oldCode) {
    if (!oldCode || oldCode === S.code || !window.Peer) return;
    setTimeout(function () {
      if (S.role !== 'host') return;
      let alias;
      try { alias = new Peer(hostPeerId(oldCode), peerOpts()); } catch (e) { return; }
      alias.on('open', function () {
        netLog('이전 코드 ' + oldCode + ' 안내 유지(90초)');
        setTimeout(function () { try { alias.destroy(); } catch (e) {} }, 90000);
      });
      alias.on('error', function () { try { alias.destroy(); } catch (e) {} });
      alias.on('connection', function (conn) {
        conn.on('open', function () {
          try { conn.send({ t: 'err', msg: '선생님이 방 코드를 새로 만들었어요. 화면에 보이는 새 QR을 다시 찍어 주세요.' }); } catch (e) {}
          setTimeout(function () { try { conn.close(); } catch (e) {} }, 1500);
        });
      });
    }, 1200);
  }

  function removePlayer(peerId, why) {
    if (!S.players.has(peerId)) return;
    const p = S.players.get(peerId);
    S.players.delete(peerId);
    S.conns.delete(peerId);
    if (why) netLog('나감 · ' + p.name + ' (' + why + ')');
    if (!S.hostRecovering) toast(p.name + ' 님이 나갔습니다');
    broadcast(rosterMsg());
    S.dirty = true;
    renderHost();
    updateConnLine();
  }

  function handleHostData(conn, d) {
    if (!d || typeof d !== 'object') return;

    if (d.t === 'join') {
      if (S.players.has(conn.peer)) return;
      if (S.players.size >= MAX_PLAYERS) {
        try { conn.send({ t: 'err', msg: '방이 가득 찼습니다 (최대 ' + MAX_PLAYERS + '명)' }); } catch (e) {}
        setTimeout(function () { try { conn.close(); } catch (e) {} }, 600);
        return;
      }
      const p = {
        id: conn.peer,
        n: S.nseq++,
        name: sanitizeName(d.name),
        avatar: normalizeAvatar(d.avatar),
        u: 0.5,
        v: 0.5,
        score: 0,
        side: null,
        reason: ''
      };
      S.players.set(conn.peer, p);
      S.conns.set(conn.peer, conn);
      try {
        conn.send({ t: 'you', n: p.n });
        conn.send(rosterMsg());
        conn.send(tickMsg());
      } catch (e) {}
      broadcast(rosterMsg());
      S.dirty = true;
      renderHost();
      toast(p.name + ' 님 입장', 1500);
      return;
    }

    if (d.t === 'pos') {
      const p = S.players.get(conn.peer);
      if (!p || S.phase === 'r') return;
      const u = Number(d.u);
      const v = Number(d.v);
      p.u = clamp(isFinite(u) ? u : p.u, 0.02, 0.98);
      p.v = clamp(isFinite(v) ? v : p.v, 0.05, 0.95);
      p.side = sideOf(p.u);
      S.dirty = true;
      return;
    }

    if (d.t === 'why') {
      const p = S.players.get(conn.peer);
      if (!p) return;
      p.reason = cleanReason(d.r);
      S.dirty = true;
    }
  }

  /* 중간 이유 — 공백만 있으면 없는 것으로 보고, 60자까지 */
  function cleanReason(v) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 60);
  }

  function rosterMsg() {
    const rows = [];
    S.players.forEach(function (p) { rows.push([p.n, p.name, p.avatar]); });
    return { t: 'roster', pl: rows };
  }

  function tickMsg() {
    const rows = [];
    S.players.forEach(function (p) {
      rows.push([
        p.n, Math.round(p.u * 100) / 100, Math.round(p.v * 100) / 100, p.score,
        p.side === 'O' ? 1 : p.side === 'X' ? 2 : p.side === 'M' ? 3 : 0,
        p.side === 'M' ? (p.reason || '') : ''
      ]);
    });
    const m = { t: 's', ph: S.phase, pl: rows, rs: S.resetSeq || 0 };
    if (S.phase === 'q' || S.phase === 'r') {
      const q = S.questions[S.qi];
      m.qi = S.qi;
      m.qn = S.qi + 1;
      m.qt = q ? q.text : '';
      if (S.phase === 'r') m.ans = S.qAnswer;
      if (S.phase === 'q') {
        m.dur = S.timer.dur;
        if (S.timer.endAt) m.rem = Math.max(0, S.timer.endAt - now());
      }
    }
    return m;
  }

  function broadcast(msg) {
    S.conns.forEach(function (c) {
      if (c && c.open) { try { c.send(msg); } catch (e) {} }
    });
  }

  /* ── 방장 동작 ── */
  function resetPositions(clearReason) {
    S.resetSeq = (S.resetSeq || 0) + 1;
    const list = [];
    S.players.forEach(function (p) { list.push(p); });
    const n = Math.max(1, list.length);
    const cols = Math.max(2, Math.ceil(Math.sqrt(n * 2.2)));
    const rows = Math.max(1, Math.ceil(n / cols));
    list.forEach(function (p, i) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      p.u = 0.40 + ((c + 0.5) / cols) * 0.20;
      p.v = 0.12 + ((r + 0.5) / rows) * 0.76;
      p.side = 'M';
      if (clearReason) p.reason = '';
    });
    S.dirty = true;
  }

  function askQuestion() {
    if (!S.questions.length) { toast('문제를 먼저 추가해 주세요.'); return; }
    if (S.phase !== 'lobby') { toast('이미 출제했습니다. “다음 문제”를 눌러 주세요.'); return; }
    const q = S.questions[S.qi];
    if (!q) return;
    S.phase = 'q';
    S.qAnswer = q.answer === 'X' ? 'X' : 'O';
    S.answer = null;
    resetPositions(true);          /* 새 문제 — 가운데에서 다시 시작, 이유도 새로 */
    const dur = Number(S.timerSel) || 0;
    S.timer = { dur: dur, endAt: dur ? now() + dur * 1000 : 0 };
    S.dirty = true;
    S.lastSend = 0;
    hideHostReveal();
    renderHost();
    broadcast(tickMsg());
    S.lastSend = now();
    toast('문제 ' + (S.qi + 1) + ' 출제', 1600);
  }

  function revealAnswer() {
    if (S.phase !== 'q') { toast('출제 중일 때만 정답을 공개할 수 있습니다.'); return; }
    S.phase = 'r';
    S.answer = S.qAnswer;
    S.timer = { dur: 0, endAt: 0 };
    let win = 0;
    S.players.forEach(function (p) {
      if (p.side === S.qAnswer) { p.score += 10; win++; }
    });
    broadcast({ t: 'rev', ans: S.qAnswer, win: win });
    broadcast(rosterMsg());
    S.dirty = true;
    S.lastSend = 0;
    showHostReveal(win);
    renderHost();
    broadcast(tickMsg());
    S.lastSend = now();
  }

  function nextQuestion() {
    if (!S.questions.length) { toast('문제가 없습니다.'); return; }
    const last = S.questions.length - 1;
    if (S.qi >= last) {
      S.qi = 0;
      toast('첫 문제로 돌아왔습니다.');
    } else {
      S.qi += 1;
    }
    S.phase = 'lobby';
    S.qAnswer = null;
    S.answer = null;
    S.timer = { dur: 0, endAt: 0 };
    resetPositions();
    hideHostReveal();
    S.dirty = true;
    S.lastSend = 0;
    renderHost();
    broadcast(tickMsg());
    S.lastSend = now();
  }

  let hostRevealEl = null;
  function showHostReveal(win) {
    if (!hostRevealEl) {
      hostRevealEl = document.createElement('div');
      hostRevealEl.className = 'reveal-card';
      hostRevealEl.style.top = '15%';
      document.getElementById('h-arena').appendChild(hostRevealEl);
    }
    hostRevealEl.hidden = false;
    hostRevealEl.innerHTML = '';
    const b = document.createElement('div');
    b.className = 'big-ans ' + (S.qAnswer === 'O' ? 'o' : 'x');
    b.textContent = '정답은 ' + S.qAnswer;
    hostRevealEl.appendChild(b);
    if (win) {
      const s = document.createElement('div');
      s.className = 'res win';
      s.textContent = win + '명 정답 · +10점';
      hostRevealEl.appendChild(s);
    }
    hostArena.redraw();
  }
  function hideHostReveal() {
    if (hostRevealEl) hostRevealEl.hidden = true;
  }

  function hostArenaList() {
    const out = [];
    const ans = S.phase === 'r' ? S.qAnswer : null;
    S.players.forEach(function (p) {
      out.push({
        id: p.id, name: p.name, avatar: p.avatar, u: p.u, v: p.v, side: p.side,
        reason: p.reason || '',
        winner: !!(ans && p.side === ans)
      });
    });
    return out;
  }

  function renderHostArena() {
    hostArena.update(hostArenaList(), { me: null, phase: S.phase, answer: S.phase === 'r' ? S.qAnswer : null });
    const hint = $('#h-hint');
    if (hint) hint.classList.toggle('hide', S.players.size > 0);
    $('#h-count').textContent = S.players.size;
  }

  function statusText() {
    if (S.phase === 'q') {
      if (S.timer.endAt) return 'O / 중간(이유) / X로 이동 중';
      return '정답을 기다리는 중 · 중간 참여자는 이유를 적습니다 · “정답 공개”를 눌러 주세요';
    }
    if (S.phase === 'r') {
      let win = 0, mid = 0;
      S.players.forEach(function (p) {
        if (p.side === S.qAnswer) win++;
        else if (p.side === 'M') mid++;
      });
      return '정답은 ' + S.qAnswer + ' · ' + win + '명 정답(+10점)' + (mid ? ' · 중간 ' + mid + '명은 점수 없음' : '');
    }
    return S.players.size
      ? S.players.size + '명 접속 · “출제하기”를 눌러 주세요'
      : '참여자가 이곳으로 입장합니다';
  }

  function renderHostBar() {
    $('#h-count').textContent = S.players.size;

    let o = 0, x = 0, m = 0;
    S.players.forEach(function (p) {
      if (p.side === 'O') o++;
      else if (p.side === 'X') x++;
      else m++;
    });
    $('#h-o').textContent = o;
    $('#h-x').textContent = x;
    $('#h-m').textContent = m;

    const st = $('#h-status');
    st.textContent = statusText();
    st.classList.toggle('live', S.phase === 'q');
    st.classList.toggle('reveal', S.phase === 'r');
  }

  function renderHost() {
    $('#h-code').textContent = S.code || '----';
    $('#h-code2').textContent = S.code || '----';
    updateConnLine();
    renderQPreview();
    renderQList();
    $('#btn-ask').disabled = !S.questions.length || S.phase !== 'lobby';
    $('#btn-reveal').disabled = S.phase !== 'q';
    renderHostArena();
    renderHostBar();
    updateHostBoard();
    if (S.phase !== 'r') hideHostReveal();
  }

  /* ── 무대 문제 배너 — 출제 중인 문제와 남은 시간을 크게 ── */
  function updateHostBoard() {
    const board = $('#h-board');
    if (!board) return;
    const q = S.questions[S.qi];
    const no = $('#h-board-no');
    const stateEl = $('#h-board-state');
    const textEl = $('#h-board-text');
    const ansEl = $('#h-board-ans');
    const timer = $('#h-board-timer');
    const notime = $('#h-board-notime');
    const num = $('#h-board-num');
    const fill = $('#h-board-fill');

    const live = S.phase === 'q' && !!q;
    const rev = S.phase === 'r' && !!q;
    board.classList.toggle('idle', !live && !rev);
    board.classList.toggle('live', live);
    board.classList.toggle('reveal', rev);

    if (live || rev) {
      no.textContent = 'Q' + (S.qi + 1);
      if (textEl.textContent !== q.text) {
        textEl.textContent = q.text;
        textEl.classList.toggle('long', q.text.length > 56);
        textEl.classList.toggle('xlong', q.text.length > 100);
      }
      if (rev) {
        ansEl.hidden = false;
        ansEl.textContent = '정답 ' + S.qAnswer;
        ansEl.className = 'sb-ans ' + (S.qAnswer === 'X' ? 'x' : 'o');
        stateEl.textContent = '정답 공개';
        timer.hidden = true;
        timer.classList.remove('urgent');
        notime.hidden = true;
      } else {
        ansEl.hidden = true;
        stateEl.textContent = '출제 중 · 참여자 이동';
        if (S.timer.dur && S.timer.endAt) {
          const rem = Math.max(0, S.timer.endAt - now());
          timer.hidden = false;
          notime.hidden = true;
          num.textContent = String(Math.ceil(rem / 1000));
          fill.style.width = Math.max(0, Math.min(100, (rem / (S.timer.dur * 1000)) * 100)).toFixed(2) + '%';
          timer.classList.toggle('urgent', rem <= 5000);
        } else {
          timer.hidden = true;
          timer.classList.remove('urgent');
          notime.hidden = false;
        }
      }
    } else {
      no.textContent = '대기';
      stateEl.textContent = S.questions.length
        ? '다음 문제 Q' + (S.qi + 1) + ' · ' + S.questions.length + '문제 중'
        : '문제 없음';
      textEl.textContent = S.questions.length
        ? '‘출제하기’를 눌러 주세요. 문제가 이곳에 크게 표시됩니다.'
        : '‘문제 출제’에서 문제를 추가해 주세요.';
      textEl.classList.remove('long', 'xlong');
      ansEl.hidden = true;
      timer.hidden = true;
      timer.classList.remove('urgent');
      notime.hidden = true;
    }

    /* 큰 화면(사이드 패널을 접은 상태)에서도 출제·공개·다음을 할 수 있게 */
    const ask2 = $('#btn-ask2');
    const rev2 = $('#btn-reveal2');
    const next2 = $('#btn-next2');
    if (ask2) ask2.disabled = !S.questions.length || S.phase !== 'lobby';
    if (rev2) rev2.disabled = S.phase !== 'q';
    if (next2) next2.disabled = !S.questions.length;
  }

  function renderQPreview() {
    const q = S.questions[S.qi];
    const pv = $('#h-qpreview');
    if (pv) {
      pv.textContent = q ? q.text : '문제를 추가해 주세요';
      pv.style.color = q ? '' : '#94a3b8';
    }
    const pos = $('#h-qpos');
    if (pos) pos.textContent = (S.questions.length ? S.qi + 1 : 0) + ' / ' + S.questions.length;
    const ans = $('#h-qans');
    if (ans) {
      ans.hidden = !q;
      if (q) {
        ans.textContent = q.answer;
        ans.className = 'ans-chip ' + (q.answer === 'X' ? 'x' : 'o');
      }
    }
  }

  function renderQList() {
    const ul = $('#h-qlist');
    if (!ul) return;
    ul.innerHTML = '';
    S.questions.forEach(function (q, i) {
      const li = document.createElement('li');
      li.className = 'q-item' + (i === S.qi ? ' cur' : '');

      const pick = document.createElement('button');
      pick.type = 'button';
      pick.className = 'q-pick';
      pick.dataset.i = String(i);
      const idx = document.createElement('span');
      idx.className = 'idx';
      idx.textContent = String(i + 1);
      const tx = document.createElement('span');
      tx.className = 'tx';
      tx.textContent = q.text;
      pick.appendChild(idx);
      pick.appendChild(tx);

      const chip = document.createElement('span');
      chip.className = 'ans-chip ' + (q.answer === 'X' ? 'x' : 'o');
      chip.textContent = q.answer;

      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'q-edit';
      edit.dataset.i = String(i);
      edit.title = '수정';
      edit.textContent = '수정';

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'q-del';
      del.dataset.i = String(i);
      del.title = '삭제';
      del.textContent = '삭제';

      li.appendChild(pick);
      li.appendChild(chip);
      li.appendChild(edit);
      li.appendChild(del);
      ul.appendChild(li);
    });
  }

  function makeQR() {
    const box = $('#h-qr');
    if (!box) return;
    box.innerHTML = '';
    const url = joinUrl();
    const tiny = document.createElement('p');
    tiny.className = 'tiny';
    if (window.QRCode && window.QRCode.CorrectLevel) {
      try {
        new window.QRCode(box, {
          text: url,
          width: 168,
          height: 168,
          colorDark: '#1e1b4b',
          colorLight: '#ffffff',
          correctLevel: window.QRCode.CorrectLevel.M
        });
      } catch (e) {
        tiny.textContent = 'QR을 만들지 못했습니다. 링크를 복사해 주세요.';
        box.appendChild(tiny);
      }
    } else {
      tiny.textContent = 'QR을 불러오지 못했습니다. 링크를 복사해 주세요.';
      box.appendChild(tiny);
    }
    $('#h-url').textContent = url;
  }

  function copyLink() {
    const url = joinUrl();
    const done = function () { toast('참여 링크를 복사했습니다.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { fallbackCopy(url); });
    } else {
      fallbackCopy(url);
    }
  }
  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    toast(ok ? '참여 링크를 복사했습니다.' : '링크: ' + text, ok ? 2200 : 6000);
  }

  function renderRank() {
    const list = [];
    S.players.forEach(function (p) { list.push(p); });
    list.sort(function (a, b) { return b.score - a.score || a.name.localeCompare(b.name); });
    const ol = $('#rank-list');
    ol.innerHTML = '';
    if (!list.length) {
      const li = document.createElement('li');
      li.textContent = '아직 참여자가 없습니다.';
      ol.appendChild(li);
      return;
    }
    list.forEach(function (p, i) {
      const li = document.createElement('li');
      const rk = document.createElement('span');
      rk.className = 'rk';
      rk.textContent = String(i + 1);
      const av = document.createElement('span');
      av.className = 'av';
      av.innerHTML = avatarMarkup(p.avatar);
      const nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = p.name;
      const sc = document.createElement('span');
      sc.className = 'sc';
      sc.textContent = p.score + '점';
      li.appendChild(rk); li.appendChild(av); li.appendChild(nm); li.appendChild(sc);
      ol.appendChild(li);
    });
  }

  /* ── 방장 루프(실시간 동기화) ── */
  function hostLoop() {
    if (S.role !== 'host') return;
    const t = now();
    if (S.phase === 'q' && S.timer.endAt) {
      if (S.timer.endAt <= t) { revealAnswer(); return; }
      S.dirty = true;
    }
    updateHostBoard();
    if (S.dirty || t - S.lastSend > 1300) {
      renderHostArena();
      renderHostBar();
      broadcast(tickMsg());
      S.lastSend = t;
      S.dirty = false;
    }
  }

  /* ═══════════════════════════════════════════
     참여자
     ═══════════════════════════════════════════ */
  function startStudent(code, name, avatar, opts) {
    opts = opts || {};
    if (!window.Peer) {
      setJoinStatus('연결 프로그램을 불러오지 못했습니다. 새로고침해 주세요.', true);
      return;
    }
    S.role = 'student';
    S.code = code;
    S.myName = name;
    S.myAvatar = avatar;
    S.joined = false;
    if (!opts.keepTable) S.players = new Map();
    S.myN = null;
    S.me = { u: 0.5, v: 0.5 };
    S.moved = false;
    S.phase = 'lobby';
    S.revealSig = '';
    S.lastTry = { code: code, name: name, avatar: avatar };
    S.stuStartAt = Date.now();
    S.stuNetTries = 0;
    S.stuLookupN = 0;
    S.stuConnTry = 0;
    S.stuDropAt = 0;
    if (!opts.reconnecting) {
      try { if (S.stuPeer) S.stuPeer.destroy(); } catch (e) {}
      S.stuPeer = null;
      S.peer = null;
    }
    setJoinStatus('방을 찾는 중…', false, 'busy');
    setJoinBusy(true);
    showJoinRetry(false);
    studentConnect(!!opts.reconnecting);
  }

  /* 한 번의 입장 시도. 피어가 살아 있으면 버리지 않고 같은 피어로 다시 connect 한다
     (새 피어를 계속 만들면 PeerJS 공개 서버가 IP 단위로 막는다). */
  function studentConnect(reconnecting) {
    clearTimeout(S.joinTimer);
    clearTimeout(S.stuRetryTimer);
    S.conn = null;
    setJoinBusy(true);
    showJoinRetry(false);
    if (reconnecting && S.role === 'student' && S.stuDropAt) {
      bannerShow('연결이 끊겼습니다 — 다시 연결하는 중…', 'warn');
      setJoinStatus('다시 연결하는 중…', false, 'busy');
    } else {
      setJoinStatus('방을 찾는 중…', false, 'busy');
    }

    const t0 = S.lastTry || {};
    const code = t0.code, name = t0.name, avatar = t0.avatar;

    /* 살아 있는 피어가 있으면 그 피어로 바로 재시도 */
    const live = S.stuPeer;
    if (live && !live.destroyed && live.open) {
      S.stuConnTry = (S.stuConnTry || 0) + 1;
      netLog('방 찾기 재시도 ' + S.stuConnTry + ' (같은 피어)');
      connectHost(live);
      return;
    }
    if (live) { try { live.destroy(); } catch (e) {} }
    S.stuPeer = null;

    let peer;
    try { peer = new Peer(peerOpts()); }
    catch (e) { studentRetry('net', '연결을 시작하지 못했습니다.'); return; }
    S.peer = peer;
    S.stuPeer = peer;
    S.stuConnTry = 0;

    peer.on('open', function () {
      netLog('신호 서버 연결됨');
      connectHost(peer);
    });

    peer.on('error', function (err) {
      const type = (err && err.type) || 'unknown';
      console.warn('[peer]', type, err && err.message);
      if (peer !== S.stuPeer) return;
      if (type === 'browser-incompatible' || type === 'invalid-key') {
        try { peer.destroy(); } catch (e) {}
        S.stuPeer = null; S.peer = null;
        studentRetry('msg', '이 브라우저에서는 연결을 시작할 수 없습니다. 다른 브라우저로 열어 주세요.');
        return;
      }
      if (type === 'peer-unavailable') { studentRetry('unavailable', ''); return; }
      if (type === 'network' || type === 'server-error' || type === 'socket-error') {
        netLog('신호 서버 오류 · ' + type);
        try { peer.destroy(); } catch (e) {}
        S.stuPeer = null; S.peer = null;
        studentRetry('server', '');
      }
    });

    peer.on('disconnected', function () {
      if (!S.joined) netLog('참여자 신호 서버 끊김 — 재연결');
      try { peer.reconnect(); } catch (e) {}
    });

    function connectHost(p) {
      clearTimeout(S.joinTimer);
      S.joinTimer = setTimeout(function () { studentRetry('ice', ''); }, 15000);
      let conn;
      try { conn = p.connect(hostPeerId(code), { reliable: true }); }
      catch (e) { studentRetry('ice', ''); return; }
      S.conn = conn;
      let done = false;
      const once = function (kind, msg) {
        if (done) return;
        done = true;
        clearTimeout(S.joinTimer);
        studentRetry(kind, msg);
      };

      conn.on('open', function () {
        if (done) return;
        try { conn.send({ t: 'join', name: name, avatar: avatar }); } catch (e) {}
      });
      conn.on('data', function (d) {
        handleStudentData(d, function (m) { once('msg', m || '입장할 수 없습니다.'); });
      });
      conn.on('close', function () { once(S.joined ? 'drop' : 'ice', ''); });
      conn.on('error', function () { once(S.joined ? 'drop' : 'ice', ''); });
    }
  }

  /* 실패 이유별 재시도 정책 */
  function studentRetry(kind, msg) {
    clearTimeout(S.joinTimer);
    clearTimeout(S.stuRetryTimer);
    const elapsed = Date.now() - (S.stuStartAt || Date.now());

    if (kind === 'unavailable') {
      /* ① 방을 찾을 수 없음 — 선생님 화면이 복구되거나 QR이 바뀌길 기다린다 */
      if (elapsed < STU_LOOKUP_MS) {
        const gaps = [3000, 3000, 4000, 5000, 7000, 9000, 12000];
        const n = S.stuLookupN = (S.stuLookupN || 0);
        S.stuLookupN = n + 1;
        const wait = gaps[Math.min(n, gaps.length - 1)];
        setJoinBusy(true);
        setJoinStatus('방을 찾는 중… 선생님 화면의 코드·QR이 맞는지 확인해 주세요.', false, 'busy');
        S.stuRetryTimer = setTimeout(function () { studentConnect(true); }, wait);
        return;
      }
      studentFail('방을 찾을 수 없습니다 (코드 ' + ((S.lastTry && S.lastTry.code) || '----') + '). 선생님 화면의 새 QR을 다시 찍어 주세요.');
      return;
    }

    if (kind === 'msg') {
      studentFail(msg || '입장할 수 없습니다.');
      return;
    }

    if (kind === 'drop') {
      /* ④ 입장 후 끊김 — 3초 간격으로 90초까지 재입장 */
      S.joined = false;
      const since = Date.now() - (S.stuDropAt || Date.now());
      if (!S.stuDropAt) S.stuDropAt = Date.now();
      if (since < STU_DROP_MS) {
        bannerShow('연결이 끊겼습니다 — 다시 연결하는 중…', 'warn');
        setJoinStatus('다시 연결하는 중…', false, 'busy');
        S.stuRetryTimer = setTimeout(function () { studentConnect(true); }, 3000);
        return;
      }
      S.stuDropAt = 0;
      studentFail('진행자와의 연결이 끊겼습니다. 다시 시도해 주세요.');
      return;
    }

    /* ②③ 서버·네트워크·ICE 실패 — 2초, 4초 백오프로 최대 3회 */
    S.stuNetTries = (S.stuNetTries || 0) + 1;
    if (S.stuNetTries <= STU_NET_TRIES) {
      const wait = S.stuNetTries === 1 ? 2000 : 4000;
      setJoinBusy(true);
      setJoinStatus('연결이 지연되어 다시 시도하는 중… (' + S.stuNetTries + '/' + STU_NET_TRIES + ')', false, 'busy');
      S.stuRetryTimer = setTimeout(function () { studentConnect(true); }, wait);
      return;
    }
    if (kind === 'server') {
      studentFail('연결 서버에 문제가 있습니다. 잠시 후 ‘다시 시도’를 눌러 주세요.');
      return;
    }
    studentFail('네트워크에서 연결이 차단된 것 같습니다. 와이파이를 끄고 LTE로 바꾸거나, 다른 와이파이로 다시 시도해 보세요.');
  }

  function showJoinRetry(on) {
    const b = $('#btn-join-retry');
    if (b) b.hidden = !on;
  }

  function studentFail(msg) {
    clearTimeout(S.joinTimer);
    clearTimeout(S.stuRetryTimer);
    S.joined = false;
    S.stuDropAt = 0;
    S.stuLookupN = 0;
    S.stuConnTry = 0;
    try { if (S.stuPeer) S.stuPeer.destroy(); } catch (e) {}
    try { if (S.peer) S.peer.destroy(); } catch (e) {}
    S.stuPeer = null;
    S.peer = null;
    S.conn = null;
    setJoinBusy(false);
    showJoinRetry(true);
    setJoinStatus(msg, true);
    bannerHide();
    netError('입장 실패 · ' + msg);
    S.role = null;
    show('join');
    const codeEl = $('#join-code');
    if (codeEl && S.lastTry) codeEl.value = S.lastTry.code;
  }

  function setJoinStatus(msg, isErr, cls) {
    const el = $('#join-status');
    if (!el) return;
    el.textContent = msg || '';
    el.classList.toggle('err', !!isErr);
    el.classList.toggle('busy', cls === 'busy');
  }
  function setJoinBusy(busy) {
    const b = $('#btn-join-go');
    if (!b) return;
    b.disabled = busy;
    b.textContent = busy ? '연결 중…' : '입장하기';
  }

  function handleStudentData(d, failFn) {
    if (!d || typeof d !== 'object') return;

    if (d.t === 'you') {
      S.myN = d.n;
      S.joined = true;
      S.stuDropAt = 0;
      S.stuNetTries = 0;
      clearTimeout(S.joinTimer);
      clearTimeout(S.stuRetryTimer);
      $('#s-me-name').textContent = S.myName;
      $('#s-me-avatar').innerHTML = avatarMarkup(S.myAvatar);
      setJoinStatus('');
      setJoinBusy(false);
      showJoinRetry(false);
      bannerHide();
      show('student');
      history.replaceState(null, '', location.pathname + '?room=' + S.code);
      S.lastScore = 0;
      $('#s-score').textContent = '0';
      renderStudent();
      return;
    }
    if (d.t === 'roster') { applyRoster(d); renderStudent(); return; }
    if (d.t === 's') { applyTick(d); renderStudent(); return; }
    if (d.t === 'rev') {
      S.phase = 'r';
      S.answer = d.ans === 'X' ? 'X' : 'O';
      renderStudent();
      return;
    }
    if (d.t === 'err') {
      if (failFn) failFn(d.msg || '입장할 수 없습니다.');
      else { toast(d.msg || '입장할 수 없습니다.', 3500); }
      return;
    }
    if (d.t === 'bye') {
      toast('진행자가 방을 닫았습니다.', 3000);
      setTimeout(function () { leaveStudent(true); }, 1400);
    }
  }

  function applyRoster(m) {
    const rows = m.pl || [];
    const ids = {};
    rows.forEach(function (r) {
      const n = r[0], name = r[1], av = r[2];
      ids[n] = 1;
      let p = S.players.get(n);
      if (!p) {
        p = { n: n, name: name, avatar: av, u: 0.5, v: 0.5, score: 0, side: null };
        S.players.set(n, p);
      } else {
        p.name = name;
        p.avatar = av;
      }
    });
    Array.from(S.players.keys()).forEach(function (k) {
      if (!ids[k]) S.players.delete(k);
    });
  }

  function applyTick(m) {
    S.phase = m.ph;
    S.answer = m.ph === 'r' ? (m.ans === 'X' ? 'X' : 'O') : null;
    /* 새 문제가 나오면 내가 쓴 중간 이유도 처음부터 */
    if (m.qn && m.qn !== S.qn) {
      S.qn = m.qn;
      S.myReason = '';
      S.midWanted = null;
    }
    if (m.qt !== undefined) { S.qText = m.qt; S.qNo = m.qn || 1; }
    if (m.ph === 'q') {
      S.timerDur = Number(m.dur) || 0;
      if (typeof m.rem === 'number') { S.rem = m.rem; S.remAt = perf(); }
    } else {
      S.timerDur = 0;
      S.rem = 0;
    }

    const next = new Map();
    (m.pl || []).forEach(function (r) {
      const n = r[0];
      const old = S.players.get(n);
      const p = old || { n: n, name: '참여자', avatar: Object.assign({}, AV_DEFAULT), u: 0.5, v: 0.5, score: 0, side: null, reason: '' };
      p.u = r[1];
      p.v = r[2];
      p.score = r[3];
      p.side = r[4] === 1 ? 'O' : r[4] === 2 ? 'X' : r[4] === 3 ? 'M' : null;
      p.reason = r[5] || '';
      next.set(n, p);
    });
    S.players = next;

    /* 진행자가 자리를 초기화했으면 내 화면의 내 위치도 같이 옮긴다 */
    if (typeof m.rs === 'number' && m.rs !== S.resetSeq) {
      S.resetSeq = m.rs;
      const me = next.get(S.myN);
      if (me) {
        S.me.u = me.u;
        S.me.v = me.v;
        S.midWanted = null;
      }
    }
  }

  function studentList() {
    const out = [];
    const ans = S.phase === 'r' ? S.answer : null;
    S.players.forEach(function (p) {
      const isMe = p.n === S.myN;
      const u = isMe ? S.me.u : p.u;
      const v = isMe ? S.me.v : p.v;
      const sd = sideOf(u);
      out.push({
        id: 'p' + p.n,
        name: p.name,
        avatar: p.avatar,
        u: u,
        v: v,
        side: sd,
        reason: isMe ? S.myReason : (p.reason || ''),
        winner: !!(ans && sd === ans)
      });
    });
    return out;
  }

  function renderStudentArena() {
    stuArena.update(studentList(), { me: 'p' + S.myN, phase: S.phase, answer: S.phase === 'r' ? S.answer : null });
  }

  function renderStudent() {
    // 상단 문제 카드
    const qcard = $('#s-qcard');
    if (S.phase === 'q' || S.phase === 'r') {
      $('#s-qno').textContent = 'Q' + (S.qNo || 1);
      const qt = S.qText || '문제';
      const qtx = $('#s-qtext');
      if (qtx.textContent !== qt) qtx.textContent = qt;
    } else {
      $('#s-qno').textContent = '대기 중';
      $('#s-qtext').textContent = '곧 시작합니다.';
    }
    if (qcard) {
      qcard.classList.toggle('live', S.phase === 'q');
      qcard.classList.toggle('reveal', S.phase === 'r');
    }
    const qstate = $('#s-qstate');
    if (qstate) {
      qstate.textContent = S.phase === 'q' ? '답을 고르세요'
        : S.phase === 'r' ? '정답 공개' : '곧 시작합니다';
    }

    // 힌트
    const hint = $('#s-hint');
    if (S.phase === 'lobby') {
      hint.textContent = '가운데에서 대기';
      hint.classList.remove('hide');
    } else if (S.phase === 'q') {
      hint.textContent = 'O · 중간(이유 필수) · X로 이동';
      hint.classList.toggle('hide', S.moved || S.players.size > 14);
    } else {
      hint.classList.add('hide');
    }

    // 점수
    const me = S.players.get(S.myN);
    const score = me ? me.score : 0;
    const scoreEl = $('#s-score');
    if (String(score) !== scoreEl.textContent) {
      scoreEl.textContent = String(score);
      if (score > S.lastScore) {
        scoreEl.classList.remove('bump');
        void scoreEl.offsetWidth;
        scoreEl.classList.add('bump');
      }
      S.lastScore = score;
    }
    $('#s-count').textContent = S.players.size + '명';

    // 정답 공개 카드 (바뀔 때만 다시 그림)
    const card = $('#s-reveal');
    if (S.phase === 'r' && S.answer) {
      const mySide = sideOf(S.me.u);
      const ok = mySide === S.answer;
      const sig = S.answer + '|' + (mySide || '-');
      if (S.revealSig !== sig) {
        S.revealSig = sig;
        card.hidden = false;
        card.innerHTML = '';
        const b = document.createElement('div');
        b.className = 'big-ans ' + (S.answer === 'O' ? 'o' : 'x');
        b.textContent = '정답은 ' + S.answer;
        const res = document.createElement('div');
        res.className = 'res ' + (ok ? 'win' : 'lose');
        res.textContent = ok ? '정답 · +10점' : (mySide ? '오답 · 다음 문제에서 다시' : '중간 · 점수 없음');
        card.appendChild(b);
        card.appendChild(res);
      }
    } else {
      S.revealSig = '';
      card.hidden = true;
    }

    renderStudentArena();
    updateMidDock();
  }

  function updateStudentTimer() {
    if (S.role !== 'student') return;
    const el = $('#s-timer');
    const off = $('#s-notime');
    if (!el) return;
    if (S.phase !== 'q') {
      if (!el.hidden) el.hidden = true;
      el.classList.remove('urgent');
      if (off && !off.hidden) off.hidden = true;
      return;
    }
    if (!S.timerDur) {
      if (!el.hidden) el.hidden = true;
      el.classList.remove('urgent');
      if (off) off.hidden = false;
      return;
    }
    let rem = S.rem - (perf() - S.remAt);
    if (rem < 0) rem = 0;
    if (off && !off.hidden) off.hidden = true;
    if (rem <= 0) { el.hidden = true; return; }
    el.hidden = false;
    const secs = String(Math.ceil(rem / 1000));
    const numEl = $('#s-timer-num');
    if (numEl.textContent !== secs) numEl.textContent = secs;
    const fill = $('#s-timer-fill');
    if (fill) {
      fill.style.width = Math.max(0, Math.min(100, (rem / (S.timerDur * 1000)) * 100)).toFixed(2) + '%';
    }
    el.classList.toggle('urgent', rem <= 5000);
  }

  let posTimer = null;
  let posLastAt = 0;
  function sendPosNow() {
    posLastAt = now();
    if (S.conn && S.conn.open) {
      try { S.conn.send({ t: 'pos', u: Math.round(S.me.u * 1000) / 1000, v: Math.round(S.me.v * 1000) / 1000 }); } catch (e) {}
    }
  }
  function queuePos() {
    const t = now();
    if (t - posLastAt > 55) { sendPosNow(); return; }
    if (!posTimer) {
      posTimer = setTimeout(function () { posTimer = null; sendPosNow(); }, 60);
    }
  }

  /* 중간 칸은 이유를 적어야만 설 수 있다.
     이유 없이 가운데로 가려 하면 자리를 옮기지 않고 이유 창을 띄운다. */
  function moveMe(u, v, soft) {
    if (S.role !== 'student') return;
    const uv = stuArena.clampUV(u, v);
    if (S.phase === 'q' && sideOf(uv.u) === 'M' && !S.myReason) {
      S.midWanted = uv;
      updateMidDock();
      if (!soft) openReasonSheet(false);
      return;
    }
    applyMe(uv);
  }

  function applyMe(uv) {
    S.midWanted = null;        /* 어딘가로 자리를 잡았으니 대기하던 중간 이동은 취소 */
    S.me.u = uv.u;
    S.me.v = uv.v;
    if (!S.moved) {
      S.moved = true;
      const hint = $('#s-hint');
      if (hint) hint.classList.add('hide');
    }
    renderStudentArena();
    updateMidDock();
    queuePos();
  }

  function sendReason() {
    if (S.conn && S.conn.open) {
      try { S.conn.send({ t: 'why', r: S.myReason }); } catch (e) {}
    }
  }

  function setReasonErr(msg) {
    const e = $('#reason-err');
    if (!e) return;
    e.textContent = msg || '';
    e.classList.toggle('on', !!msg);
  }

  function openReasonSheet() {
    if (S.role !== 'student') return;
    const box = $('#modal-reason');
    if (!box) return;
    const ta = $('#reason-text');
    const mid = sideOf(S.me.u) === 'M';
    if (ta) ta.value = S.myReason || '';
    const t = $('#reason-title');
    if (t) t.textContent = (mid && S.myReason) ? '중간 이유 고치기' : '중간에 서는 이유';
    const sub = $('#reason-sub');
    if (sub) {
      sub.textContent = (mid && S.myReason)
        ? '고친 이유는 메인 화면 말풍선에도 바로 반영됩니다.'
        : '답이 애매하다고 판단한 이유를 적어 주세요. 메인 화면에 말풍선으로 함께 표시됩니다.';
    }
    const btn = $('#reason-submit');
    if (btn) btn.textContent = (mid && S.myReason) ? '이렇게 고치기' : '이유 쓰고 중간에 서기';
    setReasonErr('');
    box.hidden = false;
    setTimeout(function () { try { ta.focus(); } catch (e) {} }, 60);
  }

  function closeReasonSheet() {
    const box = $('#modal-reason');
    if (box) box.hidden = true;
    S.midWanted = null;
    updateMidDock();
  }

  function submitReason(txt) {
    const r = cleanReason(txt);
    if (!r) {
      setReasonErr('이유를 적어야 중간에 설 수 있습니다.');
      return;
    }
    const pend = S.midWanted;
    S.myReason = r;
    sendReason();
    S.midWanted = null;
    const box = $('#modal-reason');
    if (box) box.hidden = true;
    if (pend) {
      applyMe(stuArena.clampUV(pend.u, pend.v));
    } else if (S.phase === 'q' && sideOf(S.me.u) !== 'M') {
      applyMe(stuArena.clampUV(0.5, S.me.v));
    }
    renderStudent();
    updateMidDock();
    toast('이유를 적었습니다. 중간 자리로 이동했습니다.');
  }

  /* 화면 아래 '중간' 버튼 — 이유 쓰기·고치기 */
  function updateMidDock() {
    const dock = $('#s-mid-dock');
    if (!dock) return;
    const inQ = S.phase === 'q';
    dock.hidden = !inQ;
    if (!inQ) return;
    const side = sideOf(S.me.u);
    const mid = side === 'M';
    const bO = $('#s-go-o'), bX = $('#s-go-x');
    if (bO) bO.classList.toggle('on', side === 'O');
    if (bX) bX.classList.toggle('on', side === 'X');
    dock.classList.toggle('on-mid', mid && !!S.myReason);
    dock.classList.toggle('need', mid && !S.myReason);
    const tx = $('#s-mid-tx');
    const cap = $('#s-mid-cap');
    if (!tx) return;
    if (mid && S.myReason) {
      tx.textContent = S.myReason;
      if (cap) cap.textContent = '내 이유 · 눌러서 고치기';
    } else if (mid) {
      tx.textContent = '이유를 적어야 중간에 설 수 있습니다';
      if (cap) cap.textContent = '중간에 서 있는 중 · 이유 필수';
    } else {
      tx.textContent = '애매할 때 · 이유를 쓰고 중간으로';
      if (cap) cap.textContent = '답이 애매하면 중간';
    }
  }

  function studentLost() {
    if (S.role !== 'student') return;
    S.joined = false;
    S.stuDropAt = Date.now();
    bannerShow('연결이 끊겼습니다 — 다시 연결하는 중…', 'warn');
    studentRetry('drop', '');
  }

  function leaveStudent(hard) {
    clearTimeout(S.joinTimer);
    clearTimeout(S.stuRetryTimer);
    S.stuDropAt = 0;
    S.stuLookupN = 0;
    S.stuConnTry = 0;
    bannerHide();
    showJoinRetry(false);
    S.joined = false;
    try { if (S.conn) S.conn.close(); } catch (e) {}
    try { if (S.stuPeer) S.stuPeer.destroy(); } catch (e) {}
    try { if (S.peer) S.peer.destroy(); } catch (e) {}
    S.stuPeer = null;
    S.peer = null;
    S.conn = null;
    S.role = null;
    S.players = new Map();
    S.myN = null;
    S.phase = 'lobby';
    S.myReason = '';
    S.midWanted = null;
    const dock = $('#s-mid-dock');
    if (dock) dock.hidden = true;
    setJoinBusy(false);
    setJoinStatus(hard ? '' : '', false);
    show('join');
    const codeEl = $('#join-code');
    if (codeEl) codeEl.value = S.code || codeEl.value;
  }

  /* ═══════════════════════════════════════════
     문제 편집 / 이벤트
     ═══════════════════════════════════════════ */
  function setEditAnswer(ans) {
    S.editAnswer = ans === 'X' ? 'X' : 'O';
    $$('#qf-answer button').forEach(function (b) {
      const on = b.dataset.ans === S.editAnswer;
      b.classList.toggle('on', on);
      b.classList.toggle('on-o', on && S.editAnswer === 'O');
      b.classList.toggle('on-x', on && S.editAnswer === 'X');
    });
  }

  function openQEdit(idx) {
    S.editIndex = (typeof idx === 'number') ? idx : null;
    const q = S.editIndex === null ? { text: '', answer: 'O' } : S.questions[S.editIndex];
    $('#qedit-title').textContent = S.editIndex === null ? '문제 추가' : '문제 수정';
    $('#qf-text').value = q ? q.text : '';
    setEditAnswer(q ? q.answer : 'O');
    openModal('modal-qedit');
    setTimeout(function () { try { $('#qf-text').focus(); } catch (e) {} }, 60);
  }

  /* ── 캐릭터 고르기 (미리보기 + 4개 탭 × 5개 칩) ── */
  const AV_VIEW_FOR_TAB = { expr: 'head', eyes: 'head', skin: 'head', hair: 'head', body: 'full', style: 'full' };

  function loadSavedAvatar() {
    try {
      const raw = localStorage.getItem(LS_AVATAR);
      if (raw) {
        const v = JSON.parse(raw);
        if (v && typeof v === 'object') return normalizeAvatar(v);
      }
    } catch (e) {}
    return randomAvatar();
  }
  function saveAvatar(a) {
    try { localStorage.setItem(LS_AVATAR, JSON.stringify(normalizeAvatar(a))); } catch (e) {}
  }

  function avSummary(a) {
    return AV_LABEL[a.eyes] + ' · ' + AV_LABEL[a.expr] + ' · ' + AV_LABEL[a.skin] + ' · ' +
      AV_LABEL[a.hair] + ' · ' + AV_LABEL[a.body] + ' · ' + AV_LABEL[a.style];
  }

  function renderAvPreview() {
    const box = $('#av-preview');
    if (!box) return;
    const key = avatarKey(S.pickAv);
    if (box.dataset.avk === key) return;
    box.dataset.avk = key;
    box.innerHTML = avatarMarkup(S.pickAv);
    const nm = $('#av-name');
    if (nm) nm.textContent = avSummary(normalizeAvatar(S.pickAv));
  }

  function renderAvTabs() {
    $$('#av-tabs .av-tab').forEach(function (b) {
      b.classList.toggle('on', b.dataset.tab === S.avTab);
      b.setAttribute('aria-selected', b.dataset.tab === S.avTab ? 'true' : 'false');
    });
  }

  function renderAvOpts() {
    const box = $('#av-opts');
    if (!box) return;
    const key = S.avTab;
    const view = AV_VIEW_FOR_TAB[key] || 'full';
    const cur = normalizeAvatar(S.pickAv);
    box.innerHTML = AV_PART[key].map(function (v) {
      const trial = Object.assign({}, cur);
      trial[key] = v;
      const on = cur[key] === v;
      return '<button type="button" class="av-opt' + (on ? ' on' : '') + '" data-v="' + v + '" role="radio" aria-checked="' + on + '">' +
        '<span class="av-thumb">' + avSVG(trial, { view: view }) + '</span>' +
        '<span class="av-opt-label">' + AV_LABEL[v] + '</span></button>';
    }).join('');
  }

  function setAvPart(v) {
    const cur = normalizeAvatar(S.pickAv);
    if (cur[S.avTab] === v) return;
    cur[S.avTab] = v;
    S.pickAv = cur;
    saveAvatar(S.pickAv);
    renderAvPreview();
    renderAvOpts();
  }

  function buildAvatarPicker() {
    S.pickAv = loadSavedAvatar();
    S.avTab = 'expr';
    renderAvPreview();
    renderAvTabs();
    renderAvOpts();

    const nameEl = $('#join-name');
    try {
      const nk = localStorage.getItem(LS_NICK);
      if (nk && nameEl) nameEl.value = nk;
    } catch (e) {}
  }

  function bindEvents() {
    /* 랜딩 */
    $('#btn-role-host').addEventListener('click', function () { startHost(''); });
    $('#btn-role-student').addEventListener('click', function () {
      show('join');
      setTimeout(function () { $('#join-name').focus(); }, 150);
    });
    $('#btn-join-back').addEventListener('click', function () {
      show('landing');
      history.replaceState(null, '', location.pathname);
    });

    /* 캐릭터 고르기 */
    $('#av-tabs').addEventListener('click', function (e) {
      const b = e.target.closest('.av-tab');
      if (!b || b.dataset.tab === S.avTab) return;
      S.avTab = b.dataset.tab;
      renderAvTabs();
      renderAvOpts();
    });
    $('#av-opts').addEventListener('click', function (e) {
      const b = e.target.closest('.av-opt');
      if (!b) return;
      setAvPart(b.dataset.v);
    });
    $('#btn-av-random').addEventListener('click', function () {
      S.pickAv = randomAvatar();
      saveAvatar(S.pickAv);
      renderAvPreview();
      renderAvOpts();
    });

    /* 참여자 입장 */
    $('#join-code').addEventListener('input', function (e) {
      e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    });
    $('#join-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const code = $('#join-code').value.trim().toUpperCase();
      const name = sanitizeName($('#join-name').value);
      if (code.length < 4) { setJoinStatus('방 코드를 정확히 입력해 주세요.', true); return; }
      $('#join-name').value = name;
      try { localStorage.setItem(LS_NICK, name); } catch (er) {}
      startStudent(code, name, normalizeAvatar(S.pickAv));
    });
    $('#btn-join-retry').addEventListener('click', function () {
      const t = S.lastTry || {};
      const codeEl = $('#join-code');
      const code = String(t.code || (codeEl && codeEl.value) || '').trim().toUpperCase();
      if (code.length < 4) { setJoinStatus('방 코드를 정확히 입력해 주세요.', true); return; }
      const name = t.name || sanitizeName($('#join-name').value);
      const avatar = t.avatar || normalizeAvatar(S.pickAv);
      startStudent(code, name, avatar);
    });
    const nb = $('#net-banner');
    if (nb) nb.addEventListener('click', bannerHide);

    /* 참여자 무대: 누르기 + 끌기로 이동 */
    const stageEl = stuArena.root;
    let dragging = false;

    function stageMove(e) {
      const uv = stuArena.toUV(e.clientX, e.clientY);
      moveMe(uv.u, uv.v, true);
    }

    stageEl.addEventListener('pointerdown', function (e) {
      if (S.role !== 'student' || S.phase === 'r') return;
      dragging = true;
      try { stageEl.setPointerCapture(e.pointerId); } catch (er) {}
      stuArena.ripple(e.clientX, e.clientY);
      stageMove(e);
    });
    stageEl.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      if (S.role !== 'student' || S.phase === 'r') { dragging = false; return; }
      if (e.cancelable) e.preventDefault();
      stageMove(e);
    });
    ['pointerup', 'pointercancel'].forEach(function (t) {
      stageEl.addEventListener(t, function () {
        dragging = false;
        /* 이유 없이 중간으로 왔으면 손을 뗄 때 이유를 묻는다 */
        if (t === 'pointerup' && S.midWanted && S.role === 'student') openReasonSheet();
        if (t === 'pointercancel') S.midWanted = null;
      });
    });

    /* 키보드 */
    document.addEventListener('keydown', function (e) {
      if (S.role !== 'student' || S.phase === 'r') return;
      const key = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(key) < 0) return;
      e.preventDefault();
      const v = stuArena.isVertical();
      const step = 0.07;
      let u = S.me.u;
      let vv = S.me.v;
      if (key === 'ArrowLeft') { if (v) vv -= step; else u -= step; }
      if (key === 'ArrowRight') { if (v) vv += step; else u += step; }
      if (key === 'ArrowUp') { if (v) u -= step; else vv -= step; }
      if (key === 'ArrowDown') { if (v) u += step; else vv += step; }
      moveMe(u, vv, false);
    });

    /* 중간 칸 — 이유 쓰기 · 고치기 */
    const midBtn = $('#s-mid-btn');
    if (midBtn) {
      midBtn.addEventListener('click', function () {
        if (S.role !== 'student') return;
        openReasonSheet();
      });
    }
    /* O · X 빠른 이동 버튼 (손가락으로 끌지 않아도 한 번에) */
    const goO = $('#s-go-o');
    if (goO) {
      goO.addEventListener('click', function () {
        if (S.role !== 'student' || S.phase === 'r') return;
        applyMe(stuArena.clampUV(0.16, S.me.v));
      });
    }
    const goX = $('#s-go-x');
    if (goX) {
      goX.addEventListener('click', function () {
        if (S.role !== 'student' || S.phase === 'r') return;
        applyMe(stuArena.clampUV(0.84, S.me.v));
      });
    }
    const reasonForm = $('#reason-form');
    if (reasonForm) {
      reasonForm.addEventListener('submit', function (e) {
        e.preventDefault();
        submitReason($('#reason-text').value);
      });
    }
    const chips = $('#reason-chips');
    if (chips) {
      chips.addEventListener('click', function (e) {
        const b = e.target.closest('.rchip');
        if (!b) return;
        const ta = $('#reason-text');
        if (!ta) return;
        const t = b.dataset.t || '';
        const cur = ta.value.trim();
        ta.value = cur ? (cur + ' ' + t).slice(0, 60) : t;
        setReasonErr('');
        try { ta.focus(); } catch (er) {}
      });
    }
    const reasonClose = $('#reason-cancel');
    if (reasonClose) {
      reasonClose.addEventListener('click', function () { closeReasonSheet(); });
    }

    /* 방장 버튼 */
    $('#btn-copy').addEventListener('click', copyLink);
    $('#btn-copy2').addEventListener('click', copyLink);

    $('#h-timer-seg').addEventListener('click', function (e) {
      const b = e.target.closest('button');
      if (!b) return;
      S.timerSel = Number(b.dataset.sec) || 0;
      $$('#h-timer-seg button').forEach(function (x) { x.classList.toggle('on', x === b); });
    });

    $('#btn-ask').addEventListener('click', askQuestion);
    $('#btn-reveal').addEventListener('click', revealAnswer);
    $('#btn-next').addEventListener('click', nextQuestion);
    /* 큰 화면 배너 옆 버튼 — 같은 동작 */
    const ask2 = $('#btn-ask2'), rev2 = $('#btn-reveal2'), next2 = $('#btn-next2');
    if (ask2) ask2.addEventListener('click', askQuestion);
    if (rev2) rev2.addEventListener('click', revealAnswer);
    if (next2) next2.addEventListener('click', nextQuestion);
    $('#btn-reset').addEventListener('click', function () {
      resetPositions();
      broadcast(tickMsg());
      S.lastSend = now();
      S.dirty = false;
      renderHost();
      toast('모든 참여자를 가운데로 옮겼습니다.');
    });
    $('#btn-rank').addEventListener('click', function () { renderRank(); openModal('modal-rank'); });
    $('#btn-add-q').addEventListener('click', function () { openQEdit(null); });
    $('#btn-default-q').addEventListener('click', function () {
      if (!window.confirm('저장된 문제를 지우고 기본 15문항으로 바꿀까요?')) return;
      S.questions = freshDefaults();
      S.qi = 0;
      saveQuestions();
      renderHost();
      toast('기본 15문항을 불러왔어요');
    });

    $('#h-qlist').addEventListener('click', function (e) {
      const del = e.target.closest('.q-del');
      const edit = e.target.closest('.q-edit');
      const pick = e.target.closest('.q-pick');
      if (del) {
        const i = Number(del.dataset.i);
        if (!window.confirm('이 문제를 삭제할까요?')) return;
        S.questions.splice(i, 1);
        if (S.qi >= S.questions.length) S.qi = Math.max(0, S.questions.length - 1);
        saveQuestions();
        renderHost();
        return;
      }
      if (edit) { openQEdit(Number(edit.dataset.i)); return; }
      if (pick) {
        if (S.phase !== 'lobby') { toast('지금은 문제를 바꿀 수 없습니다.'); return; }
        S.qi = Number(pick.dataset.i);
        renderHost();
      }
    });

    $('#qedit-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const text = $('#qf-text').value.replace(/\s+/g, ' ').trim().slice(0, 140);
      if (!text) { toast('문제 내용을 입력해 주세요.'); return; }
      if (S.editIndex === null || S.editIndex === undefined) {
        S.questions.push({ text: text, answer: S.editAnswer });
        S.qi = S.questions.length - 1;
      } else {
        S.questions[S.editIndex] = { text: text, answer: S.editAnswer };
      }
      saveQuestions();
      closeModal('modal-qedit');
      renderHost();
      toast('저장했습니다.');
    });

    $('#qf-answer').addEventListener('click', function (e) {
      const b = e.target.closest('button');
      if (!b) return;
      setEditAnswer(b.dataset.ans);
    });

    $$('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { closeModal(b.dataset.close); });
    });
    $$('.modal').forEach(function (m) {
      m.addEventListener('click', function (e) {
        if (e.target !== m) return;
        if (m.id === 'modal-reason') { closeReasonSheet(); return; }
        m.hidden = true;
      });
    });

    /* 크게 보기 — 16:9 프로젝터·TV용 (사이드 패널 접기 + 전체화면) */
    const bigBtn = $('#btn-big');
    if (bigBtn) {
      bigBtn.addEventListener('click', function () {
        const on = document.body.classList.toggle('host-big');
        bigBtn.textContent = on ? '원래 화면' : '크게 보기';
        try {
          if (on && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
          else if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
        } catch (e) {}
        updateHostBoard();
        setTimeout(function () { hostArena.redraw(); }, 160);
      });
    }

    $('#btn-leave').addEventListener('click', function () {
      if (!window.confirm('방을 닫을까요? 참여자 연결이 모두 끊깁니다.')) return;
      try { broadcast({ t: 'bye' }); } catch (e) {}
      S.role = null;
      stopHostWatch();
      bannerHide();
      try { sessionStorage.removeItem(SS_ROOM); } catch (e) {}
      setTimeout(function () {
        try { if (S.peer) S.peer.destroy(); } catch (e) {}
        location.href = location.pathname;
      }, 250);
    });

    /* 창 크기 변경 */
    let resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        hostArena.redraw();
        stuArena.redraw();
      }, 120);
    });
  }

  /* ═══════════════════════════════════════════
     시작
     ═══════════════════════════════════════════ */
  function init() {
    /* 수업 중 원격 진단용 훅 — 콘솔에서 __oxq.diag() / __oxq.drop() */
    window.__oxq = {
      diag: function () {
        return {
          code: S.code, role: S.role, online: !!S.hostOnline,
          players: S.players ? S.players.size : 0,
          route: lastRoute, lastError: lastNetError,
          events: netEvents.slice(-15)
        };
      },
      drop: function () { try { S.peer.destroy(); } catch (e) {} },
      recover: function () { hostRecoverNow('테스트'); }
    };
    applyResetParam();
    S.questions = loadQuestions();
    buildAvatarPicker();
    bindEvents();

    setInterval(hostLoop, 100);
    setInterval(updateStudentTimer, 100);

    const params = new URLSearchParams(location.search);
    const room = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (room) {
      show('join');
      $('#join-code').value = room;
      setTimeout(function () { try { $('#join-name').focus(); } catch (e) {} }, 220);
    } else {
      show('landing');
    }
  }

  window.addEventListener('error', function (e) {
    const f = document.getElementById('fatal');
    if (!f) return;
    f.hidden = false;
    f.textContent = '오류가 발생했습니다: ' + (e.message || '알 수 없는 오류');
    setTimeout(function () { f.hidden = true; }, 8000);
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
