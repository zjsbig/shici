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
const PRESET_TAGS = ['考研阅读', '高频', '熟词僻义', '易混词', '写作', '听力', '口语'];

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
  { key: '考研真题阅读', label: '考研真题阅读', group: '考研精选', badge: '热门' },
  { key: '考研熟词僻义', label: '考研熟词僻义', group: '考研精选' },
  { key: '考研', label: '考研大纲全词', group: '考研精选' },
  { key: '四级高频', label: '四级高频', group: '大学四六级' },
  { key: '六级高频', label: '六级高频', group: '大学四六级' },
  { key: '四级', label: '四级全词', group: '大学四六级' },
  { key: '六级', label: '六级全词', group: '大学四六级' },
  { key: '学术核心AWL', label: '学术核心 AWL', group: '留学与进阶' },
  { key: '专四专八核心', label: '专四/专八核心', group: '留学与进阶' },
  { key: '雅思', label: '雅思', group: '留学与进阶' },
  { key: '托福', label: '托福', group: '留学与进阶' },
  { key: 'GRE', label: 'GRE', group: '留学与进阶' },
  { key: 'SAT', label: 'SAT', group: '留学与进阶' },
  { key: '高中', label: '高中', group: '留学与进阶' },
  { key: '__book__', label: '我的生词本', group: '我的词本' },
];

const KAOYAN_READING_SET = new Set(((window.WORDBOOKS && window.WORDBOOKS['考研真题阅读'] && window.WORDBOOKS['考研真题阅读'].words) || []).map((w) => w.toLowerCase()));
const CET6_CORE_SET = new Set(((window.WORDBOOKS && window.WORDBOOKS['六级高频'] && window.WORDBOOKS['六级高频'].words) || []).map((w) => w.toLowerCase()));

function getKaoyanPolysemy(word) {
  const map = window.KAOYAN_POLYSEMY || {};
  const k = String(word || '').toLowerCase().trim();
  if (map[k]) return map[k];
  for (const cand of guessLemmas(k)) {
    if (map[cand]) return map[cand];
  }
  return '';
}

function normalizeCustomBooks(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((b) => b && b.id && b.name && Array.isArray(b.items))
    .map((b) => ({
      id: String(b.id),
      name: String(b.name).trim().slice(0, 32),
      createdAt: Number(b.createdAt) || Date.now(),
      items: b.items
        .filter((it) => it && it.w)
        .map((it) => ({
          w: String(it.w).trim().slice(0, 80),
          zh: String(it.zh || '').trim().slice(0, 240),
          ph: String(it.ph || '').trim().slice(0, 60),
        })),
    }))
    .filter((b) => b.items.length > 0);
}

function getAllStudyBooks() {
  const custom = (state.customBooks || []).map((b) => ({
    key: 'custom:' + b.id,
    label: b.name,
    group: '我的词本',
    isCustom: true,
    customBook: b,
  }));
  return [...STUDY_BOOKS, ...custom];
}

function getBookMeta(key) {
  const found = getAllStudyBooks().find((b) => b.key === key);
  if (found) return found;
  return STUDY_BOOKS[0];
}

function getCustomWordItem(word, bookKey) {
  const k = String(word || '').toLowerCase().trim();
  const books = state.customBooks || [];
  if (bookKey && bookKey.startsWith('custom:')) {
    const id = bookKey.slice(7);
    const b = books.find((x) => x.id === id);
    if (b) {
      const hit = b.items.find((it) => it.w.toLowerCase() === k);
      if (hit) return hit;
    }
  }
  for (const b of books) {
    const hit = b.items.find((it) => it.w.toLowerCase() === k);
    if (hit) return hit;
  }
  return null;
}

function getWordInfo(word, bookKey) {
  const raw = String(word || '').trim();
  let local = getLocal(raw);
  if (!local) {
    for (const cand of guessLemmas(raw)) {
      const l = getLocal(cand);
      if (l) { local = l; break; }
    }
  }
  const saved = findEntryByText(raw);
  const custom = getCustomWordItem(raw, bookKey);
  const senses = [];
  if (custom && custom.zh && (!local || !local.senses.length)) {
    senses.push({ pos: '', m: custom.zh });
  } else if (local && local.senses.length) {
    senses.push(...local.senses);
  } else if (saved && saved.senses && saved.senses.length) {
    senses.push(...saved.senses);
  } else if (saved && saved.zh) {
    senses.push({ pos: '', m: saved.zh });
  } else if (custom && custom.zh) {
    senses.push({ pos: '', m: custom.zh });
  }
  const phonetic = (local && local.phonetic) || (custom && custom.ph) || (saved && saved.phonetic) || '';
  const tags = (local && local.tags && local.tags.length ? local.tags.slice() : (saved && saved.exams ? saved.exams.slice() : []));
  const forms = (local && local.forms) || (saved && saved.forms) || [];
  const polysemy = getKaoyanPolysemy(local ? local.word : raw);
  return {
    word: raw,
    senses,
    phonetic,
    tags,
    forms,
    polysemy,
    hasLocal: !!local,
    customZh: custom ? custom.zh : '',
  };
}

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
const ui = {
  tab: 'lookup', result: null, session: null, openRow: null, lastQuery: '',
  study: null, quiz: null, hotOffset: 0, recentOpen: false,
  challengeQuiz: null, vocabQuiz: null, quoteOffset: 0, lookupSeq: 0,
  suggestIdx: -1, suggestItems: [], readerHighlight: 'saved',
  wbViewer: { book: null, q: '', page: 0 },
  sync: { tab: 'send', token: '', url: '', incoming: null, qrOk: false },
  pwaPrompt: null,
};

function normalizeStudy(x, customBooks = []) {
  const st = x && typeof x === 'object' ? x : {};
  const validKeys = new Set([
    ...STUDY_BOOKS.map((b) => b.key),
    ...(customBooks || []).map((b) => 'custom:' + b.id),
  ]);
  return {
    book: typeof st.book === 'string' && validKeys.has(st.book) ? st.book : '考研真题阅读',
    order: st.order === 'random' ? 'random' : 'seq',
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
        s.customBooks = normalizeCustomBooks(s.customBooks);
        s.study = normalizeStudy(s.study, s.customBooks);
        s.exam = s.exam && typeof s.exam === 'object' ? { name: s.exam.name || '', date: s.exam.date || '' } : { name: '', date: '' };
        s.challenge = s.challenge && typeof s.challenge === 'object' ? { day: s.challenge.day || '', score: s.challenge.score || 0 } : { day: '', score: 0 };
        s.vocab = s.vocab && typeof s.vocab === 'object' ? { score: s.vocab.score || null, at: s.vocab.at || 0 } : { score: null, at: 0 };
        s.reader = typeof s.reader === 'string' ? s.reader : '';
        s.achievements = Array.isArray(s.achievements) ? s.achievements : [];
        s.profile = s.profile && typeof s.profile === 'object' ? { name: s.profile.name || '', onboarded: !!s.profile.onboarded } : { name: '', onboarded: true };
        return s;
      }
    }
  } catch (e) { console.warn('读取本地数据失败', e); }
  return { version: 1, entries: [], history: [], settings: { theme: 'auto' }, customBooks: [], study: normalizeStudy(), exam: { name: '', date: '' }, challenge: { day: '', score: 0 }, vocab: { score: null, at: 0 }, reader: '', achievements: [], profile: { name: '', onboarded: true } };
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

// 常见不规则变形映射（用于查词与拍图识词的词形还原）
const IRREGULAR_LEMMAS = {
  was: 'be', were: 'be', been: 'be', am: 'be', is: 'be', are: 'be',
  had: 'have', has: 'have', did: 'do', done: 'do', does: 'do',
  went: 'go', gone: 'go', came: 'come', saw: 'see', seen: 'see',
  took: 'take', taken: 'take', made: 'make', gave: 'give', given: 'give',
  found: 'find', thought: 'think', told: 'tell', became: 'become',
  left: 'leave', felt: 'feel', brought: 'bring', began: 'begin', begun: 'begin',
  kept: 'keep', held: 'hold', wrote: 'write', written: 'write',
  stood: 'stand', heard: 'hear', meant: 'mean', met: 'meet',
  ran: 'run', paid: 'pay', sat: 'sit', spoke: 'speak', spoken: 'speak',
  led: 'lead', grew: 'grow', grown: 'grow', lost: 'lose', fell: 'fall', fallen: 'fall',
  sent: 'send', built: 'build', understood: 'understand', drew: 'draw', drawn: 'draw',
  broke: 'break', broken: 'break', spent: 'spend', rose: 'rise', risen: 'rise',
  drove: 'drive', driven: 'drive', bought: 'buy', wore: 'wear', worn: 'wear',
  chose: 'choose', chosen: 'choose', sought: 'seek', caught: 'catch', taught: 'teach',
  fought: 'fight', sold: 'sell', knew: 'know', known: 'know', showed: 'show', shown: 'show',
  better: 'good', best: 'good', worse: 'bad', worst: 'bad',
  children: 'child', men: 'man', women: 'woman', people: 'person',
  teeth: 'tooth', feet: 'foot', mice: 'mouse', geese: 'goose',
  criteria: 'criterion', phenomena: 'phenomenon', analyses: 'analysis',
  crises: 'crisis', theses: 'thesis', hypotheses: 'hypothesis', indices: 'index',
};

// 常见词形还原：apples → apple，running → run，stopped → stop，studied → study，quickly → quick
function guessLemmas(word) {
  const w = word.toLowerCase();
  const out = [];
  if (IRREGULAR_LEMMAS[w]) out.push(IRREGULAR_LEMMAS[w]);
  if (w.endsWith('ies') && w.length > 4) out.push(w.slice(0, -3) + 'y');
  if (w.endsWith('ied') && w.length > 4) out.push(w.slice(0, -3) + 'y');
  if (w.endsWith('ier') && w.length > 4) out.push(w.slice(0, -3) + 'y');
  if (w.endsWith('iest') && w.length > 5) out.push(w.slice(0, -4) + 'y');
  if (w.endsWith('ves') && w.length > 4) out.push(w.slice(0, -3) + 'f', w.slice(0, -3) + 'fe');
  if (w.endsWith('es') && w.length > 3) out.push(w.slice(0, -2), w.slice(0, -1));
  if (w.endsWith('ed') && w.length > 3) {
    const stem = w.slice(0, -2);
    out.push(stem, w.slice(0, -1));
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      out.push(stem.slice(0, -1));
    }
  }
  if (w.endsWith('ing') && w.length > 4) {
    const stem = w.slice(0, -3);
    out.push(stem, stem + 'e');
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      out.push(stem.slice(0, -1));
    }
  }
  if (w.endsWith('ily') && w.length > 4) out.push(w.slice(0, -3) + 'y');
  if (w.endsWith('ly') && w.length > 4) out.push(w.slice(0, -2), w.slice(0, -2) + 'e');
  if (w.endsWith('er') && w.length > 4) {
    const stem = w.slice(0, -2);
    out.push(stem, stem + 'e');
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) out.push(stem.slice(0, -1));
  }
  if (w.endsWith('est') && w.length > 5) {
    const stem = w.slice(0, -3);
    out.push(stem, stem + 'e');
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) out.push(stem.slice(0, -1));
  }
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) out.push(w.slice(0, -1));
  return [...new Set(out)].filter((x) => x.length >= 2 && x !== w);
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

// 近义词：同词性下的核心中文词段精确重合，过滤形近词误判
function similarWords(word) {
  const local = getLocal(word);
  if (!local || !local.senses.length) return [];
  const mine = local.senses.slice(0, 2).map((s) => ({
    pos: s.pos,
    tokens: s.m.split(/[、，；;,]/).map((x) => x.trim()).filter((x) => x.length >= 2 && !/^[（(]/.test(x)).slice(0, 3),
  })).filter((x) => x.tokens.length);
  if (!mine.length) return [];
  const dict = window.DICT || {};
  const w = String(word).toLowerCase();
  const scored = [];
  for (const k in dict) {
    if (k === w || !/^[a-z\-]{3,}$/.test(k)) continue;
    // 跳过拼写非常相近的词（形近词区已展示，也避免 resilient -> repellent 这类误判）
    if (k[0] === w[0] && Math.abs(k.length - w.length) <= 2 && editDistance(w, k) <= 2) continue;
    const senses = dict[k][2] || [];
    let score = 0;
    for (const s of senses.slice(0, 2)) {
      const info = mine.find((m) => m.pos === s[0]) || mine.find((m) => !m.pos);
      if (!info) continue;
      const otherTokens = String(s[1] || '').split(/[、，；;,]/).map((x) => x.trim()).filter((x) => x.length >= 2);
      for (let i = 0; i < info.tokens.length; i++) {
        const idx = otherTokens.indexOf(info.tokens[i]);
        if (idx >= 0) {
          score += (i === 0 ? 10 : 6) + (idx === 0 ? 8 : idx === 1 ? 4 : 1);
        }
      }
    }
    if (score > 0) {
      const tags = dict[k][3] || [];
      if (tags.includes('四级') || tags.includes('六级') || tags.includes('考研')) score += 3;
      scored.push([score, k]);
    }
  }
  scored.sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1]));
  return scored.slice(0, 4).map((x) => x[1]);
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

// 中文 → 英文：扫本地词库释义，按「主释义精确命中 > 靠前词段 > 开头匹配 > 包含」+ 考纲常见度排序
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
    for (let si = 0; si < senses.length; si++) {
      const [pos, m] = senses[si];
      const s = String(m || '');
      const tokens = s.split(/[、，；;,/]/).map((x) => x.trim()).filter(Boolean);
      let score = 0;
      const exactIdx = tokens.indexOf(needle);
      if (s === needle) score = 140;
      else if (exactIdx === 0) score = 130;
      else if (exactIdx === 1) score = 114;
      else if (exactIdx >= 2) score = Math.max(92, 106 - exactIdx * 5);
      else if (tokens[0] && tokens[0].startsWith(needle)) score = 108;
      else if (s.startsWith(needle)) score = 95;
      else if (tokens.some((t) => t.startsWith(needle))) score = 88;
      else if (s.includes(needle)) score = 62;
      if (score > 0 && si > 0) score -= Math.min(12, si * 5);
      if (score > best) { best = score; hit = { pos, m: s }; }
    }
    if (best) {
      const tags = v[3] || [];
      let freqBonus = 0;
      if (tags.includes('初中')) freqBonus += 6;
      if (tags.includes('高中')) freqBonus += 5;
      if (tags.includes('四级')) freqBonus += 5;
      if (tags.includes('六级')) freqBonus += 4;
      if (tags.includes('考研')) freqBonus += 4;
      if (tags.includes('雅思')) freqBonus += 2;
      const wordStr = String(v[0] || k);
      const lenBonus = Math.max(0, 12 - wordStr.length) * 0.4;
      out.push({
        word: wordStr,
        phonetic: v[1] || '',
        sense: hit ? hit.m : (senses[0] ? senses[0][1] : ''),
        pos: hit ? hit.pos : '',
        tags,
        score: best + freqBonus + lenBonus,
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

// 查词框本地实时联想
function getSearchSuggestions(q) {
  const t = String(q || '').trim();
  if (!t) return [];
  if (/[一-鿿]/.test(t)) {
    return reverseLookup(t).slice(0, 6).map((m) => ({
      word: m.word,
      phonetic: m.phonetic,
      sense: m.sense,
    }));
  }
  if (t.length < 2 || !/^[A-Za-z][A-Za-z'’\-]*$/.test(t)) return [];
  const low = t.toLowerCase();
  const dict = window.DICT || {};
  const matches = [];
  for (const k in dict) {
    if (!k.startsWith(low)) continue;
    const v = dict[k];
    const tags = v[3] || [];
    let score = k === low ? 200 : 100 - Math.min(40, (k.length - low.length) * 4);
    if (KAOYAN_READING_SET.has(k)) score += 16;
    if (tags.includes('考研')) score += 8;
    if (tags.includes('四级') || tags.includes('六级')) score += 6;
    if (tags.includes('初中') || tags.includes('高中')) score += 4;
    const s = (v[2] && v[2][0] && v[2][0][1]) || '';
    matches.push({ word: v[0] || k, phonetic: v[1] || '', sense: s, score });
  }
  matches.sort((a, b) => b.score - a.score || a.word.length - b.word.length || a.word.localeCompare(b.word));
  return matches.slice(0, 6);
}

function hideSearchSuggest() {
  const box = $('#searchSuggest');
  if (box) { box.hidden = true; box.innerHTML = ''; }
  ui.suggestIdx = -1;
  ui.suggestItems = [];
}

function renderSearchSuggest(q) {
  const box = $('#searchSuggest');
  if (!box) return;
  const items = getSearchSuggestions(q);
  ui.suggestItems = items;
  ui.suggestIdx = -1;
  if (!items.length) { hideSearchSuggest(); return; }
  box.innerHTML = items.map((it, idx) => `<button class="sug-item" type="button" role="option" data-sug-idx="${idx}" data-sug-word="${esc(it.word)}">
      <span class="sug-main"><b>${esc(it.word)}</b>${it.phonetic ? `<span class="sug-ph">/${esc(it.phonetic)}/</span>` : ''}</span>
      <span class="sug-zh">${esc(it.sense)}</span>
    </button>`).join('');
  box.hidden = false;
}

async function fetchGoogleTranslate(text, pair = 'en|zh-CN') {
  const [slRaw, tlRaw] = String(pair).split('|');
  const sl = slRaw === 'zh-CN' ? 'zh-CN' : (slRaw || 'en');
  const tl = tlRaw || 'zh-CN';
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetchWithTimeout(url, 8000);
  if (!res.ok) throw new Error('Google 翻译服务没有响应');
  const data = await res.json();
  if (!Array.isArray(data) || !Array.isArray(data[0])) throw new Error('翻译解析失败');
  const translated = data[0].map((seg) => (Array.isArray(seg) ? seg[0] : '')).join('').trim();
  if (!translated) throw new Error('翻译结果为空');
  return { text: decodeEntities(translated), alt: [], engine: 'google' };
}

async function fetchMyMemoryTranslate(text, pair = 'en|zh-CN') {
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
    const score = Number(m.match || 0);
    if (score < 0.72) continue;
    const t = decodeEntities(m.translation || '').trim();
    if (!t || seen.has(t.toLowerCase())) continue;
    // 过滤长度明显离谱或含 URL/广告痕迹的低质匹配
    if (/https?:\/\/|www\./i.test(t) || t.length > Math.max(80, text2.length * 2.2)) continue;
    seen.add(t.toLowerCase());
    alt.push(t);
    if (alt.length >= 2) break;
  }
  return { text: text2, alt, engine: 'mymemory' };
}

async function fetchTranslate(text, pair = 'en|zh-CN') {
  // 优先走 MyMemory（国内外直连稳定），失败或额度用尽自动切 Google Translate 公开接口；
  // 若句子较长（>60 字符），并行择优：Google 句译更流畅，超时或不可达时无缝回落 MyMemory。
  const isLong = String(text || '').trim().length > 60;
  if (isLong) {
    try {
      return await fetchGoogleTranslate(text, pair);
    } catch (e) {
      return await fetchMyMemoryTranslate(text, pair);
    }
  }
  try {
    return await fetchMyMemoryTranslate(text, pair);
  } catch (e) {
    return await fetchGoogleTranslate(text, pair);
  }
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
  const lookupKey = String(r.lemma || r.word || r.text || '').toLowerCase();
  const isKaoyanReading = KAOYAN_READING_SET.has(lookupKey);
  const polysemy = getKaoyanPolysemy(lookupKey);
  const chips = [
    isKaoyanReading ? '<span class="chip exam-hot">考研真题阅读</span>' : '',
    (r.tags || []).map((t) => `<span class="chip exam">${esc(t)}</span>`).join(''),
    r.lemma ? `<span class="chip">原形 ${esc(r.lemma)}</span>` : '',
    r.source === 'local' ? '<span class="chip src">本地词库</span>' : '<span class="chip src">在线翻译</span>',
  ].join('');
  const polyHtml = polysemy
    ? `<div class="poly-box"><span class="poly-badge">考研真题常考义</span><span class="poly-text">${esc(polysemy)}</span></div>`
    : '';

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
      ${polyHtml}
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
  const tagSelect = $('#bookTagFilter');
  const curTag = tagSelect ? tagSelect.value : '';
  if (tagSelect) {
    const tagCounts = new Map();
    for (const e of state.entries) {
      for (const t of (e.tags || [])) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    }
    const sortedTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]);
    tagSelect.innerHTML = '<option value="">全部标签</option>'
      + sortedTags.map(([t, c]) => `<option value="${esc(t)}" ${t === curTag ? 'selected' : ''}>${esc(t)} (${c})</option>`).join('');
  }
  const sort = $('#bookSort').value;
  let list = state.entries.slice();

  if (q) {
    list = list.filter((e) => [e.text, e.zh, e.note, (e.tags || []).join(' ')].join(' ').toLowerCase().includes(q));
  }
  if (filter === 'star') list = list.filter((e) => e.starred);
  else if (filter !== 'all') list = list.filter((e) => e.status === filter);
  if (curTag) list = list.filter((e) => (e.tags || []).includes(curTag));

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
      <p>复习间隔：${INTERVALS.slice(1).join(' → ')} 天。答「记住了」就往后推一格。</p>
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
    return state.entries.filter((e) => e.type !== 'sentence').map((e) => e.text.trim());
  }
  if (typeof book === 'string' && book.startsWith('custom:')) {
    const id = book.slice(7);
    const cb = (state.customBooks || []).find((b) => b.id === id);
    return cb ? cb.items.map((it) => it.w) : [];
  }
  if (window.WORDBOOKS && window.WORDBOOKS[book] && Array.isArray(window.WORDBOOKS[book].words)) {
    return window.WORDBOOKS[book].words;
  }
  if (!studyPoolCache[book]) {
    const dict = window.DICT || {};
    studyPoolCache[book] = Object.keys(dict).filter((k) => (dict[k][3] || []).includes(book));
  }
  return studyPoolCache[book];
}

const ENRICH_CACHE_KEY = 'shici.enrich.v1';
const studyEnrich = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(ENRICH_CACHE_KEY) || '{}');
    return (raw && typeof raw === 'object') ? raw : {};
  } catch (e) { return {}; }
})();
const studyEnrichPending = new Set();
let enrichSaveTimer = null;

function saveStudyEnrichCache() {
  clearTimeout(enrichSaveTimer);
  enrichSaveTimer = setTimeout(() => {
    try {
      const keys = Object.keys(studyEnrich);
      if (keys.length > 800) {
        keys.slice(0, keys.length - 800).forEach((k) => delete studyEnrich[k]);
      }
      localStorage.setItem(ENRICH_CACHE_KEY, JSON.stringify(studyEnrich));
    } catch (e) { /* ignore quota */ }
  }, 400);
}

function renderStudyExtraHtml(word, extra) {
  if (!extra) return '';
  const extraDefs = extra.defs && extra.defs.length
    ? `<div class="study-extra fade-in"><div class="se-label">英 文 释 义</div><ul>${extra.defs.filter((d) => d.text && d.text.trim()).slice(0, 2).map((d) => `<li>${esc(d.text)}</li>`).join('')}</ul></div>`
    : '';
  const exPick = extra.examples
    ? (extra.examples.find((x) => x.en && x.en.trim().split(/\s+/).length >= 3) || extra.examples[0])
    : null;
  const extraEx = exPick
    ? `<div class="study-extra fade-in"><div class="se-label">例 句</div><p>${highlightWord(exPick.en, word)}</p></div>`
    : '';
  return extraDefs + extraEx;
}

function ensureStudyEnrich(word) {
  const key = String(word || '').toLowerCase();
  if (!key) return;
  if (key in studyEnrich || studyEnrichPending.has(key)) return;
  // 复用查词页已有缓存，0ms 秒出
  const qc = cacheGet(key);
  if (qc && (qc.defs?.length || qc.examples?.length)) {
    studyEnrich[key] = { defs: qc.defs || [], examples: qc.examples || [] };
    saveStudyEnrichCache();
    return;
  }
  studyEnrichPending.add(key);
  fetchDictApi(word).then((d) => {
    studyEnrichPending.delete(key);
    studyEnrich[key] = d ? { defs: (d.defs || []).slice(0, 2), examples: (d.examples || []).slice(0, 2) } : { defs: [], examples: [] };
    saveStudyEnrichCache();
    // 局部无闪动补全，不再整卡重绘！
    const slot = $('#studyExtraSlot');
    if (slot && slot.dataset.word === key && !slot.innerHTML.trim()) {
      const html = renderStudyExtraHtml(word, studyEnrich[key]);
      if (html) slot.innerHTML = html;
    }
  }).catch(() => {
    studyEnrichPending.delete(key);
  });
}

// 后台预加载接下来 6 个词的英文释义与例句，翻面时 0ms 秒出
function prefetchStudyQueue(queue, startIdx = 0, lookahead = 6) {
  if (!Array.isArray(queue) || !queue.length) return;
  const end = Math.min(queue.length, startIdx + lookahead + 1);
  for (let i = startIdx; i < end; i++) {
    const w = queue[i];
    if (w) ensureStudyEnrich(w);
  }
}

function studyDailyReset() {
  const st = state.study;
  const t = todayKey();
  if (st.day !== t) { st.day = t; st.newToday = 0; }
}

function studyDueWords(book) {
  const st = state.study;
  const now = Date.now();
  const poolSet = book ? new Set(studyPool(book).map((w) => w.toLowerCase())) : null;
  return Object.keys(st.words).filter((w) => {
    const r = st.words[w];
    if (!r || r.next > now) return false;
    if (!book) return true;
    return r.book === book || (poolSet && poolSet.has(w.toLowerCase()));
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

function allActiveDays() {
  const days = new Set();
  for (const e of state.entries || []) {
    if (e.createdAt) days.add(todayKey(new Date(e.createdAt)));
    if (e.lastReview) days.add(todayKey(new Date(e.lastReview)));
  }
  for (const [k, l] of Object.entries((state.study && state.study.log) || {})) {
    if (l && ((l.new || 0) + (l.review || 0) + (l.quiz || 0) > 0)) days.add(k);
  }
  if (state.challenge && state.challenge.day) days.add(state.challenge.day);
  return days;
}

function studyStreak() {
  const days = allActiveDays();
  let streak = 0;
  const d = new Date();
  if (!days.has(todayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(todayKey(d))) { streak++; d.setDate(d.getDate() - 1); }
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
    const k = todayKey(d);
    const l = studyLogDay(k);
    const entryN = state.entries.filter((e) => todayKey(new Date(e.createdAt)) === k || (e.lastReview && todayKey(new Date(e.lastReview)) === k)).length;
    out.push({ label: '日一二三四五六'[d.getDay()], n: (l.new || 0) + (l.review || 0) + entryN });
  }
  return out;
}

function studyHeat() {
  const out = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const k = todayKey(d);
    const l = studyLogDay(k);
    const entryN = state.entries.filter((e) => todayKey(new Date(e.createdAt)) === k || (e.lastReview && todayKey(new Date(e.lastReview)) === k)).length;
    const n = (l.new || 0) + (l.review || 0) + entryN;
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
  const allBooks = getAllStudyBooks();
  if (!allBooks.some((b) => b.key === st.book)) st.book = '考研真题阅读';
  const meta = getBookMeta(st.book);
  const wbInfo = (window.WORDBOOKS && window.WORDBOOKS[st.book]) || null;
  const pool = studyPool(st.book);
  const learned = pool.filter((w) => st.words[w] || st.words[w.toLowerCase()]).length;
  const due = studyDueWords(st.book).length;
  const newLeft = Math.min(Math.max(0, pool.length - learned), Math.max(0, st.goal - st.newToday));
  const pct = pool.length ? Math.round((learned / pool.length) * 100) : 0;
  const stats = studyStats();
  const bad = studyBadWords();
  const week = studyWeek();
  const heat = studyHeat();
  const maxWeek = Math.max(1, ...week.map((d) => d.n));
  const accText = stats.acc === null ? '—' : stats.acc + '%';
  const sub = $('#studySub');
  if (sub) sub.textContent = `${meta.label} · 已学 ${learned} / ${pool.length}`;

  const groups = ['考研精选', '大学四六级', '留学与进阶', '我的词本'];
  const bookGroupsHtml = groups.map((g) => {
    const list = allBooks.filter((b) => b.group === g);
    const chips = list.map((b) => {
      const cnt = studyPool(b.key).length;
      const isOn = b.key === st.book;
      return `<button class="book-chip ${isOn ? 'on' : ''}${b.isCustom ? ' custom' : ''}" type="button" data-book="${esc(b.key)}">
        <span>${esc(b.label)}</span>${b.badge ? `<em class="chip-tag">${esc(b.badge)}</em>` : ''}<small>${cnt}</small>
      </button>`;
    }).join('');
    const addBtn = g === '我的词本'
      ? '<button class="book-chip add-book" type="button" id="openImportBookBtn">+ 导入自定义词库</button>'
      : '';
    return `<div class="book-group"><span class="book-group-label">${g}</span><div class="book-chips">${chips}${addBtn}</div></div>`;
  }).join('');

  const bookDesc = wbInfo
    ? wbInfo.desc
    : (meta.isCustom ? `自定义词书 · 共 ${pool.length} 个词（支持自动匹配本地音标与释义）` : (st.book === '__book__' ? '把你平时查词收进生词本的词直接拿来背诵和刷题。' : '完整考纲词书，按遗忘曲线安排每日新词与复习。'));

  root.innerHTML = `<div class="study-wrap">
    <div class="study-hero card">
      <div class="study-hero-main">
        <div class="section-label">今 日 计 划 · ${esc(meta.label)}</div>
        <div class="study-nums">
          <div class="study-num"><b>${due}</b><span>待复习</span></div>
          <div class="study-num"><b>${newLeft}</b><span>今日新词</span></div>
          <div class="study-num"><b>${stats.todayNew + stats.todayReview}</b><span>今日已学</span></div>
        </div>
        <div class="plan-actions">
          <button class="btn primary" id="startStudyBtn" type="button" ${due + newLeft ? '' : 'disabled'}>${due + newLeft ? '开 始 学 习' : '今日任务完成'}</button>
          <button class="btn ghost" id="startReviewOnlyBtn" type="button" ${due ? '' : 'disabled'}>只复习 ${due}</button>
          <button class="btn ghost" id="openWbViewerBtn" type="button" ${pool.length ? '' : 'disabled'}>浏览词表 (${pool.length})</button>
          ${meta.isCustom ? `<button class="btn ghost" id="exportCustomBookBtn" type="button">导出 CSV</button><button class="btn danger" id="deleteCustomBookBtn" type="button">删除词库</button>` : ''}
        </div>
        <p class="hint">${esc(bookDesc)}</p>
      </div>
      <div class="study-ring">
        <div class="ring-big" style="--pct:${pct}"><b>${pct}%</b></div>
        <span>${learned} / ${pool.length}</span>
      </div>
    </div>

    <div class="study-opts card">
      <div class="opts-head">
        <div class="section-label" style="margin:0;border:0;padding:0">词 书 与 计 划</div>
        <button class="btn ghost sm" type="button" id="openImportBookTopBtn">+ 导入自己的词库</button>
      </div>
      <div class="book-groups">${bookGroupsHtml}</div>
      <div class="opts-row opts-divider">
        <div class="opts-label">背诵顺序</div>
        <div class="goal-chips">
          <button class="goal-chip ${st.order === 'seq' ? 'on' : ''}" type="button" data-order="seq">顺序（考频优先）</button>
          <button class="goal-chip ${st.order === 'random' ? 'on' : ''}" type="button" data-order="random">乱序随机</button>
        </div>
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

    <div class="drill-card card">
      <div class="drill-head">
        <div>
          <div class="section-label">快 速 刷 词</div>
          <p class="hint">10 题一组，四选一，支持键盘 1–4 秒选，答完自动跳下一题。</p>
        </div>
        <span class="drill-note">当前词书 · ${esc(meta.label)}</span>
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
        <div class="stat-mini"><b>${stats.streak}</b><span>连续学习(天)</span></div>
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

    ${bad.length ? `<div class="study-bad card">
      <div class="section-label">易 错 词<span class="bad-count">${bad.length} 个</span></div>
      <div class="bad-words">${bad.slice(0, 12).map((w) => `<button class="bad-chip" type="button" data-review-word="${esc(w)}"><b>${esc(w)}</b><span>错 ${st.words[w].bad} 次</span></button>`).join('')}</div>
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
    let fresh = studyPool(st.book).filter((w) => !st.words[w] && !st.words[w.toLowerCase()]);
    if (st.order === 'random') fresh = fresh.slice().sort(() => Math.random() - 0.5);
    queue = [...due, ...fresh.slice(0, newLeft)];
  }
  if (!queue.length) {
    toast(mode === 'review' ? '现在没有到期的词' : '这本词书今天的任务已完成');
    return;
  }
  ui.study = { queue, i: 0, flipped: false, mode: mode || 'mix', stats: { good: 0, fuzzy: 0, bad: 0 } };
  prefetchStudyQueue(queue, 0, 6);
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

function addWordToBook(word, extraTags = []) {
  if (findEntryByText(word)) { toast('这个词已经在生词本里了'); return false; }
  const info = getWordInfo(word, state.study && state.study.book);
  if (!info.senses.length) { toast('本地词库没有这个词，先去查词页看看'); return false; }
  const senses = info.senses.slice(0, 3).map((x) => ({ pos: x.pos || '', m: x.m || '' }));
  const entry = {
    id: uid(),
    type: 'word',
    text: word,
    zh: sensesToZh(senses),
    senses,
    phonetic: info.phonetic || '',
    exams: info.tags || [],
    exam: (info.tags && info.tags[0]) || '',
    forms: info.forms || [],
    defs: [],
    examples: [],
    audio: '',
    note: info.polysemy ? `考研常考义：${info.polysemy}` : '',
    tags: extraTags.slice(0, 8),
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
  return true;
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
  const meta = getBookMeta(st.book);
  const word = s.queue[s.i];
  const info = getWordInfo(word, st.book);
  const senses = info.senses;
  const phonetic = info.phonetic;
  const tags = info.tags;
  const rec = st.words[word] || st.words[word.toLowerCase()];
  const total = s.queue.length;
  const pct = Math.round((s.i / total) * 100);
  const modeLabel = s.mode === 'review' ? '复习' : s.mode === 'bad' ? '易错词' : (rec ? '复习' : '新词');
  const sensesHtml = senses.length
    ? `<ol class="sense-list center">${senses.map((x) => `<li><span class="pos-pill">${esc(posAbbr(x.pos))} ${esc(posLabel(x.pos))}</span><span class="sense-text">${esc(x.m)}</span></li>`).join('')}</ol>`
    : `<div class="flash-zh">（暂无释义）</div>`;
  const polyHtml = info.polysemy
    ? `<div class="poly-box compact"><span class="poly-badge">考研真题常考义</span><span class="poly-text">${esc(info.polysemy)}</span></div>`
    : '';
  const formsHtml = info.forms && info.forms.length
    ? `<div class="forms">${info.forms.slice(0, 4).map((x) => `<span class="form-chip">${esc(x)}</span>`).join('')}</div>`
    : '';
  const wordKey = String(word || '').toLowerCase();
  if (info.hasLocal) prefetchStudyQueue(s.queue, s.i, 6);
  const extra = studyEnrich[wordKey] || studyEnrich[word];
  const extraSlotHtml = `<div id="studyExtraSlot" data-word="${esc(wordKey)}">${renderStudyExtraHtml(word, extra)}</div>`;
  const tagsHtml = tags.length
    ? `<div class="meta">${tags.map((t) => `<span class="chip exam">${esc(t)}</span>`).join('')}</div>`
    : '';
  const stageHtml = rec
    ? `<div class="flash-stage">记忆阶段 ${rec.stage} / ${MAX_STAGE}${rec.next ? ` · 下次 ${nextReviewText(rec.next)}` : ''}</div>`
    : '';
  const alreadySaved = !!findEntryByText(word);

  root.innerHTML = `<div class="review-wrap">
    <div class="review-top">
      <span>${s.i + 1} / ${total}</span>
      <div class="progress"><i style="width:${pct}%"></i></div>
      <button class="link" type="button" id="studyExit">退出</button>
    </div>
    <div class="flashcard ${s.flipped ? 'flipped' : ''}" id="studyCard" tabindex="0" role="button" aria-label="点击翻面">
      <div class="flash-inner">
        <div class="face front">
          <span class="chip">${esc(meta.label)} · ${modeLabel}</span>
          <div class="flash-word">${esc(word)}</div>
          ${phonetic ? `<div class="flash-ph">/${esc(phonetic)}/</div>` : ''}
          <button class="icon-btn sm" type="button" id="studySpeak" aria-label="朗读">${ICONS.speaker}</button>
          <button class="btn ghost reveal-btn" type="button" id="studyReveal">显 示 释 义</button>
          <div class="flash-hint">空格翻面 · R 朗读 · S 收藏</div>
        </div>
        <div class="face back">
          ${sensesHtml}
          ${polyHtml}
          ${formsHtml}
          ${tagsHtml}
          ${extraSlotHtml}
          ${stageHtml}
          <button class="btn ghost study-add" type="button" id="studyAddBtn" ${alreadySaved ? 'disabled' : ''}>${alreadySaved ? '已在生词本' : '收进生词本 (S)'}</button>
          <div class="grade-inline">
            <button class="btn g-bad" type="button" data-grade="bad">1 不认识</button>
            <button class="btn g-fuzzy" type="button" data-grade="fuzzy">2 模糊</button>
            <button class="btn g-good" type="button" data-grade="good">3 认识</button>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

/* 词义测验 */
function startQuiz(mode = 'choice', poolOverride = null) {
  const st = state.study;
  const bookPool = studyPool(st.book);
  const poolSet = new Set(bookPool.map((w) => w.toLowerCase()));
  const learnedInBook = Object.keys(st.words).filter((w) => poolSet.has(w.toLowerCase()) && senseOfWord(w, st.book));
  const base = poolOverride && poolOverride.length
    ? poolOverride
    : (learnedInBook.length >= 6 ? learnedInBook : bookPool);
  const words = [...new Set(base)].filter((w) => senseOfWord(w, st.book)).sort(() => Math.random() - 0.5).slice(0, 10);
  if (words.length < 4) { toast('当前词书至少要有 4 个带释义的词才能刷题'); return; }
  const senseOf = (w) => senseOfWord(w, st.book);
  const allPool = bookPool.filter((w) => senseOf(w));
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
        if (!x || x.toLowerCase() === w.toLowerCase() || others.includes(x)) continue;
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
        if (!x || x.toLowerCase() === w.toLowerCase()) continue;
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

function senseOfWord(w, bookKey) {
  const info = getWordInfo(w, bookKey);
  if (info.senses && info.senses.length) {
    const p = info.senses.find((x) => x.pos === 'adj' || x.pos === 'v') || info.senses[0];
    return p.m;
  }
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
      <div class="section-label">阅 读 模 式 · 真 题 精 读 提 词</div>
      <p class="hint">粘贴考研/四六级真题阅读文章，可自动高亮考研高频词、点词即查，还能一键把文中生词打包成自定义词库去背。</p>
      <div class="reader-samples">
        <span class="preset-label">试读真题风格短文</span>
        ${SAMPLE_PASSAGES.map((p, idx) => `<button class="chip" type="button" data-sample-passage="${idx}">${esc(p.title)}</button>`).join('')}
      </div>
      <textarea id="readerInput" placeholder="粘贴一段英文真题阅读或外刊文章…">${esc(state.reader || '')}</textarea>
      <div class="hub-actions">
        <button class="btn primary" type="button" id="readerStartBtn">开始精读</button>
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
const SAMPLE_PASSAGES = [
  {
    title: '考研风格 · AI与就业',
    text: 'While skeptics warn that rapid automation may displace routine jobs and exacerbate income disparity, pragmatic economists contend that artificial intelligence could also foster productivity and generate unprecedented opportunities. To mitigate the inevitable disruption, policymakers must overhaul vocational curricula, bolster lifelong learning, and uphold transparent accountability rather than stifle innovation with arbitrary regulations.',
  },
  {
    title: '考研风格 · 学术与出版',
    text: 'For decades, prestigious journals have wielded immense authority over academic tenure and research funding. Yet critics remain ambivalent about a rigid system that can marginalize novel hypotheses and breed subtle bias. As open-access platforms proliferate, universities are scrutinizing traditional metrics to ensure that rigorous scholarship outweighs sheer publication volume.',
  },
  {
    title: '六级阅读 · 城市与气候',
    text: 'Rapid urbanization has strained aging infrastructure and made coastal cities increasingly vulnerable to extreme weather. However, resilient communities are adopting sustainable strategies: expanding renewable energy, restoring urban wetlands to cushion floods, and introducing incentives that encourage residents to curb carbon emissions.',
  },
];

function extractReaderWords(mode = 'kaoyan') {
  const text = String(state.reader || '').slice(0, 20000);
  const tokens = text.match(/\b[A-Za-z][A-Za-z'’-]{2,}\b/g) || [];
  const seen = new Set();
  const out = [];
  for (const raw of tokens) {
    const low = raw.toLowerCase();
    let base = low;
    if (!getLocal(base)) {
      for (const cand of guessLemmas(base)) {
        if (getLocal(cand)) { base = cand; break; }
      }
    }
    if (seen.has(base)) continue;
    const hit = mode === 'cet6'
      ? CET6_CORE_SET.has(base)
      : (KAOYAN_READING_SET.has(base) || !!getKaoyanPolysemy(base));
    if (hit && getLocal(base)) {
      seen.add(base);
      out.push(base);
    }
  }
  return out;
}

function renderReaderText() {
  const host = $('#readerArea');
  if (!host) return;
  const hlMode = ui.readerHighlight || 'kaoyan';
  const extracted = extractReaderWords(hlMode === 'cet6' ? 'cet6' : 'kaoyan');
  const unsavedExtracted = extracted.filter((w) => !findEntryByText(w));
  host.innerHTML = `<div class="card reader-card">
    <div class="reader-head">
      <div class="section-label" style="margin:0;border:0;padding:0">精 读 中</div>
      <div class="reader-modes">
        <button class="chip ${hlMode === 'kaoyan' ? 'on' : ''}" type="button" data-rhl="kaoyan">高亮考研阅读词</button>
        <button class="chip ${hlMode === 'cet6' ? 'on' : ''}" type="button" data-rhl="cet6">高亮六级高频词</button>
        <button class="chip ${hlMode === 'saved' ? 'on' : ''}" type="button" data-rhl="saved">高亮生词本</button>
      </div>
    </div>
    ${extracted.length ? `<div class="reader-extract-bar">
      <span>识别到 <b>${extracted.length}</b> 个${hlMode === 'cet6' ? '六级高频词' : '考研高频/常考词'}${unsavedExtracted.length ? `（${unsavedExtracted.length} 个未在生词本）` : '（已全部收录）'}</span>
      <div class="hub-actions" style="margin:0">
        <button class="btn ghost sm" type="button" id="readerToCustomBook">存为自定义词库</button>
        <button class="btn ghost sm" type="button" id="readerBatchSave" ${unsavedExtracted.length ? '' : 'disabled'}>一键加入生词本</button>
      </div>
    </div>` : ''}
    <div class="reader-text" id="readerText"></div>
    <div id="readerPop"></div>
  </div>`;
  const el = $('#readerText');
  const text = String(state.reader || '').slice(0, 20000);
  const parts = text.split(/(\b[A-Za-z][A-Za-z'’-]*\b)/);
  el.innerHTML = parts.map((seg) => {
    if (!/^[A-Za-z][A-Za-z'’-]*$/.test(seg)) return esc(seg);
    const low = seg.toLowerCase();
    let base = low;
    if (!getLocal(base)) {
      for (const cand of guessLemmas(base)) { if (getLocal(cand)) { base = cand; break; } }
    }
    const saved = findEntryByText(seg) || findEntryByText(base);
    let hl = false;
    if (hlMode === 'saved') hl = !!saved;
    else if (hlMode === 'cet6') hl = CET6_CORE_SET.has(base);
    else hl = KAOYAN_READING_SET.has(base);
    return `<span class="rword${hl ? ' saved' : ''}" data-rword="${esc(seg)}">${esc(seg)}</span>`;
  }).join('');
}

function showReaderPop(word) {
  const pop = $('#readerPop');
  if (!pop) return;
  let local = getLocal(word);
  let baseWord = word;
  if (!local) {
    for (const cand of guessLemmas(word)) {
      const l = getLocal(cand);
      if (l) { local = l; baseWord = cand; break; }
    }
  }
  const saved = findEntryByText(word) || findEntryByText(baseWord);
  const senses = local ? local.senses : (saved ? saved.senses : []);
  const poly = getKaoyanPolysemy(baseWord);
  const zh = senses.length ? senses.map((x) => `${posLabel(x.pos)} ${x.m}`).join('；') : '本地词库没有这个词';
  pop.innerHTML = `<div class="reader-pop">
    <div class="rp-head">
      <b>${esc(baseWord)}</b>
      ${baseWord.toLowerCase() !== word.toLowerCase() ? `<span class="chip">原文 ${esc(word)}</span>` : ''}
      ${local && local.phonetic ? `<span class="phonetic">/${esc(local.phonetic)}/</span>` : ''}
    </div>
    <div class="rp-zh">${esc(zh)}</div>
    ${poly ? `<div class="poly-box compact" style="margin:6px 0 10px"><span class="poly-badge">考研常考义</span><span class="poly-text">${esc(poly)}</span></div>` : ''}
    <div class="hub-actions">
      <button class="btn ghost" type="button" id="readerPopSpeak" data-rpword="${esc(baseWord)}">朗读</button>
      ${saved ? '<span class="saved-note">已在生词本</span>' : `<button class="btn primary" type="button" id="readerPopSave" data-rpword="${esc(baseWord)}" ${local ? '' : 'disabled'}>收进生词本</button>`}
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
  return studyStreak();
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
  const curBookLabel = getBookMeta(state.study.book).label;
  $('#statsRoot').innerHTML += `
    <div class="card" style="margin-top:16px">
      <div class="card-head"><h3>背单词</h3><span class="muted">当前词书：${esc(curBookLabel)}</span></div>
      <div class="status-row">
        <span>累计学习 <b>${stt.learned}</b></span>
        <span>连续学习 <b>${stt.streak}</b> 天</span>
        <span>今日新词 <b>${stt.todayNew}</b></span>
        <span>今日复习 <b>${stt.todayReview}</b></span>
        <span>测验正确率 <b>${stAcc}</b></span>
      </div>
    </div>`;
}

/* ---------------- 导出 / 导入 / 分享 ---------------- */
function exportJSON() {
  const data = {
    version: 1,
    app: '拾词',
    exportedAt: new Date().toISOString(),
    entries: state.entries,
    history: state.history,
    settings: state.settings,
    study: state.study,
    customBooks: state.customBooks || [],
  };
  download(`拾词-备份-${todayKey()}.json`, JSON.stringify(data, null, 2), 'application/json');
  toast('备份文件已下载（含生词本与自定义词库）');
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

// TXT：每行一个词，支持 英文,中文 / 英文 中文，中文 / 中文 英文 / 只有英文
function parseTxtLines(text) {
  const rows = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/^\ufeff/, '').trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    let word = '';
    let zh = '';
    // 1) 优先处理制表符分隔
    const tabParts = line.split(/\t+/).map((x) => x.trim()).filter(Boolean);
    if (tabParts.length >= 2) {
      word = tabParts[0];
      zh = tabParts.slice(1).join(' ');
    } else {
      // 2) 检查是否形如 "mitigate 缓解，减轻"（英文开头 + 空白 + 中文），避免被释义里的中文逗号切错
      const enSpaceZh = line.match(/^([A-Za-z][A-Za-z'’\-]*(?:\s+[A-Za-z][A-Za-z'’\-]*){0,3})\s+([一-鿿].*)$/);
      const zhSpaceEn = line.match(/^([一-鿿][^A-Za-z]*?)\s+([A-Za-z][A-Za-z'’\-]*(?:\s+[A-Za-z][A-Za-z'’\-]*){0,3})$/);
      // 3) 检查是否用逗号/分号/竖线分隔（只在首个分隔符处切开，保留释义内的逗号）
      const delimMatch = line.match(/^([^,，;；|]+?)\s*[,，;；|]\s*(.+)$/);
      if (enSpaceZh) {
        word = enSpaceZh[1].trim();
        zh = enSpaceZh[2].trim();
      } else if (delimMatch && !(/[A-Za-z]/.test(delimMatch[1]) && /[一-鿿]/.test(delimMatch[1]))) {
        word = delimMatch[1].trim();
        zh = delimMatch[2].trim();
      } else if (zhSpaceEn) {
        word = zhSpaceEn[2].trim();
        zh = zhSpaceEn[1].trim();
      } else {
        word = line;
      }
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
        if (Array.isArray(data.customBooks)) {
          const existingCbIds = new Set((state.customBooks || []).map((b) => b.id));
          for (const cb of normalizeCustomBooks(data.customBooks)) {
            if (!existingCbIds.has(cb.id)) {
              state.customBooks.push(cb);
              existingCbIds.add(cb.id);
            }
          }
        }
        saveState();
        renderBook();
        if (ui.tab === 'study') renderStudy();
        toast(`导入了 ${added} 个词${Array.isArray(data.customBooks) && data.customBooks.length ? '（含自定义词库）' : ''}`);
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

/* ---------------- 自定义词库导入 & 词书词表浏览 ---------------- */
function parseCustomWordbookText(raw, filename = '') {
  const text = String(raw || '').replace(/^\ufeff/, '').trim();
  if (!text) return { items: [], matchedLocal: 0, customMeaningOnly: 0, noMeaning: 0 };

  let pairs = [];
  if (/\.json$/i.test(filename) || text.startsWith('[') || text.startsWith('{')) {
    try {
      const data = JSON.parse(text);
      const arr = Array.isArray(data) ? data : (data.items || data.words || data.entries || []);
      if (Array.isArray(arr)) {
        for (const it of arr) {
          if (typeof it === 'string') pairs.push([it, '', '']);
          else if (it && (it.w || it.word || it.text)) {
            pairs.push([it.w || it.word || it.text, it.zh || it.meaning || it.definition || '', it.ph || it.phonetic || '']);
          }
        }
      }
    } catch (e) { /* fallback to line parser */ }
  }

  if (!pairs.length) {
    const isCsv = /\.(csv|tsv)$/i.test(filename) || (text.includes('\t') && text.split(/\r?\n/).length > 1);
    if (isCsv) {
      const rows = rowsToVocab(parseDelimited(text));
      pairs = rows.map((r) => [r[0], r[1] || '', r[2] || '']);
    } else {
      for (const rawLine of text.split(/\r?\n/)) {
        let line = rawLine.replace(/^\ufeff/, '').trim();
        if (!line || line.startsWith('#') || line.startsWith('//')) continue;
        // 清洗常见列表编号：1. / 12) / (3) / • / -
        line = line.replace(/^(?:\(?\d{1,5}\)?[\.\)、\s]+|[•·\-*]\s+)/, '').trim();
        if (!line) continue;
        // 提取可能夹在中间的音标 /.../ 或 [...]
        let ph = '';
        const phMatch = line.match(/\s+[\/\[]([^\/\[\]]{1,40})[\/\]]\s*/);
        if (phMatch && /[ˈˌəɪʊæɑɔɛʌɜːa-z]/i.test(phMatch[1])) {
          ph = phMatch[1].trim();
          line = line.replace(phMatch[0], ' ').trim();
        }
        const parsed = parseTxtLines(line);
        if (parsed.length) pairs.push([parsed[0][0], parsed[0][1] || '', ph]);
      }
    }
  }

  const seen = new Set();
  const items = [];
  let matchedLocal = 0;
  let customMeaningOnly = 0;
  let noMeaning = 0;
  for (let [w, zh, ph] of pairs) {
    w = String(w || '').trim().replace(/\s+/g, ' ');
    zh = String(zh || '').trim();
    ph = String(ph || '').trim();
    if (!w) continue;
    if (/[一-鿿]/.test(w) && /^[A-Za-z]/.test(zh)) { const tmp = w; w = zh; zh = tmp; }
    // 跳过表头行
    if (/^(word|单词|英文|vocabulary|term)$/i.test(w)) continue;
    const key = w.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    let local = getLocal(w);
    if (!local) {
      for (const cand of guessLemmas(w)) {
        const l = getLocal(cand);
        if (l) { local = l; break; }
      }
    }
    if (local) matchedLocal++;
    else if (zh) customMeaningOnly++;
    else noMeaning++;
    items.push({ w: w.slice(0, 80), zh: zh.slice(0, 240), ph: ph.slice(0, 60) });
  }
  return { items, matchedLocal, customMeaningOnly, noMeaning };
}

function updateImportBookPreview() {
  const ta = $('#cbText');
  const box = $('#cbPreview');
  const btn = $('#cbSubmit');
  if (!ta || !box || !btn) return;
  const res = parseCustomWordbookText(ta.value, ta.dataset.filename || '');
  if (!res.items.length) {
    box.hidden = true;
    box.innerHTML = '';
    btn.disabled = true;
    return;
  }
  btn.disabled = false;
  box.hidden = false;
  const sample = res.items.slice(0, 8).map((it) => `<span class="chip">${esc(it.w)}</span>`).join('');
  box.innerHTML = `<div class="cb-prev-stat">
      识别到 <b>${res.items.length}</b> 个词：
      <span>${res.matchedLocal} 个自动匹配本地音标与释义</span>
      ${res.customMeaningOnly ? ` · <span>${res.customMeaningOnly} 个使用你提供的中文释义</span>` : ''}
      ${res.noMeaning ? ` · <span class="warn-txt">${res.noMeaning} 个暂无本地释义（建议补中文）</span>` : ''}
    </div>
    <div class="chips" style="margin-top:8px">${sample}${res.items.length > 8 ? `<span class="hint" style="margin:0">等共 ${res.items.length} 词</span>` : ''}</div>`;
}

function openImportBookModal(prefillName = '', prefillWords = '') {
  const modal = $('#importBookModal');
  if (!modal) return;
  const nameInput = $('#cbName');
  const ta = $('#cbText');
  if (nameInput) nameInput.value = prefillName || '';
  if (ta) {
    ta.value = prefillWords || '';
    ta.dataset.filename = '';
  }
  updateImportBookPreview();
  modal.hidden = false;
  setTimeout(() => (prefillWords ? nameInput : ta)?.focus(), 40);
}

function closeImportBookModal() {
  const modal = $('#importBookModal');
  if (modal) modal.hidden = true;
}

function createCustomWordbook() {
  const nameInput = $('#cbName');
  const ta = $('#cbText');
  const parsed = parseCustomWordbookText(ta ? ta.value : '', (ta && ta.dataset.filename) || '');
  if (!parsed.items.length) { toast('请先上传文件或粘贴单词列表'); return; }
  const name = ((nameInput && nameInput.value) || '').trim() || `自定义词库 ${shortDate(Date.now())}`;
  const book = {
    id: 'cb_' + uid(),
    name: name.slice(0, 28),
    createdAt: Date.now(),
    items: parsed.items,
  };
  state.customBooks = state.customBooks || [];
  state.customBooks.unshift(book);
  state.study.book = 'custom:' + book.id;
  saveState();
  closeImportBookModal();
  switchTab('study');
  toast(`已导入词书「${book.name}」（共 ${book.items.length} 词）`);
}

function exportCustomBookCSV(bookKey) {
  const meta = getBookMeta(bookKey);
  if (!meta || !meta.isCustom || !meta.customBook) return;
  const head = ['单词', '释义', '音标'];
  const rows = meta.customBook.items.map((it) => {
    const info = getWordInfo(it.w, bookKey);
    return [it.w, it.zh || sensesToZh(info.senses), it.ph || info.phonetic];
  });
  const csv = '\ufeff' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  download(`拾词-词库-${meta.label}.csv`, csv, 'text/csv;charset=utf-8');
  toast('自定义词库 CSV 已导出');
}

function openWordbookViewer(bookKey) {
  const modal = $('#wordbookViewerModal');
  if (!modal) return;
  ui.wbViewer = { book: bookKey || state.study.book, q: '', page: 0 };
  const inp = $('#wbViewerSearch');
  if (inp) inp.value = '';
  renderWordbookViewer();
  modal.hidden = false;
  setTimeout(() => inp && inp.focus(), 40);
}

function closeWordbookViewer() {
  const modal = $('#wordbookViewerModal');
  if (modal) modal.hidden = true;
}

function renderWordbookViewer() {
  const v = ui.wbViewer;
  if (!v || !v.book) return;
  const meta = getBookMeta(v.book);
  const all = studyPool(v.book);
  const q = (v.q || '').trim().toLowerCase();
  const filtered = q
    ? all.filter((w) => {
        if (w.toLowerCase().includes(q)) return true;
        const info = getWordInfo(w, v.book);
        return sensesToZh(info.senses).toLowerCase().includes(q) || (info.polysemy || '').toLowerCase().includes(q);
      })
    : all;
  const PAGE_SIZE = 40;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  v.page = Math.max(0, Math.min(v.page, totalPages - 1));
  const slice = filtered.slice(v.page * PAGE_SIZE, (v.page + 1) * PAGE_SIZE);

  const title = $('#wbViewerTitle');
  const metaEl = $('#wbViewerMeta');
  if (title) title.textContent = `词 表 · ${meta.label}`;
  if (metaEl) metaEl.textContent = q ? `匹配 ${filtered.length} / ${all.length} 词` : `共 ${all.length} 词`;

  const list = $('#wbViewerList');
  if (list) {
    if (!slice.length) {
      list.innerHTML = '<div class="empty" style="padding:36px 16px"><strong>没有匹配的单词</strong>换个关键词试试</div>';
    } else {
      list.innerHTML = slice.map((w) => {
        const info = getWordInfo(w, v.book);
        const saved = !!findEntryByText(w);
        const learned = !!(state.study.words[w] || state.study.words[w.toLowerCase()]);
        const zh = info.senses.length ? info.senses.slice(0, 2).map((s) => `${posAbbr(s.pos)} ${s.m}`).join('；') : '（暂无释义）';
        return `<div class="wb-item">
          <div class="wb-item-main">
            <div class="wb-item-head">
              <button class="wb-word-btn" type="button" data-wb-lookup="${esc(w)}">${esc(w)}</button>
              ${info.phonetic ? `<span class="dph">/${esc(info.phonetic)}/</span>` : ''}
              ${learned ? '<span class="chip">已学</span>' : ''}
            </div>
            <div class="wb-item-zh">${esc(zh)}</div>
            ${info.polysemy ? `<div class="wb-item-poly">常考义：${esc(info.polysemy)}</div>` : ''}
          </div>
          <div class="wb-item-acts">
            <button class="icon-btn sm" type="button" data-wb-speak="${esc(w)}" aria-label="朗读">${ICONS.speaker}</button>
            <button class="btn ghost sm" type="button" data-wb-save="${esc(w)}" ${saved ? 'disabled' : ''}>${saved ? '已收' : '+ 生词本'}</button>
          </div>
        </div>`;
      }).join('');
    }
  }

  const pager = $('#wbViewerPager');
  if (pager) {
    pager.innerHTML = totalPages > 1
      ? `<button class="btn ghost sm" type="button" id="wbPrev" ${v.page <= 0 ? 'disabled' : ''}>上一页</button>
         <span>${v.page + 1} / ${totalPages}</span>
         <button class="btn ghost sm" type="button" id="wbNext" ${v.page >= totalPages - 1 ? 'disabled' : ''}>下一页</button>`
      : '';
  }
}

/* ---------------- 跨设备扫码同步 & PWA 安装 ---------------- */
function getSyncBaseUrl() {
  if (location.protocol === 'file:') return 'https://zjsbig.github.io/shici/';
  return location.origin + location.pathname;
}

function setSyncTab(tab) {
  ui.sync.tab = tab === 'recv' ? 'recv' : 'send';
  $$('[data-sync-tab]').forEach((b) => b.classList.toggle('on', b.getAttribute('data-sync-tab') === ui.sync.tab));
  const sp = $('#syncSendPane');
  const rp = $('#syncRecvPane');
  if (sp) sp.hidden = ui.sync.tab !== 'send';
  if (rp) rp.hidden = ui.sync.tab !== 'recv';
  if (ui.sync.tab === 'send') refreshSyncQR();
}

function openSyncModal(tab = 'send') {
  const modal = $('#syncModal');
  if (!modal) return;
  modal.hidden = false;
  setSyncTab(tab);
}

function closeSyncModal() {
  const modal = $('#syncModal');
  if (modal) modal.hidden = true;
  if (location.hash.startsWith('#sync=')) {
    history.replaceState(null, '', '#' + (ui.tab || 'lookup'));
  }
}

async function refreshSyncQR() {
  if (!window.ShiciSync) return;
  const opts = {
    entries: $('#syncOptEntries') ? $('#syncOptEntries').checked : true,
    study: $('#syncOptStudy') ? $('#syncOptStudy').checked : true,
    customBooks: $('#syncOptCustom') ? $('#syncOptCustom').checked : true,
    recentDays: $('#syncOptRecent') && $('#syncOptRecent').checked ? 30 : 0,
  };
  const canvas = $('#syncQrCanvas');
  const frame = $('#syncQrFrame');
  const fb = $('#syncQrFallback');
  const meta = $('#syncQrMeta');
  const localTip = $('#syncLocalTip');
  const saveBtn = $('#syncSaveQrBtn');
  if (localTip) localTip.hidden = !(location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.protocol === 'file:');

  const hasAny = (opts.entries && state.entries.length > 0)
    || (opts.study && Object.keys(state.study.words || {}).length > 0)
    || (opts.customBooks && (state.customBooks || []).length > 0);

  try {
    const res = await window.ShiciSync.encodeStateToken(state, opts);
    const url = getSyncBaseUrl() + '#sync=' + res.token;
    ui.sync.token = res.token;
    ui.sync.url = url;

    if (!hasAny) {
      if (frame) frame.hidden = true;
      if (fb) {
        fb.hidden = false;
        fb.textContent = '本机还没有生词、背词进度或自定义词库。先收藏几个词或背一轮单词，再回来扫码同步吧。';
      }
      if (meta) meta.textContent = '暂无可同步内容';
      if (saveBtn) saveBtn.disabled = true;
      ui.sync.qrOk = false;
      return;
    }

    // 超过 2100 字符时二维码过密不易扫，引导改用同步链接或勾选缩小范围
    const qr = url.length <= 2100 && canvas ? window.ShiciSync.renderQRToCanvas(canvas, url, { size: 248 }) : null;
    if (qr) {
      if (frame) frame.hidden = false;
      if (fb) fb.hidden = true;
      if (meta) meta.textContent = `压缩后 ${res.compressedBytes} 字节 · 二维码 V${qr.version}-${qr.level} · 手机相机/微信扫码即合并`;
      if (saveBtn) saveBtn.disabled = false;
      ui.sync.qrOk = true;
    } else {
      if (frame) frame.hidden = true;
      if (fb) {
        fb.hidden = false;
        fb.innerHTML = `当前勾选的数据压缩后约 <b>${res.compressedBytes}</b> 字节，超过单个二维码最佳识别容量。<br>建议勾选「<b>仅最近 30 天</b>」或取消部分勾选项，或者直接点下方「<b>复制同步链接</b>」发到微信文件传输助手，在手机点开即合并。`;
      }
      if (meta) meta.textContent = `链接总长 ${url.length} 字符 · 推荐使用同步链接或 JSON 备份`;
      if (saveBtn) saveBtn.disabled = true;
      ui.sync.qrOk = false;
    }
  } catch (e) {
    console.error(e);
    if (meta) meta.textContent = '生成同步码失败：' + (e.message || '未知错误');
  }
}

async function copyTextSafe(text, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
    toast(okMsg);
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    toast(okMsg);
  }
}

async function parseIncomingSyncInput(raw) {
  const box = $('#syncInPreview');
  if (!box || !window.ShiciSync) return;
  try {
    const payload = await window.ShiciSync.decodeStateToken(raw);
    const info = window.ShiciSync.inspectIncoming(payload, state);
    ui.sync.incoming = payload;
    box.hidden = false;
    box.innerHTML = `<div class="sync-preview-title">已解析来自${info.fromName ? `「${esc(info.fromName)}」的` : '其他设备的'}同步数据</div>
      <div class="sync-preview-list">
        · 生词本：共 <b>${info.totalEntries}</b> 词（其中 <b>${info.newEntries}</b> 个为本机新词）<br>
        · 背单词进度：<b>${info.studyWords}</b> 条学习记录<br>
        · 自定义词库：<b>${info.customBooks}</b> 本
      </div>
      <p class="hint" style="margin:6px 0 0">采用智能合并：保留两边更靠后的记忆进度、合并笔记与标签，不会覆盖丢失本机已有单词。</p>
      <div class="sync-preview-acts">
        <button class="btn primary" type="button" id="syncConfirmMergeBtn">确认合并到本机</button>
        <button class="btn ghost" type="button" id="syncCancelMergeBtn">取消</button>
      </div>`;
  } catch (e) {
    ui.sync.incoming = null;
    box.hidden = false;
    box.innerHTML = `<div class="sync-preview-title">无法识别</div><div class="sync-preview-list">${esc(e.message || '请确认粘贴的是完整的拾词同步链接或口令')}</div>`;
  }
}

function applyIncomingMerge() {
  if (!ui.sync.incoming || !window.ShiciSync) return;
  const res = window.ShiciSync.mergeIncoming(ui.sync.incoming, state, {
    getLocal, sensesToZh, normalizeEntry, uid,
  });
  ui.sync.incoming = null;
  saveState();
  if (ui.tab === 'book') renderBook();
  if (ui.tab === 'study') renderStudy();
  if (ui.tab === 'hub') renderHub();
  if (ui.tab === 'review') renderReview();
  if (ui.tab === 'stats') renderStats();
  renderSideRail();
  const box = $('#syncInPreview');
  if (box) { box.hidden = true; box.innerHTML = ''; }
  const ta = $('#syncInText');
  if (ta) ta.value = '';
  closeSyncModal();
  const parts = [];
  if (res.addedEntries) parts.push(`新增生词 ${res.addedEntries}`);
  if (res.updatedEntries) parts.push(`更新生词 ${res.updatedEntries}`);
  if (res.mergedStudy) parts.push(`合并背词进度 ${res.mergedStudy}`);
  if (res.mergedBooks) parts.push(`合并自定义词库 ${res.mergedBooks}`);
  toast(parts.length ? `同步完成：${parts.join('，')}` : '两边数据已经是一致的');
}

function checkHashSync() {
  const m = (location.hash || '').match(/^#sync=([A-Za-z0-9\-_]+)/);
  if (!m) return false;
  openSyncModal('recv');
  const ta = $('#syncInText');
  if (ta) ta.value = location.href;
  parseIncomingSyncInput(m[1]);
  return true;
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

// 查词页右侧的小卡片：今日复习 / 连续学习（打通生词本与词书数据）
function renderSideRail() {
  const dueEl = $('#sideDue');
  if (!dueEl) return;
  const bookDue = dueEntries().length;
  const studyDue = studyDueWords(state.study.book).length;
  const totalDue = bookDue + studyDue;
  dueEl.textContent = totalDue;
  const dueSub = $('#sideDueSub');
  if (dueSub) {
    dueSub.textContent = totalDue
      ? `生词本 ${bookDue} · 词书 ${studyDue}`
      : '今日到期词已清空';
  }
  const streakEl = $('#sideStreak');
  if (streakEl) streakEl.textContent = calcStreak();
  const dots = $('#sideDots');
  if (!dots) return;
  renderSideQuote();
  const activeDays = allActiveDays();
  dots.innerHTML = '';
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const k = todayKey(d);
    const s = document.createElement('span');
    s.className = 'dot' + (activeDays.has(k) ? ' on' : '');
    s.title = k;
    dots.appendChild(s);
  }
}

function switchTab(name) {
  if (ui.tab === 'hub' && name !== 'hub') {
    ui.challengeQuiz = null;
    ui.vocabQuiz = null;
  }
  hideSearchSuggest();
  ui.tab = name;
  $$('.tab').forEach((b) => {
    const on = b.dataset.tab === name;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', String(on));
  });
  $$('.panel').forEach((p) => p.classList.toggle('active', p.id === `panel-${name}`));
  if (name === 'ocr' && typeof window.renderOcrPanel === 'function') window.renderOcrPanel();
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
    hideSearchSuggest();
    const q = $('#q').value.trim();
    if (!q) { $('#q').focus(); return; }
    doLookup(q);
  });

  $('#searchOcrBtn')?.addEventListener('click', () => {
    switchTab('ocr');
  });

  // 搜索实时联想 + 键盘导航
  const qInput = $('#q');
  const sugBox = $('#searchSuggest');
  if (qInput) {
    qInput.addEventListener('input', debounce(() => {
      renderSearchSuggest(qInput.value);
    }, 90));
    qInput.addEventListener('focus', () => {
      if (qInput.value.trim()) renderSearchSuggest(qInput.value);
    });
    qInput.addEventListener('keydown', (e) => {
      if (sugBox && !sugBox.hidden && ui.suggestItems.length) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const n = ui.suggestItems.length;
          ui.suggestIdx = e.key === 'ArrowDown'
            ? (ui.suggestIdx + 1) % n
            : (ui.suggestIdx - 1 + n) % n;
          sugBox.querySelectorAll('.sug-item').forEach((el, idx) => el.classList.toggle('on', idx === ui.suggestIdx));
          return;
        }
        if (e.key === 'Enter' && ui.suggestIdx >= 0 && ui.suggestItems[ui.suggestIdx]) {
          e.preventDefault();
          const chosen = ui.suggestItems[ui.suggestIdx].word;
          hideSearchSuggest();
          doLookup(chosen);
          return;
        }
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        hideSearchSuggest();
        const q = qInput.value.trim();
        if (q) doLookup(q);
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        if (sugBox && !sugBox.hidden) hideSearchSuggest();
        else resetLookup();
      }
    });
  }
  if (sugBox) {
    sugBox.addEventListener('mousedown', (e) => {
      const item = e.target.closest('[data-sug-word]');
      if (!item) return;
      e.preventDefault();
      const w = item.getAttribute('data-sug-word');
      hideSearchSuggest();
      doLookup(w);
    });
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) hideSearchSuggest();
  });

  $$('.tab').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.tab === 'lookup' && ui.tab === 'lookup') { resetLookup(); return; }
    if (b.dataset.tab === 'hub' && ui.tab === 'hub' && (ui.challengeQuiz || ui.vocabQuiz)) {
      ui.challengeQuiz = null; ui.vocabQuiz = null; renderHub(); return;
    }
    if (b.dataset.tab === 'study' && ui.tab === 'study' && (ui.study || ui.quiz)) {
      ui.study = null; ui.quiz = null; renderStudy(); return;
    }
    switchTab(b.dataset.tab);
  }));
  const brandEl = document.querySelector('.brand');
  if (brandEl) {
    brandEl.style.cursor = 'pointer';
    brandEl.title = '回到首页';
    brandEl.addEventListener('click', () => { switchTab('lookup'); resetLookup(); });
  }

  const sideBtn = $('#sideReviewBtn');
  if (sideBtn) sideBtn.addEventListener('click', () => {
    if (dueEntries().length > 0) switchTab('review');
    else if (studyDueWords(state.study.book).length > 0) { switchTab('study'); startStudy('review'); }
    else switchTab('review');
  });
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
    if (e.target.closest('#openImportBookBtn') || e.target.closest('#openImportBookTopBtn')) {
      openImportBookModal();
      return;
    }
    if (e.target.closest('#openWbViewerBtn')) {
      openWordbookViewer(state.study.book);
      return;
    }
    if (e.target.closest('#exportCustomBookBtn')) {
      exportCustomBookCSV(state.study.book);
      return;
    }
    if (e.target.closest('#deleteCustomBookBtn')) {
      const meta = getBookMeta(state.study.book);
      if (meta && meta.isCustom && confirm(`确定删除自定义词库「${meta.label}」吗？`)) {
        const id = state.study.book.slice(7);
        state.customBooks = (state.customBooks || []).filter((b) => b.id !== id);
        state.study.book = '考研真题阅读';
        saveState();
        renderStudy();
        toast('已删除自定义词库');
      }
      return;
    }
    const orderBtn = e.target.closest('[data-order]');
    if (orderBtn) {
      state.study.order = orderBtn.getAttribute('data-order') === 'random' ? 'random' : 'seq';
      saveState();
      renderStudy();
      return;
    }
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
      if (w) { addWordToBook(w); renderStudy(); }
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
    if (e.target.closest('#quoteNext')) {
      ui.quoteOffset += 1;
      renderHub();
      renderSideQuote();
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

    const sampleBtn = e.target.closest('[data-sample-passage]');
    if (sampleBtn) {
      const idx = Number(sampleBtn.getAttribute('data-sample-passage'));
      const p = SAMPLE_PASSAGES[idx];
      if (p) {
        state.reader = p.text;
        ui.readerHighlight = idx === 2 ? 'cet6' : 'kaoyan';
        saveState();
        renderHub();
      }
      return;
    }
    const rhlBtn = e.target.closest('[data-rhl]');
    if (rhlBtn) {
      ui.readerHighlight = rhlBtn.getAttribute('data-rhl') || 'kaoyan';
      renderReaderText();
      return;
    }
    if (e.target.closest('#readerToCustomBook')) {
      const mode = ui.readerHighlight === 'cet6' ? 'cet6' : 'kaoyan';
      const words = extractReaderWords(mode);
      if (!words.length) { toast('文章里暂未匹配到可提取的词'); return; }
      openImportBookModal(`精读提取词库 ${shortDate(Date.now())}`, words.join('\n'));
      return;
    }
    if (e.target.closest('#readerBatchSave')) {
      const mode = ui.readerHighlight === 'cet6' ? 'cet6' : 'kaoyan';
      const words = extractReaderWords(mode).filter((w) => !findEntryByText(w));
      if (!words.length) { toast('文中高频词已全部在生词本里了'); return; }
      let n = 0;
      for (const w of words) {
        const info = getWordInfo(w);
        if (!info.senses.length) continue;
        const senses = info.senses.slice(0, 3).map((x) => ({ pos: x.pos || '', m: x.m || '' }));
        state.entries.unshift({
          id: uid(), type: 'word', text: w, zh: sensesToZh(senses), senses,
          phonetic: info.phonetic || '', exams: info.tags || [], exam: (info.tags && info.tags[0]) || '',
          forms: info.forms || [], defs: [], examples: [], audio: '',
          note: info.polysemy ? `考研常考义：${info.polysemy}` : '',
          tags: [mode === 'cet6' ? '六级阅读' : '考研阅读'],
          starred: false, status: 'new', stage: 0, reviews: 0,
          nextReview: Date.now(), createdAt: Date.now(), lastReview: 0,
        });
        n++;
      }
      saveState();
      renderReaderText();
      toast(`已批量收录 ${n} 个高频生词到生词本`);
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
    const rpSpeak = e.target.closest('#readerPopSpeak');
    if (rpSpeak) {
      const w = rpSpeak.getAttribute('data-rpword') || (document.querySelector('#readerPop .rp-head b')?.textContent);
      if (w) speak(w, youdaoAudio(w, 2));
      return;
    }
    const rpSave = e.target.closest('#readerPopSave');
    if (rpSave) {
      const w = rpSave.getAttribute('data-rpword') || (document.querySelector('#readerPop .rp-head b')?.textContent);
      if (w && addWordToBook(w, ['阅读'])) showReaderPop(w);
      return;
    }
  });

  // 自定义词库导入弹窗事件
  const cbModal = $('#importBookModal');
  if (cbModal) {
    $('#cbClose')?.addEventListener('click', closeImportBookModal);
    $('#cbCancel')?.addEventListener('click', closeImportBookModal);
    cbModal.addEventListener('click', (e) => { if (e.target === cbModal) closeImportBookModal(); });
    $('#cbText')?.addEventListener('input', debounce(updateImportBookPreview, 120));
    $('#cbFileBtn')?.addEventListener('click', () => $('#cbFileInput')?.click());
    $('#cbFileInput')?.addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        const ta = $('#cbText');
        const ni = $('#cbName');
        if (ta) {
          ta.value = String(reader.result || '').replace(/^\ufeff/, '');
          ta.dataset.filename = f.name;
        }
        if (ni && !ni.value.trim()) {
          ni.value = f.name.replace(/\.[^.]+$/, '').slice(0, 24);
        }
        updateImportBookPreview();
      };
      reader.readAsText(f);
      e.target.value = '';
    });
    $('#cbTemplateBtn')?.addEventListener('click', () => {
      const txt = '# 拾词自定义词库模板（每行一个词，支持纯英文或英文+中文，# 开头为注释）\nskeptical\nmitigate 缓解，减轻\nresilient, 有韧性的，能迅速恢复的\narbitrary\t武断的，任意的\n';
      download('拾词-自定义词库模板.txt', txt, 'text/plain;charset=utf-8');
      toast('模板已下载');
    });
    $('#cbSubmit')?.addEventListener('click', createCustomWordbook);
  }

  // 词书词表浏览弹窗事件
  const wbModal = $('#wordbookViewerModal');
  if (wbModal) {
    $('#wbViewerClose')?.addEventListener('click', closeWordbookViewer);
    wbModal.addEventListener('click', (e) => { if (e.target === wbModal) closeWordbookViewer(); });
    $('#wbViewerSearch')?.addEventListener('input', debounce((e) => {
      ui.wbViewer.q = e.target.value;
      ui.wbViewer.page = 0;
      renderWordbookViewer();
    }, 140));
    wbModal.addEventListener('click', (e) => {
      if (e.target.closest('#wbPrev')) { ui.wbViewer.page -= 1; renderWordbookViewer(); return; }
      if (e.target.closest('#wbNext')) { ui.wbViewer.page += 1; renderWordbookViewer(); return; }
      const sp = e.target.closest('[data-wb-speak]');
      if (sp) { const w = sp.getAttribute('data-wb-speak'); speak(w, youdaoAudio(w, 2)); return; }
      const sv = e.target.closest('[data-wb-save]');
      if (sv) {
        const w = sv.getAttribute('data-wb-save');
        if (addWordToBook(w)) renderWordbookViewer();
        return;
      }
      const lk = e.target.closest('[data-wb-lookup]');
      if (lk) {
        const w = lk.getAttribute('data-wb-lookup');
        closeWordbookViewer();
        doLookup(w);
        return;
      }
    });
  }

  $('#themeBtn').addEventListener('click', cycleTheme);
  $('#shareBtnTop').addEventListener('click', copyShareLink);
  $('#shareBtnFoot').addEventListener('click', copyShareLink);
  $('#syncBtnTop')?.addEventListener('click', () => openSyncModal('send'));
  $('#syncBtnFoot')?.addEventListener('click', () => openSyncModal('send'));

  // 跨设备扫码同步弹窗事件
  const syncModal = $('#syncModal');
  if (syncModal) {
    $('#syncClose')?.addEventListener('click', closeSyncModal);
    syncModal.addEventListener('click', (e) => {
      if (e.target === syncModal) { closeSyncModal(); return; }
      const tabBtn = e.target.closest('[data-sync-tab]');
      if (tabBtn) { setSyncTab(tabBtn.getAttribute('data-sync-tab')); return; }
      if (e.target.closest('#syncConfirmMergeBtn')) { applyIncomingMerge(); return; }
      if (e.target.closest('#syncCancelMergeBtn')) {
        ui.sync.incoming = null;
        const box = $('#syncInPreview');
        if (box) { box.hidden = true; box.innerHTML = ''; }
        return;
      }
    });
    ['#syncOptEntries', '#syncOptStudy', '#syncOptCustom', '#syncOptRecent'].forEach((sel) => {
      $(sel)?.addEventListener('change', refreshSyncQR);
    });
    $('#syncCopyLinkBtn')?.addEventListener('click', () => {
      if (!ui.sync.url) { toast('请先确认有可同步的数据'); return; }
      copyTextSafe(ui.sync.url, '同步链接已复制，发到手机打开即可合并');
    });
    $('#syncCopyCodeBtn')?.addEventListener('click', () => {
      if (!ui.sync.token) { toast('请先确认有可同步的数据'); return; }
      copyTextSafe('SHICI-SYNC:' + ui.sync.token, '同步口令已复制');
    });
    $('#syncSaveQrBtn')?.addEventListener('click', () => {
      const c = $('#syncQrCanvas');
      if (!c || !ui.sync.qrOk) { toast('当前数据无法生成二维码'); return; }
      const a = document.createElement('a');
      a.download = `拾词-同步二维码-${todayKey()}.png`;
      a.href = c.toDataURL('image/png');
      a.click();
      toast('同步二维码已保存，可存进相册或微信收藏备用');
    });
    $('#syncPasteBtn')?.addEventListener('click', async () => {
      try {
        const text = await navigator.clipboard.readText();
        const ta = $('#syncInText');
        if (ta && text) { ta.value = text; parseIncomingSyncInput(text); }
        else toast('剪贴板是空的');
      } catch (e) {
        toast('浏览器未授权读取剪贴板，请直接长按/⌘V 粘贴到输入框');
      }
    });
    $('#syncParseBtn')?.addEventListener('click', () => {
      const ta = $('#syncInText');
      parseIncomingSyncInput(ta ? ta.value : '');
    });
  }

  // PWA 安装提示捕获
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    ui.pwaPrompt = e;
    const btn = $('#pwaInstallBtn');
    if (btn) btn.hidden = false;
  });
  $('#pwaInstallBtn')?.addEventListener('click', async () => {
    if (!ui.pwaPrompt) return;
    ui.pwaPrompt.prompt();
    try { await ui.pwaPrompt.userChoice; } catch (e) { /* ignore */ }
    ui.pwaPrompt = null;
    const btn = $('#pwaInstallBtn');
    if (btn) btn.hidden = true;
  });
  window.addEventListener('hashchange', () => { checkHashSync(); });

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
  // 不在首屏自动弹出档案弹窗，保持免登录、打开即查的零打扰体验

  $('#bookSearch').addEventListener('input', debounce(renderBook, 160));
  $('#bookFilter').addEventListener('change', renderBook);
  $('#bookTagFilter')?.addEventListener('change', renderBook);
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

  // 生词本直接刷词（支持含自定义释义的单词）
  const bookQuizPool = () => state.entries.filter((e) => e.type !== 'sentence' && senseOfWord(e.text)).map((e) => e.text);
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

    if (e.key === 'Escape') {
      if ($('#syncModal') && !$('#syncModal').hidden) { closeSyncModal(); return; }
      if ($('#importBookModal') && !$('#importBookModal').hidden) { closeImportBookModal(); return; }
      if ($('#wordbookViewerModal') && !$('#wordbookViewerModal').hidden) { closeWordbookViewer(); return; }
      if ($('#profileModal') && !$('#profileModal').hidden) { closeProfile(); return; }
    }

    if (e.key === '/' && !typing) {
      e.preventDefault();
      switchTab('lookup');
      $('#q').focus();
      return;
    }
    if (ui.tab === 'study' && ui.study && !typing) {
      if (e.key === ' ') {
        e.preventDefault();
        ui.study.flipped = !ui.study.flipped;
        renderStudy();
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        const w = ui.study.queue[ui.study.i];
        if (w) speak(w, youdaoAudio(w, 2));
        return;
      }
      if (e.key === 's' || e.key === 'S') {
        const w = ui.study.queue[ui.study.i];
        if (w) { addWordToBook(w); renderStudy(); }
        return;
      }
      if ((e.key === '1' || e.key === '2' || e.key === '3') && ui.study.flipped) {
        const map = { '1': 'bad', '2': 'fuzzy', '3': 'good' };
        const btn = document.querySelector(`#studyRoot [data-grade="${map[e.key]}"]`);
        if (btn) btn.click();
        return;
      }
    }
    if (ui.tab === 'study' && ui.quiz && (ui.quiz.mode === 'choice' || ui.quiz.mode === 'zh2en') && !typing) {
      if (['1', '2', '3', '4'].includes(e.key)) {
        const opt = document.querySelector(`#studyRoot [data-quiz-opt="${Number(e.key) - 1}"]`);
        if (opt) opt.click();
        return;
      }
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
  const setPlaceholder = () => {
    if (!qi) return;
    qi.placeholder = window.innerWidth <= 560
      ? '输入英文或中文查词…'
      : '输入英文或中文，回车查询；' + KBD_SAVE + ' 直接收藏';
  };
  setPlaceholder();
  window.addEventListener('resize', debounce(setPlaceholder, 150));
  renderRecent();
  renderHotWords();
  checkAchievements(true);
  updateBadges();
  refreshSavedSenses();
  if (!ui.result) renderWelcome();

  const hash = (location.hash || '').replace('#', '');
  if (hash.startsWith('sync=')) {
    checkHashSync();
  } else if (['lookup', 'ocr', 'book', 'study', 'hub', 'review', 'stats'].includes(hash)) {
    switchTab(hash);
  }

  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

document.addEventListener('DOMContentLoaded', init);
