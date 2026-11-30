/* 拾词 · 我的英语单词本
 * 纯前端应用：本地词库 dict.js + 在线词典/翻译 API，数据存 localStorage。
 */
'use strict';

/* ---------------- 基础工具 ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const DAY = 86400000;
const STORE_KEY = 'shici.v1';
const INTERVALS = [0, 1, 2, 4, 7, 15, 30, 60, 120]; // 记忆阶段 0..8，下次间隔（天）
const MAX_STAGE = INTERVALS.length - 1;
const IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
const KBD_SAVE = IS_MAC ? '⌘S' : 'Ctrl+S';
const PRESET_TAGS = ['高频', '易混词', '熟词僻义', '写作', '口语', '听力', '阅读'];

// 首页「今日热词」：大学生口语 / 写作常用、但不算最基础的词
const HOT_WORDS = [
  'serendipity', 'ephemeral', 'resilient', 'ambiguous', 'inevitable', 'profound',
  'subtle', 'coherent', 'rigorous', 'feasible', 'versatile', 'meticulous',
  'pragmatic', 'skeptical', 'spontaneous', 'intricate', 'notorious', 'plausible',
  'reluctant', 'thrive', 'endure', 'embrace', 'perceive', 'acquire',
  'assess', 'advocate', 'anticipate', 'comprehensive', 'crucial', 'diverse',
  'elaborate', 'emerge', 'facilitate', 'generate', 'imply', 'implement',
  'innovate', 'justify', 'maintain', 'sustain',
];

// 词库补充：常见粗俗语 / 俚语 / 网络用语 / 口语缩写（词表类词典通常不收）
const EXTRA_WORDS = {
  fuck: ['', [['v', '（粗俗）性交；弄坏、搞砸'], ['int', '（粗俗）他妈的']], ['粗俗'], []],
  shit: ['', [['n', '（粗俗）屎；废话'], ['int', '（粗俗）该死']], ['粗俗'], []],
  bitch: ['', [['n', '（粗俗）母狗；泼妇']], ['粗俗'], []],
  bastard: ['', [['n', '（粗俗）混蛋、王八蛋']], ['粗俗'], []],
  damn: ['', [['adj', '该死的'], ['adv', '非常、极其'], ['v', '谴责；诅咒']], ['粗俗'], []],
  hell: ['', [['n', '地狱；见鬼'], ['int', '见鬼']], ['口语'], []],
  crap: ['', [['n', '（粗俗）废话；垃圾'], ['adj', '糟糕的']], ['粗俗'], []],
  ass: ['', [['n', '（粗俗）屁股；蠢货']], ['粗俗'], []],
  dick: ['', [['n', '（粗俗）阴茎；混蛋']], ['粗俗'], []],
  screw: ['', [['v', '拧；搞砸；（粗俗）性交'], ['n', '螺丝']], ['粗俗'], []],
  horny: ['', [['adj', '欲火中烧的；性急的']], ['粗俗'], []],
  porn: ['', [['n', '色情作品']], ['口语'], []],
  sexy: ['', [['adj', '性感的；有魅力的']], ['口语'], []],
  naked: ['', [['adj', '裸体的；赤裸的']], ['口语'], []],
  hookup: ['', [['n', '约炮；勾搭；连接']], ['俚语'], []],
  'one-night stand': ['', [['n', '一夜情']], ['俚语'], []],
  'make out': ['', [['v', '亲热；辨认出；理解']], ['俚语'], []],
  meme: ['', [['n', '梗、表情包；模因']], ['网络'], []],
  vibe: ['', [['n', '氛围、感觉；情绪']], ['网络'], []],
  cringe: ['', [['adj', '令人尴尬的'], ['v', '畏缩、难为情']], ['网络'], []],
  flex: ['', [['v', '炫耀；弯曲'], ['n', '炫耀']], ['网络'], []],
  ghost: ['', [['v', '（网络）突然不回消息、放鸽子'], ['n', '鬼；幽灵']], ['网络'], []],
  sus: ['', [['adj', '可疑的、不对劲的']], ['网络'], []],
  simp: ['', [['n', '（网络）舔狗'], ['v', '过度讨好']], ['网络'], []],
  hype: ['', [['n', '炒作、热度'], ['v', '大肆宣传']], ['网络'], []],
  salty: ['', [['adj', '恼火的、酸的；咸的']], ['网络'], []],
  savage: ['', [['adj', '毒舌的、凶悍的；野蛮的']], ['网络'], []],
  goat: ['', [['n', '山羊；（GOAT）史上最佳']], ['网络'], []],
  rizz: ['', [['n', '（网络）搭讪魅力、撩人技巧']], ['网络'], []],
  slay: ['', [['v', '（网络）表现惊艳；杀死']], ['网络'], []],
  lowkey: ['', [['adv', '低调地；有点'], ['adj', '低调的']], ['网络'], []],
  fomo: ['', [['n', '错失恐惧症']], ['网络'], []],
  yolo: ['', [['int', '人生只有一次、及时行乐']], ['网络'], []],
  gonna: ['', [['v', '（口语）going to 的缩写：将要']], ['口语'], []],
  wanna: ['', [['v', '（口语）want to 的缩写：想要']], ['口语'], []],
  gotta: ['', [['v', '（口语）got to 的缩写：必须']], ['口语'], []],
  "ain't": ['', [['v', '（口语）am/is/are/has not 的缩写']], ['口语'], []],
  lol: ['', [['int', '（网络）大笑']], ['口语'], []],
  omg: ['', [['int', '（网络）我的天']], ['口语'], []],
  btw: ['', [['adv', '（网络）顺便说一句']], ['口语'], []],
  tbh: ['', [['adv', '（网络）说实话']], ['口语'], []],
  idk: ['', [['v', '（网络）我不知道']], ['口语'], []],
  fyi: ['', [['adv', '（网络）供参考']], ['口语'], []],
  asap: ['', [['adv', '尽快']], ['口语'], []],
  aka: ['', [['adv', '又名、亦称']], ['口语'], []],
};
Object.assign(window.DICT || (window.DICT = {}), EXTRA_WORDS);

const STUDY_BOOKS = [
  { key: '四级', label: '四级' },
  { key: '六级', label: '六级' },
  { key: '考研', label: '考研' },
  { key: '托福', label: '托福' },
  { key: '雅思', label: '雅思' },
  { key: 'GRE', label: 'GRE' },
  { key: 'SAT', label: 'SAT' },
  { key: '高中', label: '高中' },
  { key: '__book__', label: '生词本' },
];

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fmtDate = (ts) => { const d = new Date(ts); return `${todayKey(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const shortDate = (ts) => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()}`; };
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

const ICONS = {
  speaker: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7"/><path d="M18.5 6a9 9 0 010 12"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3"/></svg>',
  sun: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/></svg>',
  auto: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 8a4 4 0 000 8z" fill="currentColor" stroke="none"/></svg>',
  book: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 016.5 3H20v18H6.5A2.5 2.5 0 004 18.5v-13z"/><path d="M4 18.5A2.5 2.5 0 016.5 16H20"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5 13.8 11.3 12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z"/><path d="M19 15l.9 2.1 2.1.9-2.1.9L19 21l-.9-2.1-2.1-.9 2.1-.9L19 15z"/></svg>',
};

const POS_ZH = {
  n: '名词', v: '动词', vt: '动词', vi: '动词', adj: '形容词', a: '形容词', adv: '副词', ad: '副词',
  prep: '介词', conj: '连词', pron: '代词', num: '数词', art: '冠词', int: '感叹词', aux: '助动词', abbr: '缩写',
  noun: '名词', verb: '动词', adjective: '形容词', adverb: '副词', pronoun: '代词', preposition: '介词',
  conjunction: '连词', interjection: '感叹词', numeral: '数词', article: '冠词', determiner: '限定词',
  'proper noun': '专有名词', exclamation: '感叹词', abbreviation: '缩写', auxiliary: '助动词',
};

/* ---------------- 状态 ---------------- */
const state = loadState();
const ui = { tab: 'lookup', result: null, session: null, openRow: null, lastQuery: '', study: null, hotOffset: 0, recentOpen: false, challengeQuiz: null, vocabQuiz: null, quoteOffset: 0, lookupSeq: 0 };

function normalizeStudy(x) {
  const st = x && typeof x === 'object' ? x : {};
  return {
    book: typeof st.book === 'string' && STUDY_BOOKS.some((b) => b.key === st.book) ? st.book : '四级',
    goal: Number.isFinite(st.goal) && st.goal >= 5 && st.goal <= 500 ? Math.round(st.goal) : 20,
    words: st.words && typeof st.words === 'object' ? st.words : {},
    day: typeof st.day === 'string' ? st.day : '',
    newToday: Number.isFinite(st.newToday) ? st.newToday : 0,
    log: st.log && typeof st.log === 'object' ? st.log : {},
    quiz: {
      total: Number.isFinite(st.quiz && st.quiz.total) ? st.quiz.total : 0,
      correct: Number.isFinite(st.quiz && st.quiz.correct) ? st.quiz.correct : 0,
    },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.version === 1 && Array.isArray(s.entries)) {
        s.history = Array.isArray(s.history) ? s.history : [];
        s.settings = s.settings || { theme: 'auto' };
        s.study = normalizeStudy(s.study);
        s.exam = s.exam && typeof s.exam === 'object' ? { name: s.exam.name || '', date: s.exam.date || '' } : { name: '', date: '' };
        s.challenge = s.challenge && typeof s.challenge === 'object' ? { day: s.challenge.day || '', score: s.challenge.score || 0 } : { day: '', score: 0 };
        s.vocab = s.vocab && typeof s.vocab === 'object' ? { score: s.vocab.score || null, at: s.vocab.at || 0 } : { score: null, at: 0 };
        s.reader = typeof s.reader === 'string' ? s.reader : '';
        s.achievements = Array.isArray(s.achievements) ? s.achievements : [];
        s.profile = s.profile && typeof s.profile === 'object' ? { name: s.profile.name || '', onboarded: !!s.profile.onboarded } : { name: '', onboarded: false };
        return s;
      }
    }
  } catch (e) { console.warn('读取本地数据失败', e); }
  return { version: 1, entries: [], history: [], settings: { theme: 'auto' }, study: normalizeStudy(), exam: { name: '', date: '' }, challenge: { day: '', score: 0 }, vocab: { score: null, at: 0 }, reader: '', achievements: [], profile: { name: '', onboarded: false } };
}

const saveState = () => {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch (e) { toast('保存失败：浏览器存储空间不足'); }
  updateBadges();
};

/* ---------------- 查询缓存：重复查同一个词直接秒开 ---------------- */
const QCACHE_KEY = 'shici.qcache.v1';
let qcache = loadQCache();
function loadQCache() {
  try {
    const o = JSON.parse(localStorage.getItem(QCACHE_KEY) || '{}');
    return o && typeof o === 'object' ? o : {};
  } catch (e) { return {}; }
}
function cacheGet(q) {
  const k = q.trim().toLowerCase();
  const c = qcache[k];
  if (!c) return null;
  if (Date.now() - c.at > 30 * DAY) { delete qcache[k]; return null; }
  return c.data;
}
function cachePut(q, data) {
  const k = q.trim().toLowerCase();
  qcache[k] = { at: Date.now(), data };
  const keys = Object.keys(qcache);
  if (keys.length > 400) {
    keys.sort((a, b) => qcache[a].at - qcache[b].at).slice(0, keys.length - 400).forEach((x) => delete qcache[x]);
  }
  try { localStorage.setItem(QCACHE_KEY, JSON.stringify(qcache)); } catch (e) { /* 满了就算了 */ }
}

/* ---------------- 通用 UI ---------------- */
let toastTimer = null;
function toast(msg, action) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>` + (action ? `<button type="button">${esc(action.label)}</button>` : '');
  if (action) el.querySelector('button').onclick = () => { action.fn(); hideToast(); };
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, action ? 6000 : 2400);
}
function hideToast() { $('#toast').classList.remove('show'); }

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function decodeEntities(s) {
  const el = document.createElement('textarea');
  el.innerHTML = s;
  return el.value;
}

function fetchWithTimeout(url, ms = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  return fetch(url, { signal: ctrl.signal, cache: 'no-store' }).finally(() => clearTimeout(t));
}

/* ---------------- 主题 ---------------- */
function applyTheme() {
  const t = state.settings.theme || 'auto';
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.dataset.theme = t;
  const btn = $('#themeBtn');
  btn.innerHTML = ICONS[t === 'dark' ? 'moon' : t === 'light' ? 'sun' : 'auto'];
  btn.title = t === 'auto' ? '主题：跟随系统（点击切换）' : `主题：${t === 'dark' ? '深色' : '浅色'}（点击切换）`;
  const meta = document.querySelector('meta[name="theme-color"]');
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  if (meta) meta.setAttribute('content', dark ? '#14110d' : '#f6f2ea');
}
function cycleTheme() {
  const t = document.documentElement.dataset.theme;
  const isDark = t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  state.settings.theme = isDark ? 'light' : 'dark';
  applyTheme();
  saveState();
  toast(isDark ? '浅色模式' : '深色模式');
}

/* ---------------- 朗读 ---------------- */
function speak(text, audioUrl) {
  if (audioUrl) {
    const a = new Audio(audioUrl);
    a.play().catch(() => speechSynthesisSpeak(text));
    return;
  }
  speechSynthesisSpeak(text);
}
function speechSynthesisSpeak(text) {
  if (!('speechSynthesis' in window)) { toast('这个浏览器不支持朗读'); return; }
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = 0.95;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch (e) { toast('朗读失败'); }
}

/* ---------------- 查词 ---------------- */
function getLocal(word) {
  const dict = window.DICT || {};
  const v = dict[word.trim().toLowerCase()];
  if (!v) return null;
  return {
    word: v[0],
    phonetic: v[1] || '',
    senses: (v[2] || []).map(([pos, m]) => ({ pos, m })),
    tags: v[3] || [],
    forms: v[4] || [],
  };
}

// 常见词形还原：apples → apple，running → run(ning)，studied → study
function guessLemmas(word) {
  const w = word.toLowerCase();
  const out = [];
  if (w.endsWith('ies')) out.push(w.slice(0, -3) + 'y');
  if (w.endsWith('ied')) out.push(w.slice(0, -3) + 'y');
  if (w.endsWith('es')) out.push(w.slice(0, -2));
  if (w.endsWith('ed')) out.push(w.slice(0, -2), w.slice(0, -1));
  if (w.endsWith('ing')) out.push(w.slice(0, -3), w.slice(0, -3) + 'e');
  if (w.endsWith('s')) out.push(w.slice(0, -1));
  return [...new Set(out)].filter((x) => x.length >= 2);
}

// 编辑距离（允许相邻字母互换算 1 步，专治 supreior → superior 这类手滑）
function editDistance(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 9;
  const dp = [];
  for (let i = 0; i <= m; i++) dp.push(new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

// 本地词库里找最像的词：只接受差 1 步的，避免瞎推荐
function findSuggestion(word) {
  const dict = window.DICT || {};
  const w = (word || '').toLowerCase().trim();
  if (!/^[a-z][a-z'-]{2,}$/.test(w)) return '';
  let best = '', bestD = 9;
  for (const k in dict) {
    if (k[0] !== w[0]) continue;
    if (Math.abs(k.length - w.length) > 2) continue;
    const d = editDistance(w, k);
    if (d < bestD) { bestD = d; best = k; if (d === 1) break; }
  }
  return bestD <= 1 ? best : '';
}

// 形近词：同首字母、长度相近、编辑距离 1-2
function nearbyWords(word) {
  const w = String(word || '').toLowerCase().trim();
  if (!/^[a-z]{3,}$/.test(w)) return [];
  const dict = window.DICT || {};
  const out = [];
  for (const k in dict) {
    if (k === w || k[0] !== w[0]) continue;
    if (Math.abs(k.length - w.length) > 2) continue;
    const d = editDistance(w, k);
    if (d >= 1 && d <= 2) out.push([d, k]);
  }
  out.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
  return out.slice(0, 4).map((x) => x[1]);
}

// 近义词：第一条中文释义里有相同的释义片段
function similarWords(word) {
  const local = getLocal(word);
  if (!local || !local.senses.length) return [];
  const mine = local.senses.slice(0, 2).map((s) => ({
    pos: s.pos,
    tokens: s.m.split(/[、，；]/).map((x) => x.trim()).filter((x) => x.length >= 2).slice(0, 3),
  })).filter((x) => x.tokens.length);
  if (!mine.length) return [];
  const dict = window.DICT || {};
  const w = String(word).toLowerCase();
  const out = [];
  for (const k in dict) {
    if (k === w) continue;
    const senses = dict[k][2] || [];
    let hit = false;
    for (const s of senses.slice(0, 2)) {
      const info = mine.find((m) => m.pos === s[0]) || mine.find((m) => !m.pos);
      if (!info) continue;
      if (info.tokens.some((t) => s[1].includes(t))) { hit = true; break; }
    }
    if (hit) out.push(k);
    if (out.length >= 12) break;
  }
  return out.slice(0, 3);
}

// 生成单词海报
function makePoster(r) {
  const c = document.createElement('canvas');
  c.width = 900;
  c.height = 1200;
  const g = c.getContext('2d');
  g.fillStyle = '#f6f2ea';
  g.fillRect(0, 0, c.width, c.height);
  // 边框与装饰
  g.strokeStyle = 'rgba(29,26,20,.14)';
  g.lineWidth = 2;
  g.strokeRect(40, 40, c.width - 80, c.height - 80);
  g.fillStyle = '#a33b2b';
  g.fillRect(80, 96, 64, 6);
  g.fillStyle = '#1d1a14';
  g.font = '600 34px "Songti SC", serif';
  g.fillText('拾 词', 80, 160);
  g.font = '400 20px "PingFang SC", sans-serif';
  g.fillStyle = '#8f8877';
  g.fillText('SHICI · 我的英语词典', 80, 196);

  const word = String(r.word || r.text || '');
  let size = 110;
  g.font = `600 ${size}px Georgia, "Iowan Old Style", serif`;
  while (g.measureText(word).width > 700 && size > 54) {
    size -= 8;
    g.font = `600 ${size}px Georgia, "Iowan Old Style", serif`;
  }
  g.fillStyle = '#1d1a14';
  g.fillText(word, 80, 380);

  if (r.phonetic) {
    g.font = '400 28px Georgia, serif';
    g.fillStyle = '#8f8877';
    g.fillText('/' + r.phonetic + '/', 80, 432);
  }

  g.strokeStyle = 'rgba(163,59,43,.35)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(80, 480);
  g.lineTo(820, 480);
  g.stroke();

  g.fillStyle = '#1d1a14';
  g.font = '500 34px "PingFang SC", sans-serif';
  let y = 560;
  const senses = (r.senses || []).slice(0, 3);
  for (const s of senses) {
    const label = posLabel(s.pos);
    g.fillStyle = '#a33b2b';
    g.font = '500 26px "Songti SC", serif';
    g.fillText(label, 80, y);
    g.fillStyle = '#1d1a14';
    g.font = '500 34px "PingFang SC", sans-serif';
    const text = s.m;
    let line = '';
    let yy = y;
    for (const ch of text) {
      if (g.measureText(line + ch).width > 620) {
        g.fillText(line, 170, yy);
        line = ch;
        yy += 48;
      } else {
        line += ch;
      }
    }
    if (line) g.fillText(line, 170, yy);
    y = yy + 64;
    if (y > 980) break;
  }

  g.fillStyle = '#8f8877';
  g.font = '400 22px "PingFang SC", sans-serif';
  g.fillText('zjsbig.github.io/shici', 80, 1100);
  g.fillStyle = '#a33b2b';
  g.font = '500 22px "Songti SC", serif';
  g.fillText('日 拱 一 卒', 720, 1100);

  const a = document.createElement('a');
  a.download = '拾词-' + word.replace(/[^\w-]+/g, '_') + '.png';
  a.href = c.toDataURL('image/png');
  a.click();
  toast('海报已生成');
}

function posAbbr(p) {
  const k = String(p || '').toLowerCase();
  const map = { n: 'n.', v: 'v.', vt: 'v.', vi: 'v.', adj: 'adj.', a: 'adj.', adv: 'adv.', ad: 'adv.', prep: 'prep.', conj: 'conj.', pron: 'pron.', num: 'num.', int: 'int.', art: 'art.', aux: 'aux.', abbr: 'abbr.' };
  return map[k] || String(p || '');
}

function posLabel(p) {
  if (!p) return '译';
  return POS_ZH[p] || POS_ZH[p.toLowerCase()] || p.toUpperCase();
}

function sensesToZh(senses) {
  return (senses || []).map((s) => (s.pos ? s.pos + '. ' : '') + s.m).join('；');
}

function firstSenseText(e) {
  if (e.senses && e.senses.length) return e.senses[0].m;
  return e.zh || '';
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// 在例句里标出查的那个词（含常见变形）
function highlightWord(text, word) {
  const w = (word || '').trim();
  if (!w) return esc(text);
  const parts = w.split(/\s+/).filter(Boolean).map(escapeRe);
  if (!parts.length) return esc(text);
  const re = new RegExp('\\b(' + parts.join('\\s+') + '(?:s|es|ed|d|ing)?)\\b', 'gi');
  return esc(text).replace(re, '<mark class="hl">$1</mark>');
}

function youdaoAudio(word, type) {
  return 'https://dict.youdao.com/dictvoice?audio=' + encodeURIComponent(word) + '&type=' + type;
}

function classify(q) {
  const t = q.trim();
  if (/[一-鿿]/.test(t)) return 'zh'; // 中文：反向查词
  const words = t.split(/\s+/);
  const cleaned = t.replace(/^[^A-Za-z]+|[^A-Za-z'’\- ]+$/g, '').trim();
  if (cleaned && getLocal(cleaned)) return 'word'; // 本地词库里有，就是词/短语
  if (words.length <= 2 && /^[A-Za-z][A-Za-z'’\- ]*$/.test(t)) return 'word';
  return 'sentence';
}

// 中文 → 英文：扫本地词库的释义，按“完全匹配 > 开头匹配 > 包含”排序
function reverseLookup(q) {
  const needle = String(q || '').trim();
  if (!needle) return [];
  const dict = window.DICT || {};
  const out = [];
  for (const k in dict) {
    const v = dict[k];
    const senses = v[2] || [];
    let best = 0;
    let hit = null;
    for (const [pos, m] of senses) {
      const s = String(m || '');
      const tokens = s.split(/[、，；;,/]/).map((x) => x.trim()).filter(Boolean);
      let score = 0;
      if (s === needle || tokens.includes(needle)) score = 100;
      else if (s.startsWith(needle)) score = 80;
      else if (s.includes(needle)) score = 60;
      if (score > best) { best = score; hit = { pos, m: s }; }
    }
    if (best) {
      out.push({
        word: v[0] || k,
        phonetic: v[1] || '',
        sense: hit ? hit.m : (senses[0] ? senses[0][1] : ''),
        pos: hit ? hit.pos : '',
        tags: v[3] || [],
        score: best + Math.max(0, 20 - String(v[0] || k).length),
      });
    }
  }
  out.sort((a, b) => b.score - a.score || a.word.length - b.word.length || a.word.localeCompare(b.word));
  const seen = new Set();
  const res = [];
  for (const x of out) {
    if (seen.has(x.word)) continue;
    seen.add(x.word);
    res.push(x);
    if (res.length >= 30) break;
  }
  return res;
}

async function fetchTranslate(text, pair = 'en|zh-CN') {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(pair)}`;
  const res = await fetchWithTimeout(url, 10000);
  if (!res.ok) throw new Error('翻译服务没有响应');
  const j = await res.json();
  if (j.quotaFinished) throw new Error('今天的免费翻译额度用完了');
  const raw = j?.responseData?.translatedText;
  if (!raw || (j.responseStatus && j.responseStatus >= 400)) {
    throw new Error(j.responseDetails || '翻译失败');
  }
  const text2 = decodeEntities(raw);
  const seen = new Set([text2.toLowerCase()]);
  const alt = [];
  for (const m of j.matches || []) {
    const t = decodeEntities(m.translation || '').trim();
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    alt.push(t);
    if (alt.length >= 2) break;
  }
  return { text: text2, alt };
}

async function fetchDictApi(word) {
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`;
  const res = await fetchWithTimeout(url, 8000);
  if (!res.ok) return null;
  const data = await res.json();
  if (!Array.isArray(data) || !data.length) return null;
  const out = { phonetic: '', audio: '', defs: [], examples: [] };
  for (const entry of data) {
    if (!out.phonetic && entry.phonetic) out.phonetic = entry.phonetic;
    for (const p of entry.phonetics || []) {
      if (p.text && !out.phonetic) out.phonetic = p.text;
      if (p.audio && !out.audio) out.audio = p.audio;
    }
    for (const m of entry.meanings || []) {
      for (const d of m.definitions || []) {
        if (out.defs.length < 4 && d.definition) out.defs.push({ pos: m.partOfSpeech || '', text: d.definition });
        if (d.example && out.examples.length < 3 && !out.examples.some((x) => x.en === d.example)) {
          out.examples.push({ en: d.example });
        }
      }
    }
  }
  out.phonetic = (out.phonetic || '').replace(/^\/+|\/+$/g, '');
  return out;
}

function findEntryByText(text) {
  const k = text.trim().toLowerCase();
  return state.entries.find((e) => e.text.trim().toLowerCase() === k);
}

// 词库释义改版后，把生词本里已有单词的旧释义刷新成新的精简版
function refreshSavedSenses() {
  let changed = false;
  for (const e of state.entries || []) {
    if (e.type !== 'word') continue;
    let local = getLocal(e.text);
    if (!local) {
      for (const cand of guessLemmas(e.text)) {
        const l = getLocal(cand);
        if (l) { local = l; break; }
      }
    }
    if (!local) continue;
    const senses = local.senses.slice(0, 3).map((s) => ({ pos: s.pos, m: s.m }));
    const zh = sensesToZh(senses);
    if (JSON.stringify(e.senses || []) !== JSON.stringify(senses) || e.zh !== zh) {
      e.senses = senses;
      e.zh = zh;
      if (local.tags && local.tags.length) e.exams = local.tags;
      if (local.forms && local.forms.length) e.forms = local.forms;
      changed = true;
    }
  }
  if (changed) saveState();
}

function pushHistory(q) {
  state.history = state.history.filter((h) => h.q.toLowerCase() !== q.toLowerCase());
  state.history.unshift({ q, at: Date.now() });
  state.history = state.history.slice(0, 30);
  saveState();
  renderRecent();
}

function buildWordResult(q, word, local, extra = {}, opts = {}) {
  const d = extra.dict || null;
  const t = extra.trans || null;
  const senses = local ? local.senses.map((s) => ({ pos: s.pos, m: s.m })) : [];
  const onlineZh = t ? (t.text || '') : '';
  if (!local && onlineZh) {
    const firstPos = d && d.defs && d.defs[0] ? d.defs[0].pos : '';
    senses.push({ pos: firstPos || '', m: onlineZh });
  }
  const merged = senses.slice(0, 8);
  return {
    type: 'word',
    text: q,
    word,
    phonetic: (local && local.phonetic) || (d && d.phonetic) || '',
    senses: merged,
    tags: (local && local.tags) || [],
    forms: (local && local.forms) || [],
    defs: (d && d.defs) || [],
    examples: (d && d.examples) || [],
    audio: (d && d.audio) || '',
    altZh: !local && onlineZh && !merged.some((s) => s.m.includes(onlineZh) || onlineZh.includes(s.m)) ? onlineZh : '',
    source: local ? 'local' : 'online',
    lemma: opts.lemma || '',
    pending: !!opts.pending,
    note: opts.note || '',
  };
}

async function doLookup(q, opts = {}) {
  q = q.trim();
  if (!q) return;
  ui.lastQuery = q;
  if (opts.fill === false) {
    const qi = $('#q');
    if (qi) qi.value = '';
  } else {
    $('#q').value = q;
  }
  switchTab('lookup');
  const type = classify(q);
  const cached = cacheGet(q);
  const seq = ++ui.lookupSeq; // 只让最后一次查询渲染，防止慢响应覆盖新结果
  const show = (r) => { if (seq !== ui.lookupSeq) return; ui.result = r; renderResult(r); };
  const done = (r) => { if (seq !== ui.lookupSeq) return; show(r); pushHistory(q); };

  // 中文查英文
  if (type === 'zh') {
    if (cached) { done(cached); return; }
    renderResult({ loading: true });
    const matches = reverseLookup(q);
    let trans = null;
    try { trans = await fetchTranslate(q, 'zh-CN|en'); } catch (e) { /* 离线时只用本地反查 */ }
    const r = {
      type: 'zh', text: q, matches,
      online: trans ? trans.text : '',
      onlineAlt: trans ? (trans.alt || []) : [],
    };
    done(r);
    cachePut(q, r);
    return;
  }

  if (type === 'word') {
    const word = q.replace(/[^A-Za-z'’\- ]+$/g, '').trim();

    // 1) 本地词库先出结果（包括 apples → apple 这种变形）
    let local = getLocal(word);
    let lemma = '';
    if (!local) {
      for (const cand of guessLemmas(word)) {
        const l = getLocal(cand);
        if (l) { local = l; lemma = cand; break; }
      }
    }

    if (local) {
      const quick = buildWordResult(q, word, local, {}, { pending: true, lemma });
      done(quick); // 立即渲染，不用等网络
      const [d, t] = await Promise.allSettled([fetchDictApi(local.word || word), fetchTranslate(word)]);
      const extra = {
        dict: d.status === 'fulfilled' ? d.value : null,
        trans: t.status === 'fulfilled' ? t.value : null,
      };
      // 在线补充渲染前，保住用户可能已经输入的笔记和标签
      const keepNote = $('#noteInput')?.value || '';
      const keepTags = $('#tagsInput')?.value || '';
      const full = buildWordResult(q, word, local, extra, { lemma });
      show(full);
      if (keepNote || keepTags) {
        const ni = $('#noteInput'); if (ni && keepNote) ni.value = keepNote;
        const ti = $('#tagsInput'); if (ti && keepTags) ti.value = keepTags;
      }
      cachePut(q, full);
      return;
    }

    // 2) 本地没有：用缓存，或者在线查
    if (cached) {
      // 老缓存里可能没有拼写建议，补一下
      if (!cached.suggestion && !cached.defs?.length) cached.suggestion = findSuggestion(word);
      done(cached);
      return;
    }
    renderResult({ loading: true });
    try {
      const [d, t] = await Promise.allSettled([fetchDictApi(word), fetchTranslate(word)]);
      const dict = d.status === 'fulfilled' ? d.value : null;
      const trans = t.status === 'fulfilled' ? t.value : null;
      if (!dict && !trans) {
        renderResult({ error: '这个词没查到，网络也可能有点慢。', query: q, suggestion: findSuggestion(word) });
        return;
      }
      const r = buildWordResult(q, word, null, { dict, trans });
      if (!dict) {
        // 词典都查不到，多半是拼写错了，给个本地词库里的相近词
        r.suggestion = findSuggestion(word);
        if (!r.suggestion) r.note = '词库里没有这个词，英文词典也没收录，检查一下拼写？';
      }
      done(r);
      cachePut(q, r);
    } catch (e) {
      renderResult({ error: (e && e.message) || '查询失败，稍后再试', query: q, suggestion: findSuggestion(word) });
    }
    return;
  }

  // 句子
  if (cached) { done(cached); return; }
  renderResult({ loading: true });
  try {
    if (q.length > 480) throw new Error('句子太长了，先分成两三句再查吧');
    const trans = await fetchTranslate(q);
    let altZh = (trans.alt || [])[0] || '';
    if (altZh && (trans.text.includes(altZh) || altZh.includes(trans.text))) altZh = '';
    const r = {
      type: 'sentence', text: q, zh: trans.text, altZh,
      senses: [], defs: [], examples: [], audio: '', source: 'online',
    };
    done(r);
    cachePut(q, r);
  } catch (e) {
    renderResult({ error: (e && e.message) || '翻译失败，稍后再试', query: q });
  }
}

function renderResult(r) {
  const el = $('#result');
  if (!r) { el.innerHTML = ''; return; }
  if (r.loading) {
    el.innerHTML = `<div class="card skeleton"><div class="sk-line w40"></div><div class="sk-line w90"></div><div class="sk-line w70"></div></div>`;
    return;
  }
  if (r.error) {
    el.innerHTML = `<div class="card"><p class="error-box">${esc(r.error)}</p>
      ${suggestHtml(r)}
      <p class="hint">“${esc(r.query || '')}” 没查成功。检查网络，或者换个拼写再试。</p></div>`;
    bindResultEvents(r);
    return;
  }
  if (r.type === 'zh') { renderZhResult(r); return; }
  const saved = findEntryByText(r.text);
  if (r.type === 'sentence') renderSentenceResult(r, saved);
  else renderWordResult(r, saved);
}

/* 中文 → 英文结果 */
function renderZhResult(r) {
  const el = $('#result');
  const rows = (r.matches || []).map((m) => `<button class="zh-row" type="button" data-lookup-word="${esc(m.word)}">
      <span class="zh-word">${esc(m.word)}</span>
      <span class="zh-ph">${m.phonetic ? `/${esc(m.phonetic)}/` : ''}</span>
      <span class="zh-sense">${esc(m.sense)}</span>
    </button>`).join('');
  const online = (r.online || '').trim();
  const onlineWord = (online.split(/[;；,，]/).map((x) => x.trim()).find((x) => /^[A-Za-z][A-Za-z'’\- ]*$/.test(x)) || '');
  el.innerHTML = `<div class="card zh-card">
    <div class="section-label">中 文 查 词</div>
    <div class="zh-query">“${esc(r.text)}”</div>
    <p class="hint">${r.matches && r.matches.length
      ? `本地词库找到 ${r.matches.length} 个相关词，按相关度排序；点一行看详情。`
      : '本地词库没有直接匹配，试试下面的在线翻译。'}</p>
    ${rows ? `<div class="zh-list">${rows}</div>` : ''}
    ${online ? `<div class="zh-online">
      <span class="section-label">在 线 翻 译</span>
      <div class="zh-online-row"><b>${esc(online)}</b>${onlineWord ? `<button class="btn ghost sm" type="button" data-lookup-word="${esc(onlineWord)}">查这个</button>` : ''}</div>
      <p class="hint">在线结果仅供参考，点进去可以看音标、例句，再收进生词本。</p>
    </div>` : ''}
  </div>`;
  bindResultEvents(r);
}

const EN_SENTENCES = [
  'It never rains but it pours.',
  'Every cloud has a silver lining.',
  'Practice makes perfect.',
  'Where there is a will, there is a way.',
  'Actions speak louder than words.',
  'The early bird catches the worm.',
];

function todaySentence() {
  return EN_SENTENCES[todayIndex() % EN_SENTENCES.length];
}

function resetLookup() {
  ui.result = null;
  const qi = $('#q');
  if (qi) qi.value = '';
  if ($('#result')) $('#result').innerHTML = '';
  renderWelcome();
  if (location.hash !== '#lookup') history.replaceState(null, '', '#lookup');
}

function renderWelcome() {
  const el = $('#result');
  if (!el) return;
  el.innerHTML = `<div class="card welcome-card">
    <div class="welcome-title">从这里开始</div>
    <p class="hint">输入任意英文单词或一句话。查过的词自动留档，按遗忘曲线安排复习。</p>
    <div class="welcome-tips">
      <div class="tip"><b>${Object.keys(window.DICT || {}).length.toLocaleString('en-US')} 词</b><span>本地词库秒出释义与词性，离线也能查</span></div>
      <div class="tip"><b>${KBD_SAVE}</b><span>查完直接收进生词本，不用点按钮</span></div>
      <div class="tip"><b>遗忘曲线</b><span>1 / 2 / 4 / 7 / 15 / 30 / 60 / 120 天，越记越牢</span></div>
    </div>
    <div class="welcome-try">试试：
      <button class="link" type="button" data-try="serendipity">serendipity</button> ·
      <button class="link" type="button" data-try="ephemeral">ephemeral</button> ·
      <button class="link" type="button" data-try="${esc(todaySentence())}">一句英文</button>
    </div>
  </div>`;
  el.querySelectorAll('[data-try]').forEach((b) => {
    b.addEventListener('click', () => doLookup(b.getAttribute('data-try'), { fill: false }));
  });
}

function suggestHtml(r) {
  const s = r.suggestion;
  if (!s) return '';
  const typed = r.text || r.query || '';
  return `<div class="suggest-box">🔍 没查到「${esc(typed)}」这个词，是不是想查
    <button class="link suggest-word" type="button" data-lookup-word="${esc(s)}">${esc(s)}</button>？</div>`;
}

function renderWordResult(r, saved) {
  const el = $('#result');
  const chips = [
    (r.tags || []).map((t) => `<span class="chip exam">${esc(t)}</span>`).join(''),
    r.lemma ? `<span class="chip">原形 ${esc(r.lemma)}</span>` : '',
    r.source === 'local' ? '<span class="chip src">本地词库</span>' : '<span class="chip src">在线翻译</span>',
  ].join('');

  const sensesHtml = (r.senses || []).length
    ? `<ol class="sense-list">${r.senses.map((s) => `<li><span class="pos-pill">${esc(posLabel(s.pos))}</span><span class="sense-text">${esc(s.m)}</span></li>`).join('')}</ol>`
    : '<p class="hint">暂时没有中文释义，可以先看下面的英文解释。</p>';

  const formsHtml = (r.forms || []).length
    ? `<div class="forms"><span class="forms-label">变形</span>${r.forms.map((f) => `<span class="form-chip">${esc(f)}</span>`).join('')}</div>`
    : '';

  const defsHtml = (r.defs || []).length
    ? `<details class="fold"><summary>英文释义 · ${r.defs.length} 条</summary><ul class="defs">${r.defs.map((d) => `<li>${d.pos ? `<span class="pos">${esc(posLabel(d.pos))}</span>` : ''}<span>${esc(d.text)}</span></li>`).join('')}</ul></details>`
    : '';

  const exHtml = (r.examples || []).length
    ? `<div class="section"><div class="section-label">例句 <span class="label-note">点「译」看中文</span></div><div class="examples">${r.examples.map((x, i) => `<div class="example"><div class="en">${highlightWord(x.en, r.word)}</div><div class="ex-zh" ${x.zh ? '' : 'hidden'} data-exzh="${i}">${esc(x.zh || '')}</div><button class="ex-tr" type="button" data-ex-tr="${i}">译</button></div>`).join('')}</div></div>`
    : '';

  const saveHtml = saved
    ? `<div class="saved-note">✅ 已经在生词本里了 <button class="link" type="button" data-goto="book">去看看</button></div>`
    : `<div class="save-row">
        <input id="noteInput" type="text" placeholder="写点笔记：易混词、联想、自己的例句…">
        <input id="tagsInput" type="text" placeholder="标签，逗号分隔">
        <button class="btn primary" id="saveBtn" type="button">收进生词本 <kbd class="kbd">${KBD_SAVE}</kbd></button>
      </div>
      <div class="tag-presets"><span class="preset-label">快捷标签</span>${PRESET_TAGS.map((t) => `<button class="tag-pick" type="button" data-tag="${t}">${t}</button>`).join('')}</div>`;

  const near = nearbyWords(r.word || r.text);
  const sim = similarWords(r.word || r.text);
  const relHtml = (near.length || sim.length)
    ? `<div class="near-words">
        ${near.length ? `<div class="near-row"><span class="near-label">形近词</span>${near.map((w) => `<button class="chip" type="button" data-lookup-word="${esc(w)}">${esc(w)}</button>`).join('')}</div>` : ''}
        ${sim.length ? `<div class="near-row"><span class="near-label">近义词</span>${sim.map((w) => `<button class="chip" type="button" data-lookup-word="${esc(w)}">${esc(w)}</button>`).join('')}</div>` : ''}
      </div>`
    : '';

  el.innerHTML = `<article class="card result-card word-card">
    <div class="word-head">
      <div class="word-title">
        <div class="wordline">
          <h2 class="headword">${esc(r.text)}</h2>
          ${r.phonetic ? `<span class="phonetic">/${esc(r.phonetic)}/</span>` : ''}
          <span class="speak-group">
            <button class="speak-btn" type="button" data-speak-us title="美式发音">美</button>
            <button class="speak-btn" type="button" data-speak-uk title="英式发音">英</button>
          </span>
        </div>
        <div class="meta">${chips}</div>
      </div>
    </div>

    ${suggestHtml(r)}

    <div class="section">
      <div class="section-label">释义</div>
      ${sensesHtml}
      ${formsHtml}
      ${r.altZh ? `<div class="alt">在线参考译法：${esc(r.altZh)}</div>` : ''}
    </div>

    ${relHtml}

    ${defsHtml}
    ${exHtml}
    ${r.pending ? '<p class="pending-hint">本地释义已出，正在补充在线例句…</p>' : ''}
    ${r.note ? `<p class="hint">${esc(r.note)}</p>` : ''}

    <div class="save-box">${saveHtml}${r.type === 'word' ? '<div class="poster-row"><button class="btn ghost" type="button" id="posterBtn">生成单词海报</button></div>' : ''}</div>
  </article>`;

  bindResultEvents(r);
}

function renderSentenceResult(r, saved) {
  const el = $('#result');
  const saveHtml = saved
    ? `<div class="saved-note">✅ 已经在生词本里了 <button class="link" type="button" data-goto="book">去看看</button></div>`
    : `<div class="save-row">
        <input id="noteInput" type="text" placeholder="写点笔记（可选）">
        <input id="tagsInput" type="text" placeholder="标签，逗号分隔">
        <button class="btn primary" id="saveBtn" type="button">收进生词本 <kbd class="kbd">${KBD_SAVE}</kbd></button>
      </div>
      <div class="tag-presets"><span class="preset-label">快捷标签</span>${PRESET_TAGS.map((t) => `<button class="tag-pick" type="button" data-tag="${t}">${t}</button>`).join('')}</div>`;
  el.innerHTML = `<article class="card result-card sentence-card">
    <div class="meta"><span class="chip st-sentence">句子</span><span class="chip">在线翻译</span></div>
    <div class="sentence-en">${esc(r.text)}</div>
    <div class="section">
      <div class="section-label">中文翻译</div>
      <div class="zh sentence">${esc(r.zh || '')}</div>
      ${r.altZh ? `<div class="alt">另一个译法：${esc(r.altZh)}</div>` : ''}
    </div>
    <div class="save-box">${saveHtml}${r.type === 'word' ? '<div class="poster-row"><button class="btn ghost" type="button" id="posterBtn">生成单词海报</button></div>' : ''}</div>
  </article>`;
  bindResultEvents(r);
}

function bindResultEvents(r) {
  const el = $('#result');
  const us = el.querySelector('[data-speak-us]');
  const uk = el.querySelector('[data-speak-uk]');
  if (us) us.addEventListener('click', () => speak(r.word || r.text, youdaoAudio(r.word || r.text, 2)));
  if (uk) uk.addEventListener('click', () => speak(r.word || r.text, youdaoAudio(r.word || r.text, 1)));
  const goto = el.querySelector('[data-goto]');
  if (goto) goto.addEventListener('click', () => switchTab('book'));
  el.querySelectorAll('[data-lookup-word]').forEach((b) => {
    b.addEventListener('click', () => doLookup(b.getAttribute('data-lookup-word'), { fill: false }));
  });
  const posterBtn = el.querySelector('#posterBtn');
  if (posterBtn) posterBtn.addEventListener('click', () => makePoster(r));
  el.querySelectorAll('.tag-pick').forEach((b) => {
    b.addEventListener('click', () => {
      const ti = $('#tagsInput');
      if (!ti) return;
      const tag = b.getAttribute('data-tag');
      const list = ti.value.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
      const i = list.indexOf(tag);
      if (i >= 0) list.splice(i, 1); else list.push(tag);
      ti.value = list.join('，');
      b.classList.toggle('on', i < 0);
    });
  });
  const saveBtn = $('#saveBtn');
  if (saveBtn) saveBtn.addEventListener('click', () => saveCurrent(r));
  el.querySelectorAll('[data-ex-tr]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const i = Number(btn.dataset.exTr);
      const x = r.examples && r.examples[i];
      if (!x || x.zh) return;
      btn.disabled = true;
      btn.textContent = '…';
      try {
        const t = await fetchTranslate(x.en);
        x.zh = t.text;
        const box = el.querySelector(`[data-exzh="${i}"]`);
        if (box) { box.textContent = t.text; box.hidden = false; }
        if (ui.result) cachePut(ui.lastQuery || r.text, ui.result);
      } catch (e) {
        toast('这句没译出来，稍后再试');
      }
      btn.textContent = '译';
      btn.disabled = false;
    });
  });
}

function saveCurrent(r) {
  if (!r || r.type === undefined) return;
  if (findEntryByText(r.text)) { toast('这个词已经在生词本里了'); return; }
  const note = ($('#noteInput')?.value || '').trim();
  const tags = ($('#tagsInput')?.value || '').split(/[,，;；\s]+/).map((s) => s.trim()).filter(Boolean).slice(0, 8);
  const senses = (r.senses || []).map((s) => ({ pos: s.pos || '', m: s.m || '' })).filter((s) => s.m);
  const zh = r.type === 'sentence' ? (r.zh || '') : (senses.length ? sensesToZh(senses) : (r.zh || ''));
  const entry = {
    id: uid(),
    type: r.type,
    text: r.text,
    zh,
    senses,
    phonetic: r.phonetic || '',
    exams: r.tags || [],
    exam: (r.tags && r.tags[0]) || '',
    forms: r.forms || [],
    defs: r.defs || [],
    examples: r.examples || [],
    audio: r.audio || '',
    note, tags,
    starred: false,
    status: 'new',
    stage: 0,
    reviews: 0,
    nextReview: Date.now(),
    createdAt: Date.now(),
    lastReview: 0,
  };
  state.entries.unshift(entry);
  saveState();
  renderResult({ ...r, saved: true });
  toast('已收进生词本');
}

function renderRecent() {
  const wrap = $('#recentWrap');
  const box = $('#recentChips');
  const items = state.history.slice(0, 30);
  if (!items.length) { wrap.hidden = true; box.innerHTML = ''; return; }
  wrap.hidden = false;
  const LIMIT = 6;
  const shown = ui.recentOpen ? items : items.slice(0, LIMIT);
  box.innerHTML = shown.map((h) => `<button class="chip" type="button" data-q="${esc(h.q)}">${esc(h.q)}</button>`).join('')
    + (items.length > LIMIT
      ? `<button class="chip more" type="button" id="recentToggle">${ui.recentOpen ? '收起' : `展开全部 ${items.length}`}</button>`
      : '')
    + (ui.recentOpen
      ? '<button class="chip more danger" type="button" id="recentClear">清空历史</button>'
      : '');
  box.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => doLookup(b.dataset.q, { fill: false })));
  const tg = $('#recentToggle');
  if (tg) tg.addEventListener('click', () => { ui.recentOpen = !ui.recentOpen; renderRecent(); });
  const cl = $('#recentClear');
  if (cl) cl.addEventListener('click', () => { state.history = []; saveState(); renderRecent(); });
}

/* ---------------- 生词本 ---------------- */
const STATUS_LABEL = { new: '新词', learning: '学习中', known: '已掌握' };
function examLabel(tag) {
  if (!tag) return '';
  if (tag === 'CET4') return '四级';
  if (tag === 'CET6') return '六级';
  if (tag === 'CET4/CET6') return '四六级';
  return tag;
}

function renderSideQuote() {
  const el = $('#sideQuote');
  if (!el) return;
  const q = QUOTES[(todayIndex() + ui.quoteOffset) % QUOTES.length];
  el.innerHTML = `<span class="q-en">${esc(q.en)}</span><span class="q-zh">${esc(q.zh)}</span>`;
}

function renderBook() {
  const q = ($('#bookSearch').value || '').trim().toLowerCase();
  const filter = $('#bookFilter').value;
  const sort = $('#bookSort').value;
  let list = state.entries.slice();

  if (q) {
    list = list.filter((e) => [e.text, e.zh, e.note, (e.tags || []).join(' ')].join(' ').toLowerCase().includes(q));
  }
  if (filter === 'star') list = list.filter((e) => e.starred);
  else if (filter !== 'all') list = list.filter((e) => e.status === filter);

  if (sort === 'alpha') list.sort((a, b) => a.text.localeCompare(b.text, 'en'));
  else if (sort === 'due') list.sort((a, b) => (a.nextReview || 0) - (b.nextReview || 0));
  else list.sort((a, b) => b.createdAt - a.createdAt);

  $('#bookCountText').textContent = state.entries.length ? `共 ${state.entries.length} 个` : '';

  const box = $('#bookList');
  if (!list.length) {
    box.innerHTML = state.entries.length
      ? `<div class="empty">${ICONS.book}<strong>没有符合条件的词</strong>换个筛选或搜索词试试</div>`
      : `<div class="empty">${ICONS.book}<strong>本子还是空的</strong>去「查词」页查一个词，点「收进生词本」就会出现在这里</div>`;
    return;
  }

  box.innerHTML = list.map((e) => {
    const tags = (e.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join('');
    const examTags = (e.exams && e.exams.length ? e.exams : (e.exam ? [examLabel(e.exam)] : []))
      .map((t) => `<span class="chip exam">${esc(examLabel(t))}</span>`).join('');
    const zhText = e.senses && e.senses.length ? e.senses.map((s) => s.m).join('；') : (e.zh || '');
    const senseLine = e.senses && e.senses.length
      ? `<ol class="sense-list compact">${e.senses.map((s) => `<li><span class="pos-pill">${esc(posLabel(s.pos))}</span><span class="sense-text">${esc(s.m)}</span></li>`).join('')}</ol>`
      : '';
    return `<div class="row ${ui.openRow === e.id ? 'open' : ''}" data-id="${e.id}">
      <div class="row-main" data-act="toggle">
        <button class="star-btn ${e.starred ? 'on' : ''}" type="button" data-act="star" aria-label="收藏" title="收藏">${e.starred ? '★' : '☆'}</button>
        <div class="row-body">
          <div><span class="row-word">${esc(e.text)}</span>${e.phonetic ? `<span class="row-ph">/${esc(e.phonetic)}/</span>` : ''}</div>
          <div class="row-zh">${esc(zhText)}</div>
          <div class="row-meta">
            ${examTags}
            ${tags}
            <span class="status ${e.status}">${STATUS_LABEL[e.status] || '新词'}</span>
            <span style="font-size:12px;color:var(--muted)">${shortDate(e.createdAt)}</span>
          </div>
        </div>
        <div class="row-actions">
          <button class="icon-btn sm" type="button" data-act="speak" title="朗读" aria-label="朗读">${ICONS.speaker}</button>
          <button class="icon-btn sm" type="button" data-act="del" title="删除" aria-label="删除">${ICONS.trash}</button>
        </div>
      </div>
      <div class="row-detail" ${ui.openRow === e.id ? '' : 'hidden'}>
        ${senseLine || `<div class="detail-line">${esc(e.zh || '（暂无释义）')}</div>`}
        ${e.forms && e.forms.length ? `<div class="forms"><span class="forms-label">变形</span>${e.forms.map((f) => `<span class="form-chip">${esc(f)}</span>`).join('')}</div>` : ''}
        ${e.examples && e.examples.length ? `<div class="detail-line" style="color:var(--muted)">例：${highlightWord(e.examples[0].en, e.text)}</div>` : ''}
        <div class="detail-grid">
          <label>笔记<textarea data-field="note" placeholder="联想、易混词、自己的例句…">${esc(e.note || '')}</textarea></label>
          <label>标签<input type="text" data-field="tags" value="${esc((e.tags || []).join(', '))}" placeholder="用逗号分隔"></label>
        </div>
        <div class="status-group">
          ${['new', 'learning', 'known'].map((s) => `<button type="button" data-status="${s}" class="${e.status === s ? 'on' : ''}">${STATUS_LABEL[s]}</button>`).join('')}
        </div>
        <div class="detail-foot">
          <span style="font-size:12px;color:var(--muted)">添加于 ${fmtDate(e.createdAt)}${e.lastReview ? ` · 上次复习 ${shortDate(e.lastReview)}` : ''}</span>
          <button class="btn danger" type="button" data-act="del">删除</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

function deleteEntry(id) {
  const idx = state.entries.findIndex((e) => e.id === id);
  if (idx < 0) return;
  const [removed] = state.entries.splice(idx, 1);
  if (ui.openRow === id) ui.openRow = null;
  saveState();
  renderBook();
  toast('已删除', { label: '撤销', fn: () => { state.entries.splice(Math.min(idx, state.entries.length), 0, removed); saveState(); renderBook(); } });
}

const saveEntryEdit = debounce((id) => {
  const row = $(`.row[data-id="${id}"]`);
  if (!row) return;
  const e = state.entries.find((x) => x.id === id);
  if (!e) return;
  const note = row.querySelector('[data-field="note"]');
  const tags = row.querySelector('[data-field="tags"]');
  if (note) e.note = note.value.trim();
  if (tags) e.tags = tags.value.split(/[,，;；]+/).map((s) => s.trim()).filter(Boolean).slice(0, 8);
  saveState();
}, 400);

/* ---------------- 复习 ---------------- */
function dueEntries() {
  const now = Date.now();
  return state.entries
    .filter((e) => e.status !== 'known' && (e.nextReview || 0) <= now)
    .sort((a, b) => (a.nextReview || 0) - (b.nextReview || 0));
}

function gradeEntry(e, rating) {
  const now = Date.now();
  if (rating === 'bad') {
    e.stage = 0;
    e.nextReview = now + 10 * 60000;
    if (e.status === 'known') e.status = 'learning';
    e.lapses = (e.lapses || 0) + 1;
  } else if (rating === 'fuzzy') {
    e.stage = Math.max(1, Math.min(MAX_STAGE, e.stage || 1));
    e.nextReview = now + Math.max(0.5, INTERVALS[e.stage] / 2) * DAY;
    if (e.status === 'new') e.status = 'learning';
  } else {
    e.stage = Math.min(MAX_STAGE, (e.stage || 0) + 1);
    e.nextReview = now + INTERVALS[e.stage] * DAY;
    e.status = e.stage >= MAX_STAGE ? 'known' : 'learning';
  }
  e.reviews = (e.reviews || 0) + 1;
  e.lastReview = now;
}

function renderReview() {
  const root = $('#reviewRoot');

  if (ui.session) {
    const s = ui.session;
    s.ids = s.ids.filter((id) => state.entries.some((e) => e.id === id));
    if (s.i >= s.ids.length) {
      root.innerHTML = `<div class="review-wrap review-done">
        <div class="big">🎉</div>
        <h3>这一轮复习完了</h3>
        <p>记住了 ${s.stats.good} 个 · 模糊 ${s.stats.fuzzy} 个 · 忘了 ${s.stats.bad} 个</p>
        <div style="display:flex;gap:10px;justify-content:center">
          <button class="btn ghost" type="button" id="reviewAgainBtn">再复习一轮</button>
          <button class="btn primary" type="button" id="reviewToBookBtn">回生词本</button>
        </div>
      </div>`;
      $('#reviewAgainBtn').onclick = () => { ui.session = null; startReview(); };
      $('#reviewToBookBtn').onclick = () => switchTab('book');
      return;
    }
    const e = state.entries.find((x) => x.id === s.ids[s.i]);
    const total = s.ids.length;
    const pct = Math.round((s.i / total) * 100);
    root.innerHTML = `<div class="review-wrap">
      <div class="review-top">
        <span>${s.i + 1} / ${total}</span>
        <div class="progress"><i style="width:${pct}%"></i></div>
        <button class="link" type="button" id="exitReview">退出</button>
      </div>
      <div class="flashcard ${s.flipped ? 'flipped' : ''}" id="flashcard" tabindex="0" role="button" aria-label="点击翻面">
        <div class="flash-inner">
          <div class="face front">
            <span class="chip">${e.type === 'sentence' ? '句子' : '单词'}</span>
            <div class="flash-word ${e.type === 'sentence' ? 'sentence' : ''}">${esc(e.text)}</div>
            ${e.phonetic ? `<div class="flash-ph">/${esc(e.phonetic)}/</div>` : ''}
            <button class="icon-btn sm" type="button" id="flashSpeak" aria-label="朗读">${ICONS.speaker}</button>
            ${e.examples && e.examples.length ? `<div class="flash-ex">${esc(e.examples[0].en)}</div>` : ''}
            <div class="flash-hint">点击卡片看释义</div>
          </div>
          <div class="face back">
            ${e.senses && e.senses.length
              ? `<ol class="sense-list center">${e.senses.map((s) => `<li><span class="pos-pill">${esc(posLabel(s.pos))}</span><span class="sense-text">${esc(s.m)}</span></li>`).join('')}</ol>`
              : `<div class="flash-zh">${esc(e.zh || '（暂无释义）')}</div>`}
            ${e.note ? `<div class="flash-note">${esc(e.note)}</div>` : ''}
            <div class="flash-hint">选一个：忘了 / 模糊 / 记住了</div>
          </div>
        </div>
      </div>
      <div class="grade-row">
        <button class="btn" type="button" data-grade="bad" ${s.flipped ? '' : 'disabled'}>忘了</button>
        <button class="btn" type="button" data-grade="fuzzy" ${s.flipped ? '' : 'disabled'}>模糊</button>
        <button class="btn" type="button" data-grade="good" ${s.flipped ? '' : 'disabled'}>记住了</button>
      </div>
    </div>`;

    const card = $('#flashcard');
    card.onclick = (ev) => {
      if (ev.target.closest('#flashSpeak')) return;
      ui.session.flipped = !ui.session.flipped;
      card.classList.toggle('flipped', ui.session.flipped);
      $$('.grade-row .btn').forEach((b) => (b.disabled = !ui.session.flipped));
    };
    card.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); card.click(); } });
    $('#flashSpeak').onclick = (ev) => { ev.stopPropagation(); speak(e.text, e.audio); };
    $('#exitReview').onclick = () => { ui.session = null; renderReview(); };
    $$('.grade-row [data-grade]').forEach((b) => (b.onclick = () => {
      if (!ui.session.flipped) return;
      gradeEntry(e, b.dataset.grade);
      ui.session.stats[b.dataset.grade]++;
      ui.session.i++;
      ui.session.flipped = false;
      saveState();
      renderReview();
    }));
    return;
  }

  const due = dueEntries();
  if (!due.length) {
    const total = state.entries.length;
    root.innerHTML = `<div class="review-wrap">
      <div class="card review-done">
        <div class="big">🌱</div>
        <h3>${total ? '今天没有要复习的词' : '本子还是空的'}</h3>
        <p>${total ? '按遗忘曲线，到期了会在这里提醒你。' : '先去查几个词，收进生词本吧。'}</p>
        <button class="btn primary" type="button" id="goLookup">去查词</button>
      </div>
    </div>`;
    $('#goLookup').onclick = () => switchTab('lookup');
    return;
  }

  const byStatus = { new: 0, learning: 0, known: 0 };
  state.entries.forEach((e) => { byStatus[e.status] = (byStatus[e.status] || 0) + 1; });
  root.innerHTML = `<div class="review-wrap">
    <div class="card review-done">
      <div class="big">📚</div>
      <h3>有 ${due.length} 个词等着你</h3>
      <p>复习间隔：1 天 → 3 天 → 7 天 → 15 天 → 30 天。答「记住了」就往后推一格。</p>
      <div class="status-row" style="justify-content:center;margin-bottom:20px">
        <span class="status new">新词 ${byStatus.new}</span>
        <span class="status learning">学习中 ${byStatus.learning}</span>
        <span class="status known">已掌握 ${byStatus.known}</span>
      </div>
      <button class="btn primary" type="button" id="startReviewBtn">开始复习</button>
    </div>
  </div>`;
  $('#startReviewBtn').onclick = startReview;
}

function startReview() {
  const due = dueEntries();
  if (!due.length) { toast('现在没有到期的词'); renderReview(); return; }
  ui.session = { ids: due.map((e) => e.id), i: 0, flipped: false, stats: { good: 0, fuzzy: 0, bad: 0 } };
  renderReview();
}

/* ---------------- 首页热词 ---------------- */
function renderHotWords() {
  const wrap = $('#hotWords');
  if (!wrap) return;
  const start = ui.hotOffset % HOT_WORDS.length;
  const words = [];
  for (let i = 0; i < 6; i++) words.push(HOT_WORDS[(start + i) % HOT_WORDS.length]);
  wrap.innerHTML = `<div class="hot-head">
      <span class="hot-label">今 日 热 词</span>
      <button class="link hot-shuffle" type="button" id="hotShuffle">换一批</button>
    </div>
    <div class="hot-grid">${words.map((w) => {
      const l = getLocal(w);
      const pick = l && l.senses.length
        ? (l.senses.find((x) => x.pos === 'adj' || x.pos === 'v') || l.senses[0])
        : null;
      return `<button class="hot-card" type="button" data-hot="${w}">
        <b>${esc(w)}</b><span>${esc(pick ? pick.m : '')}</span></button>`;
    }).join('')}</div>`;
  $('#hotShuffle').addEventListener('click', () => { ui.hotOffset += 6; renderHotWords(); });
  wrap.querySelectorAll('[data-hot]').forEach((b) => {
    b.addEventListener('click', () => doLookup(b.getAttribute('data-hot'), { fill: false }));
  });
}

/* ---------------- 背单词 ---------------- */
const studyPoolCache = {};
function studyPool(book) {
  if (book === '__book__') {
    return state.entries.filter((e) => e.type === 'word').map((e) => e.text.toLowerCase());
  }
  if (!studyPoolCache[book]) {
    const dict = window.DICT || {};
    studyPoolCache[book] = Object.keys(dict).filter((k) => (dict[k][3] || []).includes(book));
  }
  return studyPoolCache[book];
}

const studyEnrich = {};
function ensureStudyEnrich(word) {
  if (word in studyEnrich) return;
  studyEnrich[word] = null;
  fetchDictApi(word).then((d) => {
    studyEnrich[word] = d;
    if (ui.study && ui.study.queue[ui.study.i] === word) renderStudy();
  }).catch(() => {});
}

function studyDailyReset() {
  const st = state.study;
  const t = todayKey();
  if (st.day !== t) { st.day = t; st.newToday = 0; }
}

function studyDueWords(book) {
  const st = state.study;
  const now = Date.now();
  return Object.keys(st.words).filter((w) => {
    const r = st.words[w];
    return r && (!book || r.book === book) && r.next <= now;
  });
}

function studyBadWords() {
  const st = state.study;
  return Object.keys(st.words)
    .filter((w) => (st.words[w].bad || 0) > 0)
    .sort((a, b) => (st.words[b].bad || 0) - (st.words[a].bad || 0));
}

function studyLogDay(day) {
  return (state.study.log && state.study.log[day]) || { new: 0, review: 0 };
}

function studyStreak() {
  let streak = 0;
  const d = new Date();
  const has = (k) => {
    const l = state.study.log[k];
    return l && ((l.new || 0) + (l.review || 0) > 0);
  };
  if (!has(todayKey(d))) d.setDate(d.getDate() - 1);
  while (has(todayKey(d))) { streak++; d.setDate(d.getDate() - 1); }
  return streak;
}

function studyStats() {
  const st = state.study;
  const today = studyLogDay(todayKey());
  const acc = st.quiz.total ? Math.round((st.quiz.correct / st.quiz.total) * 100) : null;
  return {
    learned: Object.keys(st.words).length,
    streak: studyStreak(),
    todayNew: today.new || 0,
    todayReview: today.review || 0,
    acc,
  };
}

function studyWeek() {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const l = studyLogDay(todayKey(d));
    out.push({ label: '日一二三四五六'[d.getDay()], n: (l.new || 0) + (l.review || 0) });
  }
  return out;
}

function studyHeat() {
  const out = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const l = studyLogDay(todayKey(d));
    const n = (l.new || 0) + (l.review || 0);
    out.push({ n, lv: n === 0 ? 0 : n < 5 ? 1 : n < 12 ? 2 : 3 });
  }
  return out;
}

function renderStudy() {
  const root = $('#studyRoot');
  if (!root) return;
  studyDailyReset();
  if (ui.quiz) return renderQuiz(root);
  if (ui.study) return renderStudySession(root);

  const st = state.study;
  const pool = studyPool(st.book);
  const learned = pool.filter((w) => st.words[w]).length;
  const due = studyDueWords(st.book).length;
  const newLeft = Math.max(0, st.goal - st.newToday);
  const pct = pool.length ? Math.round((learned / pool.length) * 100) : 0;
  const stats = studyStats();
  const bad = studyBadWords();
  const week = studyWeek();
  const heat = studyHeat();
  const maxWeek = Math.max(1, ...week.map((d) => d.n));
  const accText = stats.acc === null ? '—' : stats.acc + '%';
  const sub = $('#studySub');
  if (sub) sub.textContent = `${st.book}词书 · 已学 ${learned} / ${pool.length}`;

  root.innerHTML = `<div class="study-wrap">
    <div class="study-hero card">
      <div class="study-hero-main">
        <div class="section-label">今 日 计 划</div>
        <div class="study-nums">
          <div class="study-num"><b>${due}</b><span>待复习</span></div>
          <div class="study-num"><b>${newLeft}</b><span>新词</span></div>
          <div class="study-num"><b>${stats.todayNew + stats.todayReview}</b><span>今日已学</span></div>
        </div>
        <div class="plan-actions">
          <button class="btn primary" id="startStudyBtn" type="button" ${due + newLeft ? '' : 'disabled'}>${due + newLeft ? '开 始 学 习' : '今日任务完成'}</button>
          <button class="btn ghost" id="startReviewOnlyBtn" type="button" ${due ? '' : 'disabled'}>只复习 ${due}</button>
        </div>
        <p class="hint">先复习到期词，再学新词。记忆阶段越往后，间隔越长：${INTERVALS.slice(1).join(' / ')} 天。</p>
      </div>
      <div class="study-ring">
        <div class="ring-big" style="--pct:${pct}"><b>${pct}%</b></div>
        <span>词书进度</span>
      </div>
    </div>

    <div class="drill-card card">
      <div class="drill-head">
        <div>
          <div class="section-label">快 速 刷 词</div>
          <p class="hint">10 题一组，四选一，答完自动跳下一题。</p>
        </div>
        <span class="drill-note">当前词书 · ${esc(st.book)}</span>
      </div>
      <div class="drill-modes">
        <button class="drill-mode" type="button" id="startEn2ZhBtn">
          <span class="dm-kicker">英 文 → 中 文</span>
          <b>看英选中</b>
          <span class="dm-desc">看到单词，选中文释义</span>
        </button>
        <button class="drill-mode" type="button" id="startZh2EnBtn">
          <span class="dm-kicker">中 文 → 英 文</span>
          <b>看中选英</b>
          <span class="dm-desc">看到释义，选英文单词</span>
        </button>
      </div>
      <div class="drill-foot">
        <button class="link" type="button" id="startSpellBtn">拼写测验</button>
        <span class="sep">·</span>
        <button class="link" type="button" id="startDictBtn">听写</button>
      </div>
    </div>

    <div class="study-stats card">
      <div class="section-label">学 习 统 计</div>
      <div class="stat-row">
        <div class="stat-mini"><b>${stats.learned}</b><span>累计学习</span></div>
        <div class="stat-mini"><b>${stats.streak}</b><span>连续打卡</span></div>
        <div class="stat-mini"><b>${stats.todayNew}</b><span>今日新词</span></div>
        <div class="stat-mini"><b>${accText}</b><span>测验正确率</span></div>
      </div>
      <div class="week-row">
        <div class="week-bars" role="img" aria-label="近七天学习量">${week.map((d) => `<div class="wb"><i style="height:${Math.max(4, Math.round((d.n / maxWeek) * 100))}%"></i><span>${d.label}</span></div>`).join('')}</div>
        <div class="heat">
          <div class="heat-title">近 30 天</div>
          <div class="heat-grid">${heat.map((h) => `<span class="hc lv${h.lv}" title="${h.n} 个"></span>`).join('')}</div>
        </div>
      </div>
    </div>

    <div class="study-opts card">
      <div class="opts-row">
        <div class="opts-label">选择词书</div>
        <div class="book-chips">${STUDY_BOOKS.map((b) => `<button class="book-chip ${b.key === st.book ? 'on' : ''}" type="button" data-book="${b.key}">${b.label}</button>`).join('')}</div>
      </div>
      <div class="opts-row">
        <div class="opts-label">每日新词</div>
        <div class="goal-chips">${[10, 20, 30, 50].map((g) => `<button class="goal-chip ${g === st.goal ? 'on' : ''}" type="button" data-goal="${g}">${g} 个</button>`).join('')}</div>
        <span class="goal-custom">
          <input id="goalCustomInput" type="number" min="5" max="500" step="5" value="${st.goal}" aria-label="自定义每日新词数">
          <button class="goal-apply" type="button" id="goalCustomSave">应用</button>
        </span>
      </div>
    </div>

    ${bad.length ? `<div class="study-bad card">
      <div class="section-label">易 错 词<span class="bad-count">${bad.length} 个</span></div>
      <div class="bad-words">${bad.slice(0, 10).map((w) => `<button class="bad-chip" type="button" data-review-word="${esc(w)}"><b>${esc(w)}</b><span>错 ${st.words[w].bad} 次</span></button>`).join('')}</div>
      <button class="btn ghost" id="reviewBadBtn" type="button">复习易错词</button>
    </div>` : ''}
  </div>`;
}

function startStudy(mode) {
  const st = state.study;
  let queue = [];
  if (mode === 'review') {
    queue = studyDueWords(st.book);
  } else if (mode === 'bad') {
    queue = studyBadWords().slice(0, 30);
  } else {
    const due = studyDueWords(st.book);
    const newLeft = Math.max(0, st.goal - st.newToday);
    const fresh = studyPool(st.book).filter((w) => !st.words[w]).slice(0, newLeft);
    queue = [...due, ...fresh];
  }
  if (!queue.length) {
    toast(mode === 'review' ? '现在没有到期的词' : '今天的任务完成了');
    return;
  }
  ui.study = { queue, i: 0, flipped: false, mode: mode || 'mix', stats: { good: 0, fuzzy: 0, bad: 0 } };
  renderStudy();
}

function gradeStudy(word, rating) {
  const st = state.study;
  const now = Date.now();
  const isNew = !st.words[word];
  const rec = st.words[word] || { stage: 0, next: now, last: 0, book: st.book, bad: 0 };
  if (rating === 'bad') {
    rec.stage = 0;
    rec.next = now + 10 * 60000;
    rec.bad = (rec.bad || 0) + 1;
  } else if (rating === 'fuzzy') {
    rec.stage = Math.max(1, Math.min(MAX_STAGE, rec.stage || 1));
    rec.next = now + Math.max(0.5, INTERVALS[rec.stage] / 2) * DAY;
  } else {
    rec.stage = Math.min(MAX_STAGE, (rec.stage || 0) + 1);
    rec.next = now + INTERVALS[rec.stage] * DAY;
    rec.bad = Math.max(0, (rec.bad || 0) - 1);
  }
  rec.last = now;
  rec.book = st.book;
  st.words[word] = rec;
  if (isNew) st.newToday += 1;

  const day = todayKey();
  st.log[day] = st.log[day] || { new: 0, review: 0 };
  if (isNew) st.log[day].new += 1; else st.log[day].review += 1;

  if (ui.study) ui.study.stats[rating === 'bad' ? 'bad' : rating === 'fuzzy' ? 'fuzzy' : 'good'] += 1;
}

function addWordToBook(word) {
  if (findEntryByText(word)) { toast('这个词已经在生词本里了'); return; }
  const local = getLocal(word);
  if (!local || !local.senses.length) { toast('本地词库没有这个词，先去查词页看看'); return; }
  const senses = local.senses.slice(0, 3).map((x) => ({ pos: x.pos || '', m: x.m || '' }));
  const entry = {
    id: uid(),
    type: 'word',
    text: word,
    zh: sensesToZh(senses),
    senses,
    phonetic: local.phonetic || '',
    exams: local.tags || [],
    exam: (local.tags && local.tags[0]) || '',
    forms: local.forms || [],
    defs: [],
    examples: [],
    audio: '',
    note: '', tags: [],
    starred: false,
    status: 'new',
    stage: 0,
    reviews: 0,
    nextReview: Date.now(),
    createdAt: Date.now(),
    lastReview: 0,
  };
  state.entries.unshift(entry);
  saveState();
  toast('已收进生词本');
}

function nextReviewText(ts) {
  const diff = ts - Date.now();
  if (diff <= 0) return '现在';
  if (diff < 3600000) return Math.round(diff / 60000) + ' 分钟后';
  if (diff < 86400000) return Math.round(diff / 3600000) + ' 小时后';
  return Math.round(diff / 86400000) + ' 天后';
}

function renderStudySession(root) {
  const s = ui.study;
  if (s.i >= s.queue.length) {
    root.innerHTML = `<div class="review-wrap review-done">
      <div class="big">🎉</div>
      <h3>这一轮背完了</h3>
      <p>认识 ${s.stats.good} 个 · 模糊 ${s.stats.fuzzy} 个 · 不认识 ${s.stats.bad} 个</p>
      <div style="display:flex;gap:10px;justify-content:center">
        <button class="btn ghost" type="button" id="studyAgainBtn">再来一轮</button>
        <button class="btn primary" type="button" id="studyBackBtn">回背单词</button>
      </div>
    </div>`;
    return;
  }
  const st = state.study;
  const word = s.queue[s.i];
  const local = getLocal(word);
  const savedEntry = findEntryByText(word);
  const senses = local && local.senses.length ? local.senses
    : (savedEntry && savedEntry.senses && savedEntry.senses.length ? savedEntry.senses : []);
  const phonetic = (local && local.phonetic) || (savedEntry && savedEntry.phonetic) || '';
  const tags = (local && local.tags && local.tags.length ? local.tags : (savedEntry && savedEntry.exams) || []);
  const rec = st.words[word];
  const total = s.queue.length;
  const pct = Math.round((s.i / total) * 100);
  const modeLabel = s.mode === 'review' ? '复习' : s.mode === 'bad' ? '易错词' : (rec ? '复习' : '新词');
  const sensesHtml = senses.length
    ? `<ol class="sense-list center">${senses.map((x) => `<li><span class="pos-pill">${esc(posAbbr(x.pos))} ${esc(posLabel(x.pos))}</span><span class="sense-text">${esc(x.m)}</span></li>`).join('')}</ol>`
    : `<div class="flash-zh">（本地词库暂无释义）</div>`;
  const formsHtml = local && local.forms && local.forms.length
    ? `<div class="forms">${local.forms.slice(0, 4).map((x) => `<span class="form-chip">${esc(x)}</span>`).join('')}</div>`
    : '';
  if (local && !(word in studyEnrich)) ensureStudyEnrich(word);
  const extra = studyEnrich[word];
  const extraDefs = extra && extra.defs && extra.defs.length
    ? `<div class="study-extra"><div class="se-label">英 文 释 义</div><ul>${extra.defs.filter((d) => d.text && d.text.trim()).slice(0, 2).map((d) => `<li>${esc(d.text)}</li>`).join('')}</ul></div>`
    : '';
  const exPick = extra && extra.examples
    ? (extra.examples.find((x) => x.en && x.en.trim().split(/\s+/).length >= 3) || extra.examples[0])
    : null;
  const extraEx = exPick
    ? `<div class="study-extra"><div class="se-label">例 句</div><p>${highlightWord(exPick.en, word)}</p></div>`
    : '';
  const tagsHtml = tags.length
    ? `<div class="meta">${tags.map((t) => `<span class="chip exam">${esc(t)}</span>`).join('')}</div>`
    : '';
  const stageHtml = rec
    ? `<div class="flash-stage">记忆阶段 ${rec.stage} / ${MAX_STAGE}${rec.next ? ` · 下次 ${nextReviewText(rec.next)}` : ''}</div>`
    : '';

  root.innerHTML = `<div class="review-wrap">
    <div class="review-top">
      <span>${s.i + 1} / ${total}</span>
      <div class="progress"><i style="width:${pct}%"></i></div>
      <button class="link" type="button" id="studyExit">退出</button>
    </div>
    <div class="flashcard ${s.flipped ? 'flipped' : ''}" id="studyCard" tabindex="0" role="button" aria-label="点击翻面">
      <div class="flash-inner">
        <div class="face front">
          <span class="chip">${esc(st.book)} · ${modeLabel}</span>
          <div class="flash-word">${esc(word)}</div>
          ${phonetic ? `<div class="flash-ph">/${esc(phonetic)}/</div>` : ''}
          <button class="icon-btn sm" type="button" id="studySpeak" aria-label="朗读">${ICONS.speaker}</button>
          <button class="btn ghost reveal-btn" type="button" id="studyReveal">显 示 释 义</button>
          <div class="flash-hint">点卡片或按钮看释义</div>
        </div>
        <div class="face back">
          ${sensesHtml}
          ${formsHtml}
          ${tagsHtml}
          ${extraDefs}
          ${extraEx}
          ${stageHtml}
          <button class="btn ghost study-add" type="button" id="studyAddBtn">收进生词本</button>
          <div class="grade-inline">
            <button class="btn g-bad" type="button" data-grade="bad">不认识</button>
            <button class="btn g-fuzzy" type="button" data-grade="fuzzy">模糊</button>
            <button class="btn g-good" type="button" data-grade="good">认识</button>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

/* 词义测验 */
function startQuiz(mode = 'choice', poolOverride = null) {
  const st = state.study;
  const learned = Object.keys(st.words).filter((w) => getLocal(w));
  const base = poolOverride && poolOverride.length ? poolOverride : (learned.length >= 4 ? learned : studyPool(st.book));
  const words = [...new Set(base)].filter((w) => getLocal(w)).sort(() => Math.random() - 0.5).slice(0, 10);
  if (words.length < 4) { toast('先学几个词再来测验吧'); return; }
  const senseOf = (w) => {
    const l = getLocal(w);
    if (!l || !l.senses.length) return '';
    const p = l.senses.find((x) => x.pos === 'adj' || x.pos === 'v') || l.senses[0];
    return p.m;
  };
  const allPool = studyPool(st.book).filter((w) => getLocal(w));
  const distractorPool = allPool.length >= 8 ? allPool : Object.keys(window.DICT || {});
  let items;
  if (mode === 'spell' || mode === 'dict') {
    items = words.map((w) => ({ word: w, meaning: senseOf(w) || '（暂无释义）' }));
  } else if (mode === 'zh2en') {
    // 看中选英：题干中文，选项英文单词
    items = words.map((w) => {
      const meaning = senseOf(w) || '（暂无释义）';
      const others = [];
      let guard = 0;
      while (others.length < 3 && guard < 300) {
        guard++;
        const x = distractorPool[Math.floor(Math.random() * distractorPool.length)];
        if (!x || x === w || others.includes(x)) continue;
        const m = senseOf(x);
        if (m && m !== meaning) others.push(x);
      }
      const options = [w, ...others].sort(() => Math.random() - 0.5);
      return { word: w, meaning, options, answer: w };
    });
  } else {
    // 看英选中：题干英文，选项中文释义
    items = words.map((w) => {
      const correct = senseOf(w) || '（暂无释义）';
      const others = [];
      let guard = 0;
      while (others.length < 3 && guard < 200) {
        guard++;
        const x = distractorPool[Math.floor(Math.random() * distractorPool.length)];
        if (!x || x === w) continue;
        const t = senseOf(x);
        if (t && t !== correct && !others.includes(t)) others.push(t);
      }
      const options = [correct, ...others].sort(() => Math.random() - 0.5);
      return { word: w, options, answer: correct };
    });
  }
  ui.quiz = { mode, items, i: 0, correct: 0, locked: false };
  renderStudy();
}

function checkSpellAnswer(skip) {
  const q = ui.quiz;
  if (!q || (q.mode !== 'spell' && q.mode !== 'dict') || q.locked) return;
  q.locked = true;
  const item = q.items[q.i];
  const input = $('#spellInput');
  const val = input ? input.value.trim().toLowerCase() : '';
  const ok = !skip && val === item.word.toLowerCase();
  if (ok) q.correct += 1;
  const fb = $('#spellFeedback');
  if (fb) {
    fb.classList.add(ok ? 'ok' : 'no');
    fb.innerHTML = ok ? '✓ 拼对了' : `✗ 正确答案：<b>${esc(item.word)}</b>`;
  }
  if (input) input.disabled = true;
  setTimeout(() => {
    q.i += 1;
    q.locked = false;
    if (q.i >= q.items.length) finishQuiz();
    else renderStudy();
  }, ok ? 700 : 1400);
}

function finishQuiz() {
  const st = state.study;
  st.quiz.total += ui.quiz.items.length;
  st.quiz.correct += ui.quiz.correct;
  const day = todayKey();
  st.log[day] = st.log[day] || { new: 0, review: 0 };
  st.log[day].quiz = (st.log[day].quiz || 0) + 1;
  saveState();
  renderStudy();
}

function renderQuiz(root) {
  const q = ui.quiz;
  if (q.i >= q.items.length) {
    const pct = Math.round((q.correct / q.items.length) * 100);
    root.innerHTML = `<div class="review-wrap review-done">
      <div class="big">${pct >= 80 ? '🎉' : '💪'}</div>
      <h3>测验完成 · ${q.correct} / ${q.items.length}</h3>
      <p>正确率 ${pct}%${pct >= 80 ? '，状态不错' : '，再背一轮更稳'}</p>
      <div style="display:flex;gap:10px;justify-content:center">
        <button class="btn ghost" type="button" id="quizAgainBtn">再来一轮</button>
        <button class="btn primary" type="button" id="quizBackBtn">回背单词</button>
      </div>
    </div>`;
    return;
  }
  const item = q.items[q.i];
  if (q.mode === 'spell' || q.mode === 'dict') {
    const word = item.word;
    const isDict = q.mode === 'dict';
    const len = word.replace(/[^A-Za-z]/g, '').length;
    root.innerHTML = `<div class="review-wrap quiz-wrap">
      <div class="review-top">
        <span>第 ${q.i + 1} / ${q.items.length} 题</span>
        <div class="progress"><i style="width:${Math.round((q.i / q.items.length) * 100)}%"></i></div>
        <button class="link" type="button" id="quizExit">退出</button>
      </div>
      <div class="card quiz-card spell-card" data-answer="${esc(word)}">
        <div class="chip">${isDict ? '听发音，拼出单词' : '看中文，拼出单词'}</div>
        ${isDict ? '<button class="btn ghost spell-play" type="button" id="spellPlay">▶ 再听一遍</button>' : `<div class="spell-meaning">${esc(item.meaning)}</div>`}
        <div class="spell-hint">${esc(word[0].toUpperCase())}… · ${len} 个字母</div>
        <input id="spellInput" class="spell-input" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="输入英文单词…">
        <div class="spell-actions">
          <button class="btn ghost" type="button" id="spellSkip">不会，看答案</button>
          <button class="btn primary" type="button" id="spellSubmit">提交</button>
        </div>
        <div class="spell-feedback" id="spellFeedback"></div>
      </div>
      <p class="hint">回车提交；答完自动下一题</p>
    </div>`;
    const inp = $('#spellInput');
    if (inp) setTimeout(() => inp.focus(), 50);
    if (isDict) setTimeout(() => speak(word, youdaoAudio(word, 2)), 150);
    return;
  }
  const zh2en = q.mode === 'zh2en';
  root.innerHTML = `<div class="review-wrap quiz-wrap">
    <div class="review-top">
      <span>第 ${q.i + 1} / ${q.items.length} 题</span>
      <div class="progress"><i style="width:${Math.round((q.i / q.items.length) * 100)}%"></i></div>
      <button class="link" type="button" id="quizExit">退出</button>
    </div>
    <div class="card quiz-card">
      <div class="chip">${zh2en ? '看中文，选英文' : '看英文，选中文释义'}</div>
      ${zh2en
        ? `<div class="quiz-meaning">${esc(item.meaning)}</div>`
        : `<div class="quiz-word">${esc(item.word)}</div>`}
      <div class="quiz-opts">
        ${item.options.map((o, i) => `<button class="quiz-opt ${zh2en ? 'en' : ''}" type="button" data-quiz-opt="${i}" data-correct="${o === item.answer ? 1 : 0}">${esc(o)}</button>`).join('')}
      </div>
    </div>
    <p class="hint">答完自动跳到下一题</p>
  </div>`;
}

function makeReportPoster() {
  const rep = buildReport();
  const c = document.createElement('canvas');
  c.width = 900;
  c.height = 1200;
  const g = c.getContext('2d');
  g.fillStyle = '#f6f2ea';
  g.fillRect(0, 0, 900, 1200);
  g.strokeStyle = 'rgba(29,26,20,.14)';
  g.lineWidth = 2;
  g.strokeRect(40, 40, 820, 1120);
  g.fillStyle = '#a33b2b';
  g.fillRect(80, 96, 64, 6);
  g.fillStyle = '#1d1a14';
  g.font = '600 34px "Songti SC", serif';
  g.fillText('拾 词', 80, 158);
  g.font = '400 20px "PingFang SC", sans-serif';
  g.fillStyle = '#8f8877';
  g.fillText('SHICI · 学习周报', 80, 194);

  g.fillStyle = '#1d1a14';
  g.font = '600 56px "Songti SC", serif';
  g.fillText('这一周，拾起了 ' + rep.nw + ' 个新词', 80, 300);
  g.font = '400 22px "PingFang SC", sans-serif';
  g.fillStyle = '#8f8877';
  const end = new Date();
  const start = new Date(end.getTime() - 6 * 86400000);
  const fmt = (d) => `${d.getMonth() + 1}月${d.getDate()}日`;
  g.fillText(`${fmt(start)} — ${fmt(end)}`, 80, 344);

  const items = [
    ['新学', rep.nw + ' 词'],
    ['复习', rep.rv + ' 次'],
    ['正确率', rep.acc === null ? '—' : rep.acc + '%'],
    ['连续打卡', rep.streak + ' 天'],
  ];
  let x = 80;
  for (const [k, v] of items) {
    g.fillStyle = '#a33b2b';
    g.fillRect(x, 420, 4, 74);
    g.fillStyle = '#1d1a14';
    g.font = '600 40px "Songti SC", serif';
    g.fillText(v, x + 22, 470);
    g.fillStyle = '#8f8877';
    g.font = '400 18px "PingFang SC", sans-serif';
    g.fillText(k, x + 22, 502);
    x += 200;
  }

  // 7 天柱状
  const max = Math.max(1, ...rep.week.map((d) => d.n));
  const base = 760;
  g.strokeStyle = 'rgba(29,26,20,.14)';
  g.beginPath();
  g.moveTo(80, base);
  g.lineTo(820, base);
  g.stroke();
  rep.week.forEach((d, i) => {
    const h = Math.round((d.n / max) * 210);
    const bx = 100 + i * 100;
    g.fillStyle = d.n ? 'rgba(163,59,43,.75)' : 'rgba(29,26,20,.12)';
    g.fillRect(bx, base - h, 52, Math.max(4, h));
    g.fillStyle = '#8f8877';
    g.font = '400 16px "PingFang SC", sans-serif';
    g.fillText(d.k.slice(5), bx + 8, base + 28);
    if (d.n) {
      g.fillStyle = '#1d1a14';
      g.font = '500 16px "PingFang SC", sans-serif';
      g.fillText(String(d.n), bx + 18, base - h - 10);
    }
  });

  g.fillStyle = '#8f8877';
  g.font = '400 20px "PingFang SC", sans-serif';
  g.fillText(`累计学习 ${rep.total} 词 · 解锁成就 ${(state.achievements || []).length} / ${ACHIEVEMENTS.length}`, 80, 950);
  g.fillText('zjsbig.github.io/shici', 80, 1100);
  g.fillStyle = '#a33b2b';
  g.font = '500 20px "Songti SC", serif';
  g.fillText('日 拱 一 卒', 726, 1100);

  const a = document.createElement('a');
  a.download = '拾词-学习周报.png';
  a.href = c.toDataURL('image/png');
  a.click();
  toast('周报海报已生成');
}

/* ---------------- 学习中心 ---------------- */
const QUOTES = [
  { en: 'The best time to plant a tree was 20 years ago. The second best time is now.', zh: '种一棵树最好的时间是二十年前，其次是现在。' },
  { en: 'It always seems impossible until it is done.', zh: '事情在做成之前，总看起来不可能。' },
  { en: 'The more that you read, the more things you will know.', zh: '你读得越多，知道得就越多。' },
  { en: 'Success is the sum of small efforts repeated day in and day out.', zh: '成功是日复一日小努力的总和。' },
  { en: 'A journey of a thousand miles begins with a single step.', zh: '千里之行，始于足下。' },
  { en: 'What you do every day matters more than what you do once in a while.', zh: '每天做什么，比偶尔做什么更重要。' },
  { en: 'The limits of my language mean the limits of my world.', zh: '语言的边界，就是世界的边界。' },
  { en: 'Learning another language is not only learning different words for the same things, but learning another way to think about things.', zh: '学一门语言不只是记对应的词，而是学另一种思考方式。' },
  { en: 'Fall seven times, stand up eight.', zh: '跌倒七次，第八次也要站起来。' },
  { en: 'Small daily improvements are the key to staggering long-term results.', zh: '每天进步一点点，长期结果会惊人。' },
];

const ACHIEVEMENTS = [
  { id: 'first', name: '初次遇见', desc: '收录第一个生词', test: () => state.entries.length >= 1 },
  { id: 'ten', name: '拾词十枚', desc: '生词本满 10 个', test: () => state.entries.length >= 10 },
  { id: 'fifty', name: '小有积累', desc: '生词本满 50 个', test: () => state.entries.length >= 50 },
  { id: 'streak3', name: '三日不断', desc: '连续学习 3 天', test: () => studyStreak() >= 3 },
  { id: 'streak7', name: '七日之功', desc: '连续学习 7 天', test: () => studyStreak() >= 7 },
  { id: 'hundred', name: '百词斩获', desc: '累计学习 100 词', test: () => Object.keys(state.study.words).length >= 100 },
  { id: 'quiz', name: '百发百中', desc: '测验正确率 ≥ 80%', test: () => state.study.quiz.total >= 10 && state.study.quiz.correct / state.study.quiz.total >= 0.8 },
  { id: 'challenge', name: '挑战者', desc: '完成一次每日挑战', test: () => !!(state.challenge && state.challenge.day) },
];

let achBusy = false;
function checkAchievements(silent) {
  if (achBusy) return;
  const have = new Set(state.achievements || []);
  const newly = [];
  for (const a of ACHIEVEMENTS) {
    if (have.has(a.id)) continue;
    let ok = false;
    try { ok = a.test(); } catch (e) { ok = false; }
    if (ok) newly.push(a);
  }
  if (!newly.length) return;
  achBusy = true;
  state.achievements = [...have, ...newly.map((a) => a.id)];
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  achBusy = false;
  if (!silent) {
    toast('解锁成就：' + newly[0].name);
    celebrate();
    if (ui.tab === 'hub' && $('#hubRoot')) renderHub();
  }
}

function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#a33b2b', '#c8963e', '#4c7a3d', '#2a78d6'];
  for (let i = 0; i < 26; i++) {
    const el = document.createElement('span');
    el.className = 'confetti';
    el.style.left = Math.random() * 100 + 'vw';
    el.style.background = colors[i % colors.length];
    el.style.animationDelay = (Math.random() * 0.35) + 's';
    el.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2800);
  }
}

function todayIndex() {
  const d = new Date();
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d - start) / DAY);
}

function senseOfWord(w) {
  const l = getLocal(w);
  if (l && l.senses.length) {
    const p = l.senses.find((x) => x.pos === 'adj' || x.pos === 'v') || l.senses[0];
    return p.m;
  }
  const e = state.entries.find((x) => x.text.toLowerCase() === String(w).toLowerCase());
  if (e && e.senses && e.senses.length) return e.senses[0].m;
  return '';
}

function choiceItem(w) {
  const correct = senseOfWord(w) || '（暂无释义）';
  const keys = Object.keys(window.DICT || {});
  const others = [];
  let guard = 0;
  while (others.length < 3 && guard < 400) {
    guard++;
    const x = keys[Math.floor(Math.random() * keys.length)];
    if (!x || x === w) continue;
    const t = senseOfWord(x);
    if (t && t !== correct && !others.includes(t)) others.push(t);
  }
  const options = [correct, ...others].sort(() => Math.random() - 0.5);
  return { word: w, options, answer: correct };
}

function buildReport() {
  const arr = [];
  let nw = 0, rv = 0;
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const l = studyLogDay(todayKey(d));
    const n = (l.new || 0) + (l.review || 0);
    arr.push({ k: todayKey(d), n });
    nw += l.new || 0;
    rv += l.review || 0;
  }
  const st = state.study;
  const acc = st.quiz.total ? Math.round((st.quiz.correct / st.quiz.total) * 100) : null;
  return { nw, rv, acc, streak: studyStreak(), week: arr, total: Object.keys(st.words).length };
}

function renderHub() {
  const root = $('#hubRoot');
  if (!root) return;
  if (ui.challengeQuiz) return renderChallenge(root);
  if (ui.vocabQuiz) return renderVocab(root);

  const ex = state.exam || {};
  let days = null;
  if (ex.date) {
    const d0 = new Date();
    d0.setHours(0, 0, 0, 0);
    days = Math.ceil((new Date(ex.date + 'T00:00:00') - d0) / DAY);
  }
  const q = QUOTES[(todayIndex() + ui.quoteOffset) % QUOTES.length];
  const ch = state.challenge || {};
  const doneToday = ch.day === todayKey();
  const rep = buildReport();
  const vocabScore = state.vocab && state.vocab.score ? state.vocab.score : null;
  const sub = $('#hubSub');
  if (sub) sub.textContent = `连续打卡 ${rep.streak} 天`;

  root.innerHTML = `<div class="hub-grid">
    <div class="card hub-card">
      <div class="section-label">每 日 挑 战</div>
      ${doneToday
        ? `<div class="hub-num">${ch.score} / 5</div><p class="hint">今天已完成挑战，明天继续。</p>`
        : '<div class="hub-num">5 题</div><p class="hint">混合词义测验，答对 4 题算过关。</p><button class="btn primary" type="button" id="startChallengeBtn">开始挑战</button>'}
    </div>

    <div class="card hub-card">
      <div class="section-label">考 试 倒 计 时</div>
      <div class="hub-num">${days === null ? '—' : (days >= 0 ? days : 0)}<small>天</small></div>
      <p class="hint">${ex.name ? esc(ex.name) + ' · ' + esc(ex.date) : '设一个目标，每天有数。'}</p>
      <div class="exam-form">
        <select id="examType">
          ${['四级', '六级', '考研', '雅思', 'GRE', '托福', '其他'].map((x) => `<option value="${x}" ${ex.name === x ? 'selected' : ''}>${x}</option>`).join('')}
        </select>
        <input type="date" id="examDate" value="${ex.date || ''}">
        <button class="btn ghost" type="button" id="examSave">保存</button>
      </div>
    </div>

    <div class="card hub-card hub-quote">
      <div class="section-label">每 日 一 句</div>
      <p class="hub-quote-en">${esc(q.en)}</p>
      <p class="hub-quote-zh">${esc(q.zh)}</p>
      <div class="hub-actions">
        <button class="btn ghost" type="button" id="quoteSpeak">朗读</button>
        <button class="btn ghost" type="button" id="quoteSave">收藏到生词本</button>
        <button class="btn ghost" type="button" id="quoteNext">换一句</button>
      </div>
    </div>

    <div class="card hub-card">
      <div class="section-label">词 汇 量 测 试</div>
      <div class="hub-num">${vocabScore ? vocabScore.toLocaleString('en-US') : '—'}<small>${vocabScore ? ' 词' : ''}</small></div>
      <p class="hint">20 个词，快速估算词汇量。</p>
      <button class="btn ghost" type="button" id="startVocabBtn">${vocabScore ? '再测一次' : '开始测试'}</button>
    </div>

    <div class="card hub-card hub-report">
      <div class="section-label">近 7 天 学 习 报 告</div>
      <div class="report-nums">
        <div><b>${rep.nw}</b><span>新词</span></div>
        <div><b>${rep.rv}</b><span>复习</span></div>
        <div><b>${rep.acc === null ? '—' : rep.acc + '%'}</b><span>正确率</span></div>
        <div><b>${rep.streak}</b><span>连续天</span></div>
      </div>
      <div class="report-bars">${rep.week.map((d) => `<i style="height:${Math.max(6, Math.round((d.n / Math.max(1, ...rep.week.map((x) => x.n))) * 100))}%"></i>`).join('')}</div>
      <div class="hub-actions">
        <button class="btn ghost" type="button" id="shareReportBtn">复制周报文字</button>
        <button class="btn ghost" type="button" id="reportPosterBtn">生成周报海报</button>
      </div>
    </div>

    <div class="card hub-card hub-ach">
      <div class="section-label">成 就<span class="bad-count">${(state.achievements || []).length} / ${ACHIEVEMENTS.length}</span></div>
      <div class="ach-grid">
        ${ACHIEVEMENTS.map((a) => {
          const on = (state.achievements || []).includes(a.id);
          return `<div class="ach ${on ? 'on' : ''}" title="${esc(a.desc)}"><b>${on ? '◆' : '◇'}</b><span>${esc(a.name)}</span></div>`;
        }).join('')}
      </div>
    </div>

    <div class="card hub-card hub-reading wide">
      <div class="section-label">阅 读 模 式</div>
      <p class="hint">粘贴一段英文文章，点任意单词查释义、收藏。</p>
      <textarea id="readerInput" placeholder="Paste an article here…">${esc(state.reader || '')}</textarea>
      <div class="hub-actions">
        <button class="btn primary" type="button" id="readerStartBtn">开始阅读</button>
        ${state.reader ? '<button class="btn ghost" type="button" id="readerClear">清除文章</button>' : ''}
      </div>
    </div>
  </div>
  <div id="readerArea"></div>`;
  if (state.reader) renderReaderText();
}

/* 每日挑战 */
function startChallenge() {
  const pool = [...new Set([...Object.keys(state.study.words), ...studyPool(state.study.book)])];
  const words = [];
  while (words.length < 5 && pool.length) {
    const w = pool[Math.floor(Math.random() * pool.length)];
    if (!words.includes(w)) words.push(w);
  }
  ui.challengeQuiz = { items: words.map((w) => choiceItem(w)), i: 0, correct: 0, locked: false };
  renderHub();
}

function renderChallenge(root) {
  const q = ui.challengeQuiz;
  if (q.done || q.i >= q.items.length) {
    const pct = Math.round((q.correct / q.items.length) * 100);
    root.innerHTML = `<div class="review-wrap review-done">
      <div class="big">${pct >= 80 ? '🎉' : '💪'}</div>
      <h3>挑战完成 · ${q.correct} / ${q.items.length}</h3>
      <p>${pct >= 80 ? '状态不错，明天继续。' : '再背一轮更稳。'}</p>
      <button class="btn primary" type="button" id="chBackBtn">回学习中心</button>
    </div>`;
    return;
  }
  const item = q.items[q.i];
  root.innerHTML = `<div class="review-wrap quiz-wrap">
    <div class="review-top">
      <span>挑战 ${q.i + 1} / ${q.items.length}</span>
      <div class="progress"><i style="width:${Math.round((q.i / q.items.length) * 100)}%"></i></div>
      <button class="link" type="button" id="chExitBtn">退出</button>
    </div>
    <div class="card quiz-card">
      <div class="chip">选出正确的中文释义</div>
      <div class="quiz-word">${esc(item.word)}</div>
      <div class="quiz-opts">${item.options.map((o, i) => `<button class="quiz-opt" type="button" data-ch-opt="${i}" data-correct="${o === item.answer ? 1 : 0}">${esc(o)}</button>`).join('')}</div>
    </div>
  </div>`;
}

/* 词汇量测试 */
function startVocabTest() {
  const tiers = [['高中', 4], ['四级', 4], ['六级', 4], ['考研', 3], ['托福', 3], ['GRE', 2]];
  const words = [];
  for (const [tag, n] of tiers) {
    const p = studyPool(tag);
    for (let i = 0; i < n && p.length; i++) {
      const w = p[Math.floor(Math.random() * p.length)];
      if (!words.includes(w)) words.push(w);
    }
  }
  ui.vocabQuiz = { words, i: 0, known: 0 };
  renderHub();
}

function renderVocab(root) {
  const q = ui.vocabQuiz;
  if (q.i >= q.words.length) {
    const ratio = q.words.length ? q.known / q.words.length : 0;
    const score = Math.round(ratio * 18000 / 100) * 100;
    if (!q.saved) {
      q.saved = true;
      state.vocab = { score, at: Date.now() };
      saveState();
    }
    root.innerHTML = `<div class="review-wrap review-done">
      <div class="big">📚</div>
      <h3>估算词汇量：约 ${score.toLocaleString('en-US')} 词</h3>
      <p>认识 ${q.known} / ${q.words.length}（仅供参考）</p>
      <button class="btn primary" type="button" id="vocabBackBtn">回学习中心</button>
    </div>`;
    return;
  }
  const w = q.words[q.i];
  const local = getLocal(w);
  const phonetic = local ? local.phonetic : '';
  root.innerHTML = `<div class="review-wrap quiz-wrap">
    <div class="review-top">
      <span>词汇量测试 ${q.i + 1} / ${q.words.length}</span>
      <div class="progress"><i style="width:${Math.round((q.i / q.words.length) * 100)}%"></i></div>
      <button class="link" type="button" id="vocabExitBtn">退出</button>
    </div>
    <div class="card quiz-card vocab-card">
      <div class="chip">你认识这个词吗？</div>
      <div class="quiz-word">${esc(w)}</div>
      ${phonetic ? `<div class="flash-ph">/${esc(phonetic)}/</div>` : ''}
      <div class="vocab-actions">
        <button class="btn ghost" type="button" data-vocab="unknown">不认识</button>
        <button class="btn primary" type="button" data-vocab="known">认识</button>
      </div>
    </div>
    <p class="hint">凭第一反应即可，不用纠结。</p>
  </div>`;
}

/* 阅读模式 */
function renderReaderText() {
  const host = $('#readerArea');
  if (!host) return;
  host.innerHTML = `<div class="card reader-card">
    <div class="reader-head"><div class="section-label">阅 读 中</div><span class="hint">点击单词查释义</span></div>
    <div class="reader-text" id="readerText"></div>
    <div id="readerPop"></div>
  </div>`;
  const el = $('#readerText');
  const text = String(state.reader || '').slice(0, 20000);
  const parts = text.split(/(\b[A-Za-z][A-Za-z'’-]*\b)/);
  el.innerHTML = parts.map((seg) => {
    if (!/^[A-Za-z][A-Za-z'’-]*$/.test(seg)) return esc(seg);
    const saved = findEntryByText(seg);
    return `<span class="rword${saved ? ' saved' : ''}" data-rword="${esc(seg)}">${esc(seg)}</span>`;
  }).join('');
}

function showReaderPop(word) {
  const pop = $('#readerPop');
  if (!pop) return;
  const local = getLocal(word);
  const saved = findEntryByText(word);
  const senses = local ? local.senses : (saved ? saved.senses : []);
  const zh = senses.length ? senses.map((x) => `${posLabel(x.pos)} ${x.m}`).join('；') : '本地词库没有这个词';
  pop.innerHTML = `<div class="reader-pop">
    <div class="rp-head"><b>${esc(word)}</b>${local && local.phonetic ? `<span class="phonetic">/${esc(local.phonetic)}/</span>` : ''}</div>
    <div class="rp-zh">${esc(zh)}</div>
    <div class="hub-actions">
      <button class="btn ghost" type="button" id="readerPopSpeak">朗读</button>
      ${saved ? '<span class="saved-note">已在生词本</span>' : `<button class="btn primary" type="button" id="readerPopSave" ${local ? '' : 'disabled'}>收进生词本</button>`}
      <button class="btn ghost" type="button" id="readerPopClose">关闭</button>
    </div>
  </div>`;
}

/* ---------------- 统计 ---------------- */
function last7Days() {
  const out = [];
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * DAY);
    out.push({ key: todayKey(d), label: '日一二三四五六'[d.getDay()], count: 0 });
  }
  for (const e of state.entries) {
    const k = todayKey(new Date(e.createdAt));
    const row = out.find((r) => r.key === k);
    if (row) row.count++;
  }
  return out;
}

function calcStreak() {
  const days = new Set();
  for (const e of state.entries) {
    days.add(todayKey(new Date(e.createdAt)));
    if (e.lastReview) days.add(todayKey(new Date(e.lastReview)));
  }
  let streak = 0;
  const d = new Date();
  if (!days.has(todayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(todayKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

function renderStats() {
  const now = Date.now();
  const total = state.entries.length;
  const today = state.entries.filter((e) => todayKey(new Date(e.createdAt)) === todayKey()).length;
  const due = dueEntries().length;
  const streak = calcStreak();
  const known = state.entries.filter((e) => e.status === 'known').length;
  const learning = state.entries.filter((e) => e.status === 'learning').length;
  const fresh = state.entries.filter((e) => e.status === 'new').length;

  const days = last7Days();
  const max = Math.max(1, ...days.map((d) => d.count));

  const bars = days.map((d) => {
    const h = d.count ? Math.round(10 + (d.count / max) * 78) : 2;
    return `<div class="bar-col" tabindex="0" data-tip="${d.key} · ${d.count} 个" aria-label="${d.key} 新增 ${d.count} 个">
      <span class="bar-max" style="visibility:${d.count === max && d.count > 0 ? 'visible' : 'hidden'}">${d.count}</span>
      <div class="bar ${d.count ? '' : 'zero'}" style="height:${h}%"></div>
      <span class="dlabel">${d.label}</span>
    </div>`;
  }).join('');

  const table = `<details class="table-view">
    <summary>看表格</summary>
    <table><thead><tr><th>日期</th><th>新增</th></tr></thead><tbody>
      ${days.map((d) => `<tr><td>${d.key}</td><td>${d.count}</td></tr>`).join('')}
    </tbody></table>
  </details>`;

  $('#statsRoot').innerHTML = `
    <div class="stat-grid">
      <div class="stat"><div class="v">${total}</div><div class="k">生词总数</div></div>
      <div class="stat"><div class="v">${today}</div><div class="k">今天新增</div></div>
      <div class="stat"><div class="v">${due}</div><div class="k">待复习</div></div>
      <div class="stat"><div class="v">${streak}<small>天</small></div><div class="k">连续学习</div></div>
    </div>
    <div class="card chart-card">
      <div class="card-head"><h3>近 7 天新增</h3><span class="muted">每天收进本子的词</span></div>
      <div class="bars-wrap">
        <div class="bars" role="img" aria-label="近七天每天新增的单词数">${bars}</div>
      </div>
      ${table}
    </div>
    <div class="card" style="margin-top:16px">
      <div class="card-head"><h3>状态分布</h3><span class="muted">共 ${total} 个</span></div>
      <div class="status-row">
        <span class="status new">新词 ${fresh}</span>
        <span class="status learning">学习中 ${learning}</span>
        <span class="status known">已掌握 ${known}</span>
      </div>
    </div>`;
  const stt = studyStats();
  const stAcc = stt.acc === null ? '—' : stt.acc + '%';
  $('#statsRoot').innerHTML += `
    <div class="card" style="margin-top:16px">
      <div class="card-head"><h3>背单词</h3><span class="muted">当前词书：${esc(state.study.book)}</span></div>
      <div class="status-row">
        <span>累计学习 <b>${stt.learned}</b></span>
        <span>连续打卡 <b>${stt.streak}</b> 天</span>
        <span>今日新词 <b>${stt.todayNew}</b></span>
        <span>今日复习 <b>${stt.todayReview}</b></span>
        <span>测验正确率 <b>${stAcc}</b></span>
      </div>
    </div>`;
}

/* ---------------- 导出 / 导入 / 分享 ---------------- */
function exportJSON() {
  const data = { version: 1, app: '拾词', exportedAt: new Date().toISOString(), entries: state.entries, history: state.history, settings: state.settings, study: state.study };
  download(`拾词-备份-${todayKey()}.json`, JSON.stringify(data, null, 2), 'application/json');
  toast('备份文件已下载');
}

const csvCell = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
function exportCSV() {
  if (!state.entries.length) { toast('生词本还是空的'); return; }
  const head = ['单词', '释义', '音标', '考试', '标签', '状态', '笔记', '添加时间', '下次复习'];
  const rows = state.entries.map((e) => [
    e.text, e.zh, e.phonetic, examLabel(e.exam), (e.tags || []).join(' '), STATUS_LABEL[e.status] || '',
    e.note, fmtDate(e.createdAt), e.nextReview ? fmtDate(e.nextReview) : '',
  ]);
  const csv = '﻿' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  download(`拾词-生词本-${todayKey()}.csv`, csv, 'text/csv;charset=utf-8');
  toast('CSV 已下载，可以用 Excel 打开');
}

function normalizeEntry(raw) {
  return {
    id: raw.id || uid(),
    type: raw.type === 'sentence' ? 'sentence' : 'word',
    text: String(raw.text || '').slice(0, 500),
    zh: String(raw.zh || ''),
    senses: Array.isArray(raw.senses) ? raw.senses.filter((s) => s && s.m).map((s) => ({ pos: String(s.pos || ''), m: String(s.m) })).slice(0, 8) : [],
    phonetic: String(raw.phonetic || ''),
    exam: String(raw.exam || ''),
    exams: Array.isArray(raw.exams) ? raw.exams.map(String).slice(0, 6) : [],
    forms: Array.isArray(raw.forms) ? raw.forms.map(String).slice(0, 6) : [],
    defs: Array.isArray(raw.defs) ? raw.defs.slice(0, 8) : [],
    examples: Array.isArray(raw.examples) ? raw.examples.slice(0, 5) : [],
    audio: String(raw.audio || ''),
    note: String(raw.note || ''),
    tags: Array.isArray(raw.tags) ? raw.tags.slice(0, 12) : [],
    starred: !!raw.starred,
    status: ['new', 'learning', 'known'].includes(raw.status) ? raw.status : 'new',
    stage: Number(raw.stage) || 0,
    reviews: Number(raw.reviews) || 0,
    nextReview: Number(raw.nextReview) || Date.now(),
    createdAt: Number(raw.createdAt) || Date.now(),
    lastReview: Number(raw.lastReview) || 0,
  };
}

const IMPORT_HEADERS = {
  word: ['单词', 'word', '英文', '词', 'text', 'term', 'vocabulary', '词汇'],
  zh: ['释义', '中文', '意思', '翻译', 'meaning', 'zh', 'definition', 'translation', '中文释义', '解释'],
  phonetic: ['音标', 'phonetic', 'ipa', 'pronunciation'],
  note: ['笔记', 'note', '备注', 'memo'],
  tags: ['标签', 'tags', 'tag'],
  exam: ['考试', '词书', 'exam', 'book', 'category'],
};

const normHeader = (h) => String(h || '').replace(/^﻿/, '').replace(/\s+/g, '').toLowerCase();

// 逗号 / 制表符 / 分号都能吃，支持引号里的逗号
function parseDelimited(text) {
  const clean = String(text || '').replace(/^﻿/, '');
  const first = clean.split(/\r?\n/)[0] || '';
  let delim = ',';
  let best = 1;
  for (const d of [',', '\t', ';']) {
    const n = first.split(d).length;
    if (n > best) { best = n; delim = d; }
  }
  const rows = [];
  let row = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"') {
        if (clean[i + 1] === '"') { cur += '"'; i++; } else quoted = false;
      } else cur += c;
    } else if (c === '"') {
      quoted = true;
    } else if (c === delim) {
      row.push(cur); cur = '';
    } else if (c === '\n') {
      row.push(cur); cur = '';
      if (row.some((x) => String(x).trim() !== '')) rows.push(row);
      row = [];
    } else if (c !== '\r') {
      cur += c;
    }
  }
  row.push(cur);
  if (row.some((x) => String(x).trim() !== '')) rows.push(row);
  return rows;
}

// TXT：每行一个词，支持 英文,中文 / 英文 中文 / 中文 英文 / 只有英文
function parseTxtLines(text) {
  const rows = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/^﻿/, '').trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    let parts = line.split(/\t+/).map((x) => x.trim()).filter(Boolean);
    if (parts.length < 2) parts = line.split(/\s*[,，;；|]\s*/).map((x) => x.trim()).filter(Boolean);
    let word = '';
    let zh = '';
    if (parts.length >= 2) {
      word = parts[0];
      zh = parts.slice(1).join(' ');
    } else {
      const enFirst = line.match(/^([A-Za-z][A-Za-z'’\- ]*?)\s+([一-鿿].*)$/);
      const zhFirst = line.match(/^([一-鿿][^A-Za-z]*?)\s+([A-Za-z][A-Za-z'’\- ]*)$/);
      if (enFirst) { word = enFirst[1].trim(); zh = enFirst[2].trim(); }
      else if (zhFirst) { word = zhFirst[2].trim(); zh = zhFirst[1].trim(); }
      else word = line;
    }
    if (word) rows.push([word, zh]);
  }
  return rows;
}

function rowsToVocab(rows) {
  if (!rows.length) return [];
  const head = rows[0].map(normHeader);
  const cols = {};
  for (const [key, names] of Object.entries(IMPORT_HEADERS)) {
    const idx = head.findIndex((h) => names.some((n) => h === n || (h.length > 1 && h.includes(n))));
    if (idx >= 0) cols[key] = idx;
  }
  const hasHeader = cols.word !== undefined || cols.zh !== undefined;
  const data = hasHeader ? rows.slice(1) : rows;
  const pick = (r, key, fallback) => (cols[key] !== undefined ? String(r[cols[key]] || '').trim() : (fallback !== undefined ? String(r[fallback] || '').trim() : ''));
  return data.map((r) => [
    pick(r, 'word', 0),
    pick(r, 'zh', 1),
    pick(r, 'phonetic'),
    pick(r, 'note'),
    pick(r, 'tags'),
    pick(r, 'exam'),
  ]).filter((r) => r[0]);
}

function importRows(rows) {
  let added = 0;
  let merged = 0;
  let skipped = 0;
  const existing = new Map(state.entries.map((e) => [e.text.trim().toLowerCase(), e]));
  for (const r of rows) {
    let text = String(r[0] || '').trim().replace(/\s+/g, ' ');
    let zh = String(r[1] || '').trim();
    if (!text) { skipped++; continue; }
    // 中文在前、英文在后时自动换位
    if (/[一-鿿]/.test(text) && /^[A-Za-z]/.test(zh)) { const t = text; text = zh; zh = t; }
    text = text.slice(0, 500);
    const key = text.toLowerCase();
    if (existing.has(key)) {
      const e = existing.get(key);
      if (zh && !e.zh) {
        e.zh = zh;
        if (!e.senses || !e.senses.length) e.senses = [{ pos: '', m: zh }];
        merged++;
      } else skipped++;
      continue;
    }
    const local = getLocal(text);
    const senses = local && local.senses.length
      ? local.senses.slice(0, 3).map((s) => ({ pos: s.pos || '', m: s.m || '' }))
      : (zh ? [{ pos: '', m: zh }] : []);
    const entry = normalizeEntry({
      text,
      zh: zh || sensesToZh(senses),
      senses,
      phonetic: (local && local.phonetic) || String(r[2] || ''),
      note: String(r[3] || ''),
      tags: String(r[4] || '').split(/[,，;；\s]+/).filter(Boolean).slice(0, 8),
      exams: String(r[5] || '') ? [String(r[5]).trim()] : ((local && local.tags) || []),
      forms: (local && local.forms) || [],
      status: 'new',
      nextReview: Date.now(),
      createdAt: Date.now(),
    });
    state.entries.push(entry);
    existing.set(key, entry);
    added++;
  }
  saveState();
  renderBook();
  toast(`导入完成：新增 ${added} 个${merged ? `，补释义 ${merged} 个` : ''}${skipped ? `，跳过 ${skipped} 个` : ''}`);
}

function importFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const raw = String(reader.result || '').replace(/^﻿/, '');
      const text = raw.trim();
      if (!text) throw new Error('文件是空的');
      if (/\.json$/i.test(file.name) || text.startsWith('{') || text.startsWith('[')) {
        const data = JSON.parse(text);
        const incoming = Array.isArray(data) ? data : data.entries;
        if (!Array.isArray(incoming)) throw new Error('没有找到 entries');
        const existingIds = new Set(state.entries.map((e) => e.id));
        const existingTexts = new Set(state.entries.map((e) => e.text.toLowerCase()));
        let added = 0;
        for (const item of incoming) {
          if (!item || !item.text) continue;
          const t = String(item.text).toLowerCase();
          if (existingIds.has(item.id) || (existingTexts.has(t) && !item.id)) continue;
          state.entries.push(normalizeEntry(item));
          added++;
        }
        saveState();
        renderBook();
        toast(`导入了 ${added} 个词`);
        return;
      }
      const isCsv = /\.(csv|tsv)$/i.test(file.name) || text.includes('\t') || text.includes(',');
      const rows = isCsv ? parseDelimited(text) : parseTxtLines(text);
      const vocab = rowsToVocab(rows);
      if (!vocab.length) throw new Error('没有找到可导入的行');
      importRows(vocab);
    } catch (e) {
      console.error(e);
      toast(`导入失败：${e.message || '格式不对'}`);
    }
  };
  reader.readAsText(file);
}

async function copyShareLink() {
  const url = location.href;
  if (location.protocol === 'file:') {
    toast('现在还是本地文件，部署上线后才能分享链接');
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('链接已复制，同学打开会有自己的独立生词本');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = url; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
    toast('链接已复制');
  }
}

/* ---------------- 导航 ---------------- */
function updateBadges() {
  $('#badgeBook').textContent = state.entries.length;
  const due = dueEntries().length;
  const b = $('#badgeDue');
  b.textContent = due;
  b.classList.toggle('hot', due > 0);
  renderSideRail();
  checkAchievements(false);
}

// 查词页右侧的小卡片：今日复习 / 连续学习
function renderSideRail() {
  const dueEl = $('#sideDue');
  if (!dueEl) return;
  dueEl.textContent = dueEntries().length;
  const streakEl = $('#sideStreak');
  if (streakEl) streakEl.textContent = calcStreak();
  const dots = $('#sideDots');
  if (!dots) return;
  renderSideQuote();
  dots.innerHTML = '';
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const k = todayKey(d);
    const on = state.entries.some((e) => todayKey(new Date(e.createdAt)) === k
      || (e.lastReview && todayKey(new Date(e.lastReview)) === k));
    const s = document.createElement('span');
    s.className = 'dot' + (on ? ' on' : '');
    dots.appendChild(s);
  }
}

function switchTab(name) {
  ui.tab = name;
  $$('.tab').forEach((b) => {
    const on = b.dataset.tab === name;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', String(on));
  });
  $$('.panel').forEach((p) => p.classList.toggle('active', p.id === `panel-${name}`));
  if (name === 'book') renderBook();
  if (name === 'study') renderStudy();
  if (name === 'hub') renderHub();
  if (name === 'review') { ui.session = null; renderReview(); }
  if (name === 'stats') renderStats();
  if (name === 'lookup' && !ui.result) renderWelcome();
  if (location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
  updateBadges();
}

/* ---------------- 事件绑定 ---------------- */
function bindEvents() {
  $('#searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('#q').value.trim();
    if (!q) { $('#q').focus(); return; }
    doLookup(q);
  });

  // Safari 里输入框内的回车不一定触发表单提交，显式处理一次
  $('#q').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const q = $('#q').value.trim();
      if (q) doLookup(q);
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      resetLookup();
    }
  });

  $$('.tab').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.tab === 'lookup' && ui.tab === 'lookup') { resetLookup(); return; }
    switchTab(b.dataset.tab);
  }));
  const brandEl = document.querySelector('.brand');
  if (brandEl) {
    brandEl.style.cursor = 'pointer';
    brandEl.title = '回到首页';
    brandEl.addEventListener('click', () => { switchTab('lookup'); resetLookup(); });
  }

  const sideBtn = $('#sideReviewBtn');
  if (sideBtn) sideBtn.addEventListener('click', () => switchTab('review'));
  const sideQuoteNext = $('#sideQuoteNext');
  if (sideQuoteNext) sideQuoteNext.addEventListener('click', () => { ui.quoteOffset += 1; renderSideRail(); });
  const sideQuoteSpeak = $('#sideQuoteSpeak');
  if (sideQuoteSpeak) sideQuoteSpeak.addEventListener('click', () => {
    const q = QUOTES[(todayIndex() + ui.quoteOffset) % QUOTES.length];
    speak(q.en, youdaoAudio(q.en, 2));
  });

  // 背单词
  const studyRoot = $('#studyRoot');
  if (studyRoot) studyRoot.addEventListener('click', (e) => {
    const bookBtn = e.target.closest('[data-book]');
    if (bookBtn) { state.study.book = bookBtn.getAttribute('data-book'); saveState(); renderStudy(); return; }
    const goalBtn = e.target.closest('[data-goal]');
    if (goalBtn) { state.study.goal = Number(goalBtn.getAttribute('data-goal')); saveState(); renderStudy(); return; }
    if (e.target.closest('#goalCustomSave')) {
      const inp = $('#goalCustomInput');
      const v = inp ? Math.round(Number(inp.value)) : NaN;
      if (!Number.isFinite(v) || v < 5 || v > 500) { toast('请输入 5–500 之间的数字'); return; }
      state.study.goal = v; saveState(); renderStudy(); toast(`每日新词已设为 ${v} 个`);
      return;
    }

    // 面板按钮
    if (e.target.closest('#startStudyBtn')) { startStudy('mix'); return; }
    if (e.target.closest('#startReviewOnlyBtn')) { startStudy('review'); return; }
    if (e.target.closest('#reviewBadBtn')) { startStudy('bad'); return; }
    if (e.target.closest('#startEn2ZhBtn')) { startQuiz('choice'); return; }
    if (e.target.closest('#startZh2EnBtn')) { startQuiz('zh2en'); return; }
    if (e.target.closest('#startSpellBtn')) { startQuiz('spell'); return; }
    if (e.target.closest('#startDictBtn')) { startQuiz('dict'); return; }
    const bw = e.target.closest('[data-review-word]');
    if (bw) {
      ui.study = {
        queue: [bw.getAttribute('data-review-word')], i: 0, flipped: false, mode: 'bad',
        stats: { good: 0, fuzzy: 0, bad: 0 },
      };
      renderStudy();
      return;
    }

    // 学习会话
    if (e.target.closest('#studyExit')) { ui.study = null; renderStudy(); return; }
    if (e.target.closest('#studyAgainBtn')) { ui.study = null; startStudy('mix'); return; }
    if (e.target.closest('#studyBackBtn')) { ui.study = null; renderStudy(); return; }
    if (e.target.closest('#studySpeak')) {
      const w = ui.study && ui.study.queue[ui.study.i];
      if (w) speak(w, youdaoAudio(w, 2));
      return;
    }
    if (e.target.closest('#studyReveal')) {
      if (ui.study) { ui.study.flipped = true; renderStudy(); }
      return;
    }
    if (e.target.closest('#studyAddBtn')) {
      const w = ui.study && ui.study.queue[ui.study.i];
      if (w) addWordToBook(w);
      return;
    }
    const grade = e.target.closest('[data-grade]');
    if (grade && ui.study) {
      gradeStudy(ui.study.queue[ui.study.i], grade.getAttribute('data-grade'));
      ui.study.i += 1;
      ui.study.flipped = false;
      saveState();
      renderStudy();
      return;
    }
    if (e.target.closest('#studyCard') && ui.study) {
      ui.study.flipped = !ui.study.flipped;
      renderStudy();
      return;
    }

    // 测验
    if (e.target.closest('#quizExit')) { ui.quiz = null; renderStudy(); return; }
    if (e.target.closest('#quizAgainBtn')) { const m = ui.quiz ? ui.quiz.mode : 'choice'; ui.quiz = null; startQuiz(m); return; }
    if (e.target.closest('#quizBackBtn')) { ui.quiz = null; renderStudy(); return; }
    if (e.target.closest('#spellPlay')) {
      const q = ui.quiz;
      if (q && q.items[q.i]) speak(q.items[q.i].word, youdaoAudio(q.items[q.i].word, 2));
      return;
    }
    if (e.target.closest('#spellSubmit')) { checkSpellAnswer(false); return; }
    if (e.target.closest('#spellSkip')) { checkSpellAnswer(true); return; }
    const opt = e.target.closest('[data-quiz-opt]');
    if (opt && ui.quiz && !ui.quiz.locked) {
      ui.quiz.locked = true;
      const ok = opt.getAttribute('data-correct') === '1';
      opt.classList.add(ok ? 'ok' : 'no');
      if (!ok) {
        const right = studyRoot.querySelector('.quiz-opt[data-correct="1"]');
        if (right) right.classList.add('ok');
      }
      if (ok) ui.quiz.correct += 1;
      const qref = ui.quiz;
      setTimeout(() => {
        qref.i += 1;
        qref.locked = false;
        if (qref.i >= qref.items.length) finishQuiz();
        else renderStudy();
      }, 650);
    }
  });
  if (studyRoot) studyRoot.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target && e.target.id === 'spellInput') {
      e.preventDefault();
      checkSpellAnswer(false);
    }
    if (e.key === 'Enter' && e.target && e.target.id === 'goalCustomInput') {
      e.preventDefault();
      const save = $('#goalCustomSave');
      if (save) save.click();
    }
  });

  // 学习中心
  const hubRoot = $('#hubRoot');
  if (hubRoot) hubRoot.addEventListener('click', (e) => {
    if (e.target.closest('#startChallengeBtn')) { startChallenge(); return; }
    const chOpt = e.target.closest('[data-ch-opt]');
    if (chOpt && ui.challengeQuiz && !ui.challengeQuiz.locked) {
      const q = ui.challengeQuiz;
      q.locked = true;
      const ok = chOpt.getAttribute('data-correct') === '1';
      chOpt.classList.add(ok ? 'ok' : 'no');
      if (!ok) {
        const right = hubRoot.querySelector('.quiz-opt[data-correct="1"]');
        if (right) right.classList.add('ok');
      }
      if (ok) q.correct += 1;
      setTimeout(() => {
        q.i += 1;
        q.locked = false;
        if (q.i >= q.items.length) {
          q.done = true;
          state.challenge = { day: todayKey(), score: q.correct };
          saveState();
        }
        renderHub();
      }, 650);
      return;
    }
    if (e.target.closest('#chExitBtn') || e.target.closest('#chBackBtn')) { ui.challengeQuiz = null; renderHub(); return; }

    if (e.target.closest('#startVocabBtn')) { startVocabTest(); return; }
    const vbtn = e.target.closest('[data-vocab]');
    if (vbtn && ui.vocabQuiz) {
      if (vbtn.getAttribute('data-vocab') === 'known') ui.vocabQuiz.known += 1;
      ui.vocabQuiz.i += 1;
      renderHub();
      return;
    }
    if (e.target.closest('#vocabExitBtn') || e.target.closest('#vocabBackBtn')) { ui.vocabQuiz = null; renderHub(); return; }

    if (e.target.closest('#examSave')) {
      const type = $('#examType') ? $('#examType').value : '';
      const date = $('#examDate') ? $('#examDate').value : '';
      state.exam = { name: type, date };
      saveState();
      renderHub();
      toast('倒计时已保存');
      return;
    }

    if (e.target.closest('#quoteSpeak')) {
      const q = QUOTES[(todayIndex() + ui.quoteOffset) % QUOTES.length];
      speak(q.en, youdaoAudio(q.en, 2));
      return;
    }
    if (e.target.closest('#quoteSave')) {
      const q = QUOTES[(todayIndex() + ui.quoteOffset) % QUOTES.length];
      if (findEntryByText(q.en)) { toast('这句已经在生词本里了'); return; }
      state.entries.unshift({
        id: uid(), type: 'sentence', text: q.en, zh: q.zh, senses: [], phonetic: '',
        exams: [], forms: [], defs: [], examples: [], audio: '', note: '', tags: [],
        starred: false, status: 'new', stage: 0, reviews: 0,
        nextReview: Date.now(), createdAt: Date.now(), lastReview: 0,
      });
      saveState();
      toast('已收藏这句');
      return;
    }

    if (e.target.closest('#reportPosterBtn')) { makeReportPoster(); return; }
    if (e.target.closest('#shareReportBtn')) {
      const r = buildReport();
      const text = `拾词学习周报（${todayKey()}）：近 7 天新学 ${r.nw} 个词，复习 ${r.rv} 次，连续打卡 ${r.streak} 天${r.acc === null ? '' : `，测验正确率 ${r.acc}%`}。`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => toast('周报已复制')).catch(() => toast('复制失败'));
      } else {
        toast('浏览器不支持复制');
      }
      return;
    }

    if (e.target.closest('#readerStartBtn')) {
      const ta = $('#readerInput');
      const text = ta ? ta.value.trim() : '';
      if (!text) { toast('先粘贴一段英文文章'); return; }
      state.reader = text;
      saveState();
      renderHub();
      return;
    }
    if (e.target.closest('#readerClear')) { state.reader = ''; saveState(); renderHub(); return; }
    const rw = e.target.closest('[data-rword]');
    if (rw) { showReaderPop(rw.getAttribute('data-rword')); return; }
    if (e.target.closest('#readerPopClose')) { const p = $('#readerPop'); if (p) p.innerHTML = ''; return; }
    if (e.target.closest('#readerPopSpeak')) {
      const w = document.querySelector('#readerPop .rp-head b');
      if (w) speak(w.textContent, youdaoAudio(w.textContent, 2));
      return;
    }
    if (e.target.closest('#readerPopSave')) {
      const w = document.querySelector('#readerPop .rp-head b');
      if (w) addWordToBook(w.textContent);
      return;
    }
  });

  $('#themeBtn').addEventListener('click', cycleTheme);
  $('#shareBtnTop').addEventListener('click', copyShareLink);
  $('#shareBtnFoot').addEventListener('click', copyShareLink);

  // 我的档案 / 首次引导
  const profileBtn = $('#profileBtn');
  const profileModal = $('#profileModal');
  const profileName = $('#profileName');
  const updateBrandName = () => {
    const sub = document.querySelector('.brand-sub');
    if (sub) sub.textContent = state.profile.name ? `我的英语单词本 · ${state.profile.name}` : '我的英语单词本';
  };
  const openProfile = (onboarding) => {
    if (!profileModal) return;
    $('#profileTitle').textContent = onboarding ? '欢 迎 使 用 拾 词' : '我 的 档 案';
    $('#profileHint').textContent = onboarding
      ? '这是你的专属生词本：数据只保存在这台设备的浏览器里，和同学互不影响。'
      : '这是你的专属生词本，数据只保存在这台设备的浏览器里。';
    $('#profileSave').textContent = onboarding ? '开 始 使 用' : '保 存';
    profileName.value = state.profile.name || '';
    profileModal.hidden = false;
    setTimeout(() => profileName.focus(), 50);
  };
  const closeProfile = () => { if (profileModal) profileModal.hidden = true; };
  if (profileBtn) profileBtn.addEventListener('click', () => openProfile(false));
  const profileClose = $('#profileClose');
  if (profileClose) profileClose.addEventListener('click', () => { state.profile.onboarded = true; saveState(); closeProfile(); });
  const profileSave = $('#profileSave');
  if (profileSave) profileSave.addEventListener('click', () => {
    state.profile.name = (profileName.value || '').trim().slice(0, 20);
    state.profile.onboarded = true;
    saveState();
    updateBrandName();
    closeProfile();
    toast('档案已保存');
  });
  const profileExport = $('#profileExport');
  if (profileExport) profileExport.addEventListener('click', exportJSON);
  const profileImport = $('#profileImport');
  if (profileImport) profileImport.addEventListener('click', () => $('#importFile').click());
  updateBrandName();
  if (!state.profile.onboarded) setTimeout(() => openProfile(true), 400);

  $('#bookSearch').addEventListener('input', debounce(renderBook, 160));
  $('#bookFilter').addEventListener('change', renderBook);
  $('#bookSort').addEventListener('change', renderBook);

  $('#exportCsvBtn').addEventListener('click', exportCSV);
  $('#exportJsonBtn').addEventListener('click', exportJSON);
  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  const importTemplateBtn = $('#importTemplateBtn');
  if (importTemplateBtn) importTemplateBtn.addEventListener('click', () => {
    const csv = '\ufeff单词,释义,音标,标签\napple,苹果,/ˈæpl/,水果\nserendipity,意外发现珍奇事物的本领,,难词\n';
    download('拾词-导入模板.csv', csv, 'text/csv;charset=utf-8');
    toast('模板已下载，填好后点「导入」选这个文件');
  });
  $('#importFile').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (f) importFile(f);
    e.target.value = '';
  });

  // 生词本直接刷词
  const bookQuizPool = () => state.entries.filter((e) => e.type !== 'sentence' && getLocal(e.text)).map((e) => e.text);
  const startBookQuiz = (mode) => {
    const pool = bookQuizPool();
    if (pool.length < 4) { toast('生词本里至少要有 4 个单词才能刷'); return; }
    switchTab('study');
    startQuiz(mode, pool);
  };
  const bqEn = $('#bookQuizEnBtn');
  if (bqEn) bqEn.addEventListener('click', () => startBookQuiz('choice'));
  const bqZh = $('#bookQuizZhBtn');
  if (bqZh) bqZh.addEventListener('click', () => startBookQuiz('zh2en'));

  const list = $('#bookList');
  list.addEventListener('click', (e) => {
    const row = e.target.closest('.row');
    if (!row) return;
    const id = row.dataset.id;
    const entry = state.entries.find((x) => x.id === id);
    if (!entry) return;

    const actEl = e.target.closest('[data-act]');
    if (actEl) {
      const act = actEl.dataset.act;
      if (act === 'star') {
        e.stopPropagation();
        entry.starred = !entry.starred;
        saveState();
        renderBook();
        return;
      }
      if (act === 'speak') {
        e.stopPropagation();
        speak(entry.text, entry.audio);
        return;
      }
      if (act === 'del') {
        e.stopPropagation();
        if (confirm(`删除「${entry.text}」？`)) deleteEntry(id);
        return;
      }
      if (act === 'toggle') {
        ui.openRow = ui.openRow === id ? null : id;
        renderBook();
        return;
      }
    }

    const statusBtn = e.target.closest('[data-status]');
    if (statusBtn) {
      const s = statusBtn.dataset.status;
      entry.status = s;
      if (s === 'new') { entry.reviews = 0; entry.stage = 0; }
      if (s === 'known') entry.stage = 5;
      if (s === 'learning' && entry.stage >= 5) entry.stage = 3;
      entry.nextReview = Date.now();
      saveState();
      renderBook();
      return;
    }
  });

  list.addEventListener('input', (e) => {
    const field = e.target.closest('[data-field]');
    const row = e.target.closest('.row');
    if (field && row) saveEntryEdit(row.dataset.id);
  });

  $('#bookList').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur();
  });

  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);

    // ⌘S / Ctrl+S：直接把当前查到的词收进生词本
    if ((e.metaKey || e.ctrlKey) && (e.key === 's' || e.key === 'S')) {
      if (ui.tab === 'lookup' && ui.result && !ui.result.loading && !ui.result.error) {
        e.preventDefault();
        saveCurrent(ui.result);
        return;
      }
    }

    if (e.key === '/' && !typing) {
      e.preventDefault();
      $('#q').focus();
      return;
    }
    if (ui.tab === 'review' && ui.session) {
      if (e.key === ' ' && !typing) {
        e.preventDefault();
        const card = $('#flashcard');
        if (card) card.click();
      }
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        if (!ui.session.flipped) return;
        const map = { '1': 'bad', '2': 'fuzzy', '3': 'good' };
        const btn = document.querySelector(`.grade-row [data-grade="${map[e.key]}"]`);
        if (btn) btn.click();
      }
    }
  });
}

/* ---------------- 启动 ---------------- */
let inited = false;
function init() {
  if (inited) return;
  inited = true;
  applyTheme();
  bindEvents();
  const qi = $('#q');
  if (qi) qi.placeholder = '输入单词或句子，回车查询；' + KBD_SAVE + ' 直接收藏';
  renderRecent();
  renderHotWords();
  checkAchievements(true);
  updateBadges();
  refreshSavedSenses();
  if (!ui.result) renderWelcome();

  const hash = (location.hash || '').replace('#', '');
  if (['lookup', 'book', 'study', 'hub', 'review', 'stats'].includes(hash)) switchTab(hash);

  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

document.addEventListener('DOMContentLoaded', init);
