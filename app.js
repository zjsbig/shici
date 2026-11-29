/* 拾词 · 我的英语单词本
 * 纯前端应用：本地词库 dict.js + 在线词典/翻译 API，数据存 localStorage。
 */
'use strict';

/* ---------------- 基础工具 ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const DAY = 86400000;
const STORE_KEY = 'shici.v1';
const INTERVALS = [0, 1, 3, 7, 15, 30]; // 阶段 0..5，下次间隔（天）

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
  noun: '名词', verb: '动词', adjective: '形容词', adverb: '副词', pronoun: '代词', preposition: '介词',
  conjunction: '连词', interjection: '感叹词', numeral: '数词', article: '冠词', determiner: '限定词',
  'proper noun': '专有名词', exclamation: '感叹词', abbreviation: '缩写', auxiliary: '助动词',
};

/* ---------------- 状态 ---------------- */
const state = loadState();
const ui = { tab: 'lookup', result: null, session: null, openRow: null, lastQuery: '' };

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.version === 1 && Array.isArray(s.entries)) {
        s.history = Array.isArray(s.history) ? s.history : [];
        s.settings = s.settings || { theme: 'auto' };
        return s;
      }
    }
  } catch (e) { console.warn('读取本地数据失败', e); }
  return { version: 1, entries: [], history: [], settings: { theme: 'auto' } };
}

const saveState = () => {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch (e) { toast('保存失败：浏览器存储空间不足'); }
  updateBadges();
};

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
  if (meta) meta.setAttribute('content', dark ? '#0d0d0d' : '#f6f5f2');
}
function cycleTheme() {
  const cur = state.settings.theme || 'auto';
  state.settings.theme = cur === 'auto' ? 'light' : cur === 'light' ? 'dark' : 'auto';
  applyTheme(); saveState();
  toast(`主题：${state.settings.theme === 'auto' ? '跟随系统' : state.settings.theme === 'light' ? '浅色' : '深色'}`);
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
  return { word: v[0], phonetic: v[1], meaning: v[2], exam: v[3] };
}

function classify(q) {
  const t = q.trim();
  const words = t.split(/\s+/);
  const cleaned = t.replace(/^[^A-Za-z]+|[^A-Za-z'’\- ]+$/g, '').trim();
  if (cleaned && getLocal(cleaned)) return 'word'; // 本地词库里有，就是词/短语
  if (words.length <= 2 && /^[A-Za-z][A-Za-z'’\- ]*$/.test(t)) return 'word';
  return 'sentence';
}

async function fetchTranslate(text) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en%7Czh-CN`;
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
      for (const d of (m.definitions || []).slice(0, 2)) {
        if (out.defs.length < 4 && d.definition) out.defs.push({ pos: m.partOfSpeech || '', text: d.definition });
        if (d.example && out.examples.length < 3) out.examples.push({ en: d.example });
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

function pushHistory(q) {
  state.history = state.history.filter((h) => h.q.toLowerCase() !== q.toLowerCase());
  state.history.unshift({ q, at: Date.now() });
  state.history = state.history.slice(0, 30);
  saveState();
  renderRecent();
}

async function doLookup(q) {
  q = q.trim();
  if (!q) return;
  ui.lastQuery = q;
  $('#q').value = q;
  switchTab('lookup');
  renderResult({ loading: true });
  const type = classify(q);

  try {
    let r;
    if (type === 'word') {
      const word = q.replace(/[^A-Za-z'’\- ]+$/g, '').trim();
      const local = getLocal(word);
      const [dict, trans] = await Promise.all([
        fetchDictApi(word).catch(() => null),
        fetchTranslate(word).catch((e) => e),
      ]);
      const onlineZh = trans instanceof Error ? '' : trans.text;
      const localCovers = local && onlineZh && (local.meaning.includes(onlineZh) || onlineZh.includes(local.meaning.replace(/^[a-z]+\.\s*/i, '')));
      const altZh = local && onlineZh && onlineZh !== local.meaning && !localCovers ? onlineZh : '';
      const zh = local ? local.meaning : onlineZh;
      if (!zh && !(dict && dict.defs.length)) {
        throw trans instanceof Error ? trans : new Error('没查到释义，检查一下拼写？');
      }
      r = {
        type: 'word',
        text: q,
        word,
        phonetic: (local && local.phonetic) || (dict && dict.phonetic) || '',
        zh: zh || '',
        altZh,
        exam: (local && local.exam) || '',
        defs: (dict && dict.defs) || [],
        examples: (dict && dict.examples) || [],
        audio: (dict && dict.audio) || '',
        source: local ? 'local' : 'online',
        note: !zh && dict && dict.defs.length ? '中文翻译暂时没加载出来，可以先看英文释义。' : '',
      };
    } else {
      if (q.length > 480) throw new Error('句子太长了，先分成两三句再查吧');
      const trans = await fetchTranslate(q);
      r = { type: 'sentence', text: q, zh: trans.text, altZh: (trans.alt || [])[0] || '', defs: [], examples: [], audio: '' };
    }
    ui.result = r;
    renderResult(r);
    pushHistory(q);
  } catch (e) {
    renderResult({ error: (e && e.message) || '查询失败，稍后再试', query: q });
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
      <p class="hint">“${esc(r.query || '')}” 没查成功。检查网络，或者换个拼写再试。</p></div>`;
    return;
  }

  const saved = findEntryByText(r.text);
  const exam = examLabel(r.exam);
  const chips = [
    exam ? `<span class="chip exam">${esc(exam)}</span>` : '',
    r.type === 'sentence' ? '<span class="chip st-sentence">句子</span>' : '',
    r.source === 'local' ? '<span class="chip">本地词库</span>' : '<span class="chip">在线翻译</span>',
  ].join('');

  const defsHtml = r.defs.length
    ? `<div class="section"><div class="section-label">英文释义</div><ul class="defs">${r.defs.map((d) => `<li>${d.pos ? `<span class="pos">${esc(POS_ZH[d.pos] || d.pos)}</span>` : ''}<span>${esc(d.text)}</span></li>`).join('')}</ul></div>`
    : '';

  const exHtml = r.examples.length
    ? `<div class="section"><div class="section-label">例句</div><div class="examples">${r.examples.map((x) => `<div class="example"><div class="en">${esc(x.en)}</div>${x.zh ? `<div class="ex-zh">${esc(x.zh)}</div>` : ''}</div>`).join('')}</div></div>`
    : '';

  const saveHtml = saved
    ? `<div class="saved-note">✅ 已经在生词本里了 <button class="link" type="button" data-goto="book">去看看</button></div>`
    : `<div class="save-row">
        <input id="noteInput" type="text" placeholder="写点笔记（可选）：联想、易混词、自己的例句…">
        <input id="tagsInput" type="text" placeholder="标签，逗号分隔（可选）">
        <button class="btn primary" id="saveBtn" type="button">收进生词本</button>
      </div>`;

  el.innerHTML = `<article class="card result-card">
    <div class="word-head">
      <div>
        <div class="wordline">
          <h2 class="headword ${r.type === 'sentence' ? 'sentence' : ''}">${esc(r.text)}</h2>
          ${r.phonetic ? `<span class="phonetic">/${esc(r.phonetic)}/</span>` : ''}
          <button class="icon-btn sm" type="button" data-speak title="朗读" aria-label="朗读">${ICONS.speaker}</button>
        </div>
        <div class="meta">${chips}</div>
      </div>
    </div>
    ${r.zh ? `<div class="section"><div class="section-label">中文释义</div><div class="zh ${r.type === 'sentence' ? 'sentence' : ''}">${esc(r.zh)}</div>
      ${r.altZh ? `<div class="alt">另一个译法：${esc(r.altZh)}</div>` : ''}</div>` : ''}
    ${r.note ? `<p class="hint">${esc(r.note)}</p>` : ''}
    ${defsHtml}
    ${exHtml}
    <div class="save-box">${saveHtml}</div>
  </article>`;

  const speakBtn = el.querySelector('[data-speak]');
  if (speakBtn) speakBtn.addEventListener('click', () => speak(r.text, r.audio));
  const goto = el.querySelector('[data-goto]');
  if (goto) goto.addEventListener('click', () => switchTab('book'));
  const saveBtn = $('#saveBtn');
  if (saveBtn) saveBtn.addEventListener('click', () => saveCurrent(r));
}

function saveCurrent(r) {
  if (findEntryByText(r.text)) { toast('这个词已经在生词本里了'); return; }
  const note = ($('#noteInput')?.value || '').trim();
  const tags = ($('#tagsInput')?.value || '').split(/[,，;；\s]+/).map((s) => s.trim()).filter(Boolean).slice(0, 8);
  const entry = {
    id: uid(),
    type: r.type,
    text: r.text,
    zh: r.zh || '',
    phonetic: r.phonetic || '',
    exam: r.exam || '',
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
  const items = state.history.slice(0, 10);
  if (!items.length) { wrap.hidden = true; return; }
  wrap.hidden = false;
  box.innerHTML = items.map((h) => `<button class="chip" type="button" data-q="${esc(h.q)}">${esc(h.q)}</button>`).join('');
  box.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => doLookup(b.dataset.q)));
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
    return `<div class="row ${ui.openRow === e.id ? 'open' : ''}" data-id="${e.id}">
      <div class="row-main" data-act="toggle">
        <button class="star-btn ${e.starred ? 'on' : ''}" type="button" data-act="star" aria-label="收藏" title="收藏">${e.starred ? '★' : '☆'}</button>
        <div class="row-body">
          <div><span class="row-word">${esc(e.text)}</span>${e.phonetic ? `<span class="row-ph">/${esc(e.phonetic)}/</span>` : ''}</div>
          <div class="row-zh">${esc(e.zh || '')}</div>
          <div class="row-meta">
            ${e.exam ? `<span class="chip exam">${esc(examLabel(e.exam))}</span>` : ''}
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
        <div class="detail-line">${esc(e.zh || '（暂无释义）')}</div>
        ${e.examples && e.examples.length ? `<div class="detail-line" style="color:var(--muted)">例：${esc(e.examples[0].en)}</div>` : ''}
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
  } else if (rating === 'fuzzy') {
    e.stage = Math.max(1, Math.min(5, e.stage || 1));
    e.nextReview = now + Math.max(0.5, INTERVALS[e.stage] / 2) * DAY;
    if (e.status === 'new') e.status = 'learning';
  } else {
    e.stage = Math.min(5, (e.stage || 0) + 1);
    e.nextReview = now + INTERVALS[e.stage] * DAY;
    e.status = e.stage >= 5 ? 'known' : 'learning';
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
            <div class="flash-zh">${esc(e.zh || '（暂无释义）')}</div>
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
}

/* ---------------- 导出 / 导入 / 分享 ---------------- */
function exportJSON() {
  const data = { version: 1, app: '拾词', exportedAt: new Date().toISOString(), entries: state.entries, history: state.history, settings: state.settings };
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
    phonetic: String(raw.phonetic || ''),
    exam: String(raw.exam || ''),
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

function importJSONFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      const incoming = Array.isArray(data) ? data : data.entries;
      if (!Array.isArray(incoming)) throw new Error('没有找到 entries');
      const existingIds = new Set(state.entries.map((e) => e.id));
      const existingTexts = new Set(state.entries.map((e) => e.text.toLowerCase()));
      let added = 0;
      for (const raw of incoming) {
        if (!raw || !raw.text) continue;
        const text = String(raw.text).toLowerCase();
        if (existingIds.has(raw.id) || (existingTexts.has(text) && !raw.id)) continue;
        state.entries.push(normalizeEntry(raw));
        added++;
      }
      saveState();
      renderBook();
      toast(`导入了 ${added} 个词`);
    } catch (e) {
      toast('导入失败：文件格式不对');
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
    toast('链接已复制，发给朋友吧');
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
  if (name === 'review') { ui.session = null; renderReview(); }
  if (name === 'stats') renderStats();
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
  });

  $$('.tab').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  $('#themeBtn').addEventListener('click', cycleTheme);
  $('#shareBtnTop').addEventListener('click', copyShareLink);
  $('#shareBtnFoot').addEventListener('click', copyShareLink);

  $('#bookSearch').addEventListener('input', debounce(renderBook, 160));
  $('#bookFilter').addEventListener('change', renderBook);
  $('#bookSort').addEventListener('change', renderBook);

  $('#exportCsvBtn').addEventListener('click', exportCSV);
  $('#exportJsonBtn').addEventListener('click', exportJSON);
  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (f) importJSONFile(f);
    e.target.value = '';
  });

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
  renderRecent();
  updateBadges();

  const hash = (location.hash || '').replace('#', '');
  if (['lookup', 'book', 'review', 'stats'].includes(hash)) switchTab(hash);

  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

document.addEventListener('DOMContentLoaded', init);
