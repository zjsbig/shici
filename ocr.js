/* 拾词 · 拍图识词与逐字逐句翻译模块
 * 纯前端实现：Tesseract.js (WASM) 浏览器端 OCR + 本地 1.78 万词库难度分档 + 逐词行间注译 + 逐句双引擎翻译
 */
'use strict';

(function () {
  const TESSERACT_CDNS = [
    'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
    'https://unpkg.com/tesseract.js@5/dist/tesseract.min.js',
  ];
  const PDFJS_CDNS = [
    {
      lib: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',
      worker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js',
    },
    {
      lib: 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js',
      worker: 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js',
    },
  ];
  const MAMMOTH_CDNS = [
    'https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js',
    'https://unpkg.com/mammoth@1.8.0/mammoth.browser.min.js',
  ];

  // 常见极简功能虚词（用于「隐藏极简虚词」开关与逐词注译简化）
  const FUNCTION_WORDS = new Set([
    'a', 'an', 'the', 'and', 'or', 'but', 'nor', 'so', 'yet', 'for',
    'in', 'on', 'at', 'to', 'of', 'by', 'with', 'from', 'as', 'into', 'onto', 'upon',
    'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being',
    'do', 'does', 'did', 'have', 'has', 'had',
    'i', 'me', 'my', 'mine', 'you', 'your', 'yours', 'he', 'him', 'his',
    'she', 'her', 'hers', 'it', 'its', 'we', 'us', 'our', 'ours', 'they', 'them', 'their', 'theirs',
    'this', 'that', 'these', 'those', 'there', 'here',
    'not', 'no', 'if', 'than', 'then', 'when', 'where', 'who', 'whom', 'whose', 'which', 'what',
    'can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must',
    'up', 'out', 'off', 'over', 'about', 'also', 'just', 'very', 'too', 'only',
  ]);

  // 高频虚词极简中文直译（用于逐词行间注释，避免词典里冗长的第一释义）
  const SHORT_GLOSS_OVERRIDE = {
    a: '一个', an: '一个', the: '这/那', and: '和', or: '或', but: '但是',
    in: '在…里', on: '在…上', at: '在', to: '向/去', of: '…的', by: '被/通过',
    with: '与/用', from: '从', as: '作为/当', for: '为了', into: '进入',
    is: '是', am: '是', are: '是', was: '曾是', were: '曾是', be: '是', been: '曾是',
    have: '有', has: '有', had: '曾有', do: '做', does: '做', did: '曾做',
    i: '我', me: '我', my: '我的', you: '你', your: '你的', he: '他', him: '他', his: '他的',
    she: '她', her: '她的', it: '它', its: '它的', we: '我们', us: '我们', our: '我们的',
    they: '他们', them: '他们', their: '他们的',
    this: '这', that: '那', these: '这些', those: '那些', there: '那里', here: '这里',
    not: '不', no: '没有', if: '如果', than: '比', then: '然后',
    when: '当…时', where: '哪里', who: '谁', which: '哪一个', what: '什么',
    can: '能', could: '能够', will: '将', would: '将会', should: '应该', may: '可能', must: '必须',
    more: '更', most: '最', very: '非常', also: '也', just: '仅仅', only: '只有',
    through: '通过', between: '在…之间', without: '没有', while: '当/然而', although: '尽管',
    because: '因为', however: '然而', therefore: '因此', often: '经常', always: '总是',
    many: '许多', much: '很多', some: '一些', any: '任何', all: '全部', each: '每个', every: '每个',
    new: '新的', good: '好的', great: '伟大的', time: '时间', people: '人们', world: '世界',
  };

  const EXAM_RANK = ['初中', '高中', '四级', '六级', '考研', '雅思', '托福', 'SAT', 'GRE'];
  const TIER_META = {
    easy: { label: '简单词', sub: '初中 / 高中基础', weight: 1 },
    mid: { label: '进阶词', sub: '四级 / 六级核心', weight: 2 },
    hard: { label: '难词', sub: '考研 / 雅思 / 托福 / GRE / 超纲', weight: 3 },
  };

  const ocrState = {
    inited: false,
    inputMode: 'image',      // 'image' | 'file' | 'text'
    imageUrl: '',
    displayUrl: '',
    imgW: 0,
    imgH: 0,
    imageFile: null,
    imageName: '',
    rotation: 0,
    enhance: true,
    // 纸面直接点词 / 拖框选词状态
    boxes: [],
    boxFilter: 'nonstop',    // 'nonstop' | 'midhard' | 'hard' | 'quiet'
    multiSelectMode: false,
    selectedBases: new Set(),
    activeBoxId: null,
    showRawEditor: false,
    // 文件识别状态
    docName: '',
    docExt: '',
    docSize: 0,
    docPages: 0,
    docPageRange: '1-3',
    docPdf: null,
    docNote: '',
    recognizing: false,
    progress: 0,
    progressText: '',
    error: '',
    rawText: '',
    // 分析结果
    words: [],               // [{ raw, base, count, firstIdx, tier, exam, tags, phonetic, senses, shortGloss, polysemy, isStop, inDict, onlineZh }]
    sentences: [],           // [{ id, en, zh, loading, error, tokens: [...] }]
    // 视图控制
    resultTab: 'sentences',  // 'sentences' | 'words'
    tierFilter: 'all',       // 'all' | 'easy' | 'mid' | 'hard'
    hideStop: true,
    wordSort: 'order',       // 'order' | 'hard' | 'easy' | 'alpha'
    wordSearch: '',
    showGloss: true,         // 逐词行间注释（逐字翻译）
    colorByTier: true,       // 句中按难度着色
    activeWordPop: null,     // { sentId, raw, base }
    translatingAll: false,
    translateDone: 0,
    translateTotal: 0,
    runId: 0,
  };

  let tesseractLoadPromise = null;
  let tesseractWorker = null;
  let pdfjsLoadPromise = null;
  let mammothLoadPromise = null;
  const sentTransCache = new Map();

  /* ---------------- 动态加载 Tesseract.js / PDF.js / Mammoth.js ---------------- */
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { s.remove(); reject(new Error('脚本加载失败：' + src)); };
      document.head.appendChild(s);
    });
  }

  async function ensurePdfJs() {
    if (window.pdfjsLib) return window.pdfjsLib;
    if (!pdfjsLoadPromise) {
      pdfjsLoadPromise = (async () => {
        let lastErr = null;
        for (const cdn of PDFJS_CDNS) {
          try {
            await loadScript(cdn.lib);
            if (window.pdfjsLib) {
              window.pdfjsLib.GlobalWorkerOptions.workerSrc = cdn.worker;
              return window.pdfjsLib;
            }
          } catch (e) {
            lastErr = e;
          }
        }
        pdfjsLoadPromise = null;
        throw lastErr || new Error('无法加载 PDF 解析引擎，请检查网络或尝试转换成 TXT/粘贴英文');
      })();
    }
    return pdfjsLoadPromise;
  }

  async function ensureMammoth() {
    if (window.mammoth) return window.mammoth;
    if (!mammothLoadPromise) {
      mammothLoadPromise = (async () => {
        let lastErr = null;
        for (const url of MAMMOTH_CDNS) {
          try {
            await loadScript(url);
            if (window.mammoth) return window.mammoth;
          } catch (e) {
            lastErr = e;
          }
        }
        mammothLoadPromise = null;
        throw lastErr || new Error('无法加载 Word (.docx) 解析引擎，请检查网络或复制全文到「直接粘贴」');
      })();
    }
    return mammothLoadPromise;
  }

  async function ensureTesseract() {
    if (window.Tesseract) return window.Tesseract;
    if (!tesseractLoadPromise) {
      tesseractLoadPromise = (async () => {
        let lastErr = null;
        for (const url of TESSERACT_CDNS) {
          try {
            await loadScript(url);
            if (window.Tesseract) return window.Tesseract;
          } catch (e) {
            lastErr = e;
          }
        }
        tesseractLoadPromise = null;
        throw lastErr || new Error('无法加载文字识别引擎，请检查网络或使用「粘贴英文」模式');
      })();
    }
    return tesseractLoadPromise;
  }

  function mapTesseractStatus(status) {
    const map = {
      'loading tesseract core': '正在加载 OCR 核心引擎…',
      'initializing tesseract': '正在初始化识别引擎…',
      'initialized tesseract': '引擎已就绪',
      'loading language traineddata': '正在加载英文识别模型（首次约 10MB，之后浏览器自动缓存）…',
      'loaded language traineddata': '英文模型加载完成',
      'initializing api': '正在准备识别…',
      'recognizing text': '正在逐行识别图片中的英文文字…',
    };
    return map[status] || '正在识别图片文字…';
  }

  async function getOcrWorker(onProgress) {
    const T = await ensureTesseract();
    if (tesseractWorker) return tesseractWorker;
    const worker = await T.createWorker('eng', 1, {
      logger: (m) => {
        if (!m) return;
        const pct = typeof m.progress === 'number' ? Math.round(m.progress * 100) : null;
        onProgress(mapTesseractStatus(m.status), pct);
      },
    });
    tesseractWorker = worker;
    return worker;
  }

  /* ---------------- 图片预处理（旋转 + 放大 + 灰度对比度增强） ---------------- */
  function preprocessImage(imgUrl, { rotation = 0, enhance = true } = {}) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const rad = ((rotation % 360) * Math.PI) / 180;
        const swap = Math.abs(rotation % 180) === 90;
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        const rotW = swap ? srcH : srcW;
        const rotH = swap ? srcW : srcH;

        // 小图适度放大（提升 OCR 准确率），大图限制最大边防卡顿
        let scale = 1;
        if (rotW < 1100) scale = Math.min(2.2, 1400 / Math.max(1, rotW));
        else if (Math.max(rotW, rotH) > 2400) scale = 2400 / Math.max(rotW, rotH);

        const cw = Math.round(rotW * scale);
        const ch = Math.round(rotH * scale);
        const c = document.createElement('canvas');
        c.width = cw;
        c.height = ch;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cw, ch);
        ctx.save();
        ctx.translate(cw / 2, ch / 2);
        ctx.rotate(rad);
        ctx.drawImage(img, (-srcW * scale) / 2, (-srcH * scale) / 2, srcW * scale, srcH * scale);
        ctx.restore();

        const displayUrl = c.toDataURL('image/png');

        if (enhance) {
          try {
            const imgData = ctx.getImageData(0, 0, cw, ch);
            const d = imgData.data;
            const contrast = 1.28;
            const intercept = 128 * (1 - contrast);
            for (let i = 0; i < d.length; i += 4) {
              const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
              let v = gray * contrast + intercept;
              if (v < 0) v = 0;
              else if (v > 255) v = 255;
              d[i] = d[i + 1] = d[i + 2] = v;
            }
            ctx.putImageData(imgData, 0, 0);
          } catch (e) {
            // ignore tainted canvas
          }
        }
        resolve({ displayUrl, ocrUrl: c.toDataURL('image/png'), width: cw, height: ch });
      };
      img.onerror = () => reject(new Error('图片读取失败，请换一张清晰的图片'));
      img.src = imgUrl;
    });
  }

  /* ---------------- 生成内置示例英文图片 ---------------- */
  function createDemoImageDataUrl() {
    const c = document.createElement('canvas');
    c.width = 1280;
    c.height = 640;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fdfaf2';
    ctx.fillRect(0, 0, c.width, c.height);

    // 细边书页感
    ctx.strokeStyle = '#d8d0c0';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, c.width - 56, c.height - 56);

    ctx.fillStyle = '#1b1814';
    ctx.font = 'bold 34px Georgia, "Times New Roman", serif';
    ctx.fillText('Resilience in a Changing World', 72, 108);

    ctx.font = '28px Georgia, "Times New Roman", serif';
    const lines = [
      'In modern society, digital technology has become ubiquitous in our',
      'daily lives. Although convenient tools help people learn efficiently,',
      'constant notifications often create subtle distractions and burnout.',
      '',
      'To mitigate these challenges, scholars advocate a pragmatic and',
      'meticulous approach to reading. By cultivating resilience through',
      'deep focus, students can interpret nuanced ideas and discover',
      'unexpected serendipity in every complex sentence.',
    ];
    let y = 176;
    for (const line of lines) {
      if (line) ctx.fillText(line, 72, y);
      y += 48;
    }
    return c.toDataURL('image/png');
  }

  /* ---------------- 词义清洗、词形还原与难度分档 ---------------- */
  function extractShortGloss(base, local) {
    const low = String(base || '').toLowerCase();
    if (SHORT_GLOSS_OVERRIDE[low]) return SHORT_GLOSS_OVERRIDE[low];
    if (!local || !local.senses || !local.senses.length) return '';
    let raw = String(local.senses[0].m || '');
    // 去掉括号注释与词性残留
    raw = raw
      .replace(/[（(][^）)]*[）)]/g, '')
      .replace(/\b(?:vt|vi|v|n|adj|adv|prep|conj|pron|abbr|det)\b\.?/gi, '')
      .trim();
    const parts = raw.split(/[、，,;；/]+/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return '';
    let gloss = parts[0];
    if (gloss.length > 7) gloss = gloss.slice(0, 7);
    return gloss;
  }

  function lowestExamIndex(local) {
    if (!local || !local.tags || !local.tags.length) return 99;
    for (let i = 0; i < EXAM_RANK.length; i++) {
      if (local.tags.includes(EXAM_RANK[i])) return i;
    }
    return 99;
  }

  function resolveWord(rawWord) {
    const cleaned = String(rawWord || '').replace(/^['’\-]+|['’\-]+$/g, '');
    if (!cleaned || !/[A-Za-z]/.test(cleaned)) return null;
    const stripped = cleaned.replace(/['’]s$/i, '');
    const low = stripped.toLowerCase();
    if (!low || low.length > 40) return null;

    let local = getLocal(low);
    let base = low;
    const isOnlyAbbr = local && local.senses.length > 0 && local.senses.every((s) => s.pos === 'abbr');
    // 若未命中、或仅命中冷门缩写（如 ideas -> 工业设计优秀奖），或词形变化原形明显更基础（如 tools -> tool）
    if (!local || isOnlyAbbr || (low.endsWith('s') && lowestExamIndex(local) >= 4)) {
      for (const cand of guessLemmas(low)) {
        const hit = getLocal(cand);
        if (!hit) continue;
        if (!local || isOnlyAbbr || lowestExamIndex(hit) + 2 <= lowestExamIndex(local)) {
          local = hit;
          base = cand;
          break;
        }
      }
    }

    const isStop = FUNCTION_WORDS.has(low) || FUNCTION_WORDS.has(base);
    const tags = local ? (local.tags || []) : [];
    let lowestExam = '';
    for (const r of EXAM_RANK) {
      if (tags.includes(r)) {
        lowestExam = r;
        break;
      }
    }

    let tier = 'easy';
    let examLabel = lowestExam || '基础';
    if (local) {
      if (lowestExam === '初中' || lowestExam === '高中') {
        tier = 'easy';
      } else if (lowestExam === '四级' || lowestExam === '六级') {
        tier = 'mid';
      } else if (lowestExam) {
        tier = 'hard';
      } else {
        tier = isStop ? 'easy' : 'mid';
        examLabel = tags[0] || '扩展';
      }
    } else {
      // 未在本地 1.78 万词库中
      if (isStop || low.length <= 2) {
        tier = 'easy';
        examLabel = '常见';
      } else if (low.length >= 4) {
        tier = 'hard';
        examLabel = '超纲词';
      } else {
        tier = 'mid';
        examLabel = '生词';
      }
    }

    const polysemy = getKaoyanPolysemy(base);
    return {
      raw: cleaned,
      base: (local && local.word) ? local.word.toLowerCase() : base,
      displayBase: (local && local.word) ? local.word : base,
      tier,
      exam: examLabel,
      tags,
      phonetic: local ? (local.phonetic || '') : '',
      senses: local ? (local.senses || []) : [],
      shortGloss: extractShortGloss(base, local),
      polysemy,
      isStop,
      inDict: !!local,
      onlineZh: '',
    };
  }

  /* ---------------- 清洗 OCR 文本与智能分句 ---------------- */
  function cleanOcrText(raw) {
    let s = String(raw || '').replace(/\r\n?/g, '\n');
    // 修复连字符断行：tech-\nnology -> technology
    s = s.replace(/([A-Za-z])-\s*\n\s*([A-Za-z])/g, '$1$2');
    // 保留段落空行，把段落内的硬换行合并为空格
    const paras = s.split(/\n{2,}/).map((p) =>
      p.replace(/\n+/g, ' ').replace(/\s{2,}/g, ' ').trim()
    ).filter(Boolean);
    return paras.join('\n\n');
  }

  function splitSentences(text) {
    const clean = cleanOcrText(text);
    if (!clean) return [];
    const paras = clean.split(/\n{2,}/);
    const sentences = [];
    const abbrRe = /\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|U\.S|U\.K|No|Fig|Vol|Inc|Ltd)\.$|^[A-Z]\.$/i;

    for (const para of paras) {
      const tokens = para.split(/\s+/);
      let buf = [];
      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        buf.push(tok);
        const endsSent = /[.!?]["'”’)\]]*$/.test(tok);
        const stripped = tok.replace(/["'”’)\]]+$/, '');
        const isDecimal = /^\d+\.\d+/.test(stripped);
        const isAbbr = abbrRe.test(stripped);
        if (endsSent && !isDecimal && !isAbbr) {
          const sent = buf.join(' ').trim();
          if (sent) sentences.push(sent);
          buf = [];
        }
      }
      if (buf.length) {
        const tail = buf.join(' ').trim();
        if (tail) sentences.push(tail);
      }
    }
    return sentences;
  }

  /* ---------------- 核心文本分析：词表分档 + 逐词逐句结构 ---------------- */
  function analyzeText(rawText, { autoTranslate = true } = {}) {
    const cleaned = cleanOcrText(rawText);
    ocrState.rawText = cleaned;
    ocrState.activeWordPop = null;
    ocrState.error = '';

    const sents = splitSentences(cleaned);
    const wordMap = new Map();
    let orderIdx = 0;

    const sentenceObjs = sents.map((en, idx) => {
      const segs = en.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/);
      const tokens = segs.filter((x) => x !== '').map((seg) => {
        if (!/^[A-Za-z]+(?:['’-][A-Za-z]+)*$/.test(seg)) {
          return { isWord: false, text: seg };
        }
        const info = resolveWord(seg);
        if (!info) return { isWord: false, text: seg };

        const key = info.base;
        if (!wordMap.has(key)) {
          wordMap.set(key, { ...info, count: 1, firstIdx: orderIdx++, formsSeen: new Set([seg]) });
        } else {
          const prev = wordMap.get(key);
          prev.count += 1;
          prev.formsSeen.add(seg);
        }

        return {
          isWord: true,
          text: seg,
          base: info.base,
          tier: info.tier,
          exam: info.exam,
          shortGloss: info.shortGloss,
          isStop: info.isStop,
          inDict: info.inDict,
        };
      });

      const cachedZh = sentTransCache.get(en) || '';
      return {
        id: idx + 1,
        en,
        zh: cachedZh,
        loading: false,
        error: '',
        tokens,
      };
    });

    ocrState.words = Array.from(wordMap.values());
    ocrState.sentences = sentenceObjs;
    renderOcrPanel();

    if (autoTranslate && sentenceObjs.length) {
      translateAllSentences();
    }
  }

  /* ---------------- 逐句翻译队列（带并发控制与缓存） ---------------- */
  async function translateOneSentence(sent, runId) {
    if (!sent || !sent.en) return;
    if (sentTransCache.has(sent.en)) {
      sent.zh = sentTransCache.get(sent.en);
      sent.loading = false;
      sent.error = '';
      updateSentenceCardDOM(sent);
      return;
    }
    sent.loading = true;
    sent.error = '';
    updateSentenceCardDOM(sent);
    try {
      const res = await fetchTranslate(sent.en, 'en|zh-CN');
      if (runId !== ocrState.runId) return;
      sent.zh = (res && res.text) ? res.text : '';
      sent.loading = false;
      sent.error = sent.zh ? '' : '未能获取译文';
      if (sent.zh) sentTransCache.set(sent.en, sent.zh);
    } catch (e) {
      if (runId !== ocrState.runId) return;
      sent.loading = false;
      sent.error = (e && e.message) || '翻译失败，点击重试';
    }
    updateSentenceCardDOM(sent);
  }

  async function translateAllSentences(force = false) {
    if (!ocrState.sentences.length) return;
    const runId = ++ocrState.runId;
    const targets = force
      ? ocrState.sentences
      : ocrState.sentences.filter((s) => !s.zh);
    if (!targets.length) return;

    if (force) {
      targets.forEach((s) => { sentTransCache.delete(s.en); s.zh = ''; });
    }

    ocrState.translatingAll = true;
    ocrState.translateDone = ocrState.sentences.length - targets.length;
    ocrState.translateTotal = ocrState.sentences.length;
    updateTranslateStatusBar();

    // 每次并行 2 句，既快又不触发限流
    const concurrency = 2;
    let cursor = 0;
    async function worker() {
      while (cursor < targets.length) {
        if (runId !== ocrState.runId) return;
        const item = targets[cursor++];
        await translateOneSentence(item, runId);
        if (runId !== ocrState.runId) return;
        ocrState.translateDone += 1;
        updateTranslateStatusBar();
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, () => worker()));
    if (runId === ocrState.runId) {
      ocrState.translatingAll = false;
      updateTranslateStatusBar();
    }
  }

  function updateTranslateStatusBar() {
    const el = $('#ocrTransStatus');
    if (!el) return;
    if (ocrState.translatingAll) {
      el.textContent = `正在逐句翻译 (${ocrState.translateDone}/${ocrState.translateTotal})…`;
    } else if (ocrState.sentences.length) {
      const done = ocrState.sentences.filter((s) => !!s.zh).length;
      el.textContent = `已完成 ${done}/${ocrState.sentences.length} 句翻译`;
    } else {
      el.textContent = '';
    }
  }

  function updateSentenceCardDOM(sent) {
    const card = $(`.ocr-sent-card[data-sid="${sent.id}"]`);
    if (!card) return;
    const zhBox = card.querySelector('.ocr-sent-zh');
    if (!zhBox) return;
    if (sent.loading) {
      zhBox.innerHTML = `<span class="ocr-zh-loading"><span class="spinner sm"></span>正在翻译本句…</span>`;
    } else if (sent.error) {
      zhBox.innerHTML = `<span class="ocr-zh-err">${esc(sent.error)} <button class="link" type="button" data-sent-retry="${sent.id}">重试</button></span>`;
    } else if (sent.zh) {
      zhBox.innerHTML = `<span class="ocr-zh-label">译</span><span class="ocr-zh-text">${esc(sent.zh)}</span>`;
    } else {
      zhBox.innerHTML = `<button class="link" type="button" data-sent-retry="${sent.id}">点击翻译本句</button>`;
    }
  }

  function extractWordBoxes(data, imgW, imgH) {
    if (!data || !imgW || !imgH) return [];
    const rawWords = [];
    if (Array.isArray(data.words) && data.words.length) {
      rawWords.push(...data.words);
    } else if (Array.isArray(data.blocks)) {
      for (const b of data.blocks) {
        for (const p of (b.paragraphs || [])) {
          for (const l of (p.lines || [])) {
            for (const w of (l.words || [])) rawWords.push(w);
          }
        }
      }
    }
    const out = [];
    let id = 1;
    for (const w of rawWords) {
      if (!w || !w.bbox || !w.text) continue;
      const { x0, y0, x1, y1 } = w.bbox;
      if (x1 <= x0 || y1 <= y0) continue;
      const info = resolveWord(w.text);
      if (!info) continue;
      out.push({
        id: id++,
        raw: info.raw,
        base: info.base,
        displayBase: info.displayBase,
        tier: info.tier,
        exam: info.exam,
        shortGloss: info.shortGloss,
        isStop: info.isStop,
        inDict: info.inDict,
        x: Math.max(0, (x0 / imgW) * 100),
        y: Math.max(0, (y0 / imgH) * 100),
        w: Math.min(100, ((x1 - x0) / imgW) * 100),
        h: Math.min(100, ((y1 - y0) / imgH) * 100),
      });
    }
    return out;
  }

  /* ---------------- 执行图片 OCR ---------------- */
  async function runOcrOnCurrentImage() {
    if (!ocrState.imageUrl || ocrState.recognizing) return;
    ocrState.recognizing = true;
    ocrState.progress = 5;
    ocrState.progressText = '正在预处理图片…';
    ocrState.error = '';
    ocrState.boxes = [];
    ocrState.activeBoxId = null;
    ocrState.selectedBases = new Set();
    renderOcrPanel();

    try {
      const prep = await preprocessImage(ocrState.imageUrl, {
        rotation: ocrState.rotation,
        enhance: ocrState.enhance,
      });
      ocrState.displayUrl = prep.displayUrl;
      ocrState.imgW = prep.width;
      ocrState.imgH = prep.height;

      const updateProg = (text, pct) => {
        ocrState.progressText = text;
        if (pct !== null) ocrState.progress = Math.max(8, Math.min(98, pct));
        const bar = $('#ocrProgBar');
        const label = $('#ocrProgLabel');
        if (bar) bar.style.width = ocrState.progress + '%';
        if (label) label.textContent = `${ocrState.progressText} ${ocrState.progress}%`;
      };

      updateProg('正在加载文字识别引擎…', 12);
      const worker = await getOcrWorker(updateProg);
      const { data } = await worker.recognize(prep.ocrUrl, {}, { blocks: true, text: true });
      const text = cleanOcrText((data && data.text) || '');
      ocrState.boxes = extractWordBoxes(data, prep.width, prep.height);

      ocrState.recognizing = false;
      ocrState.progress = 100;
      if (!text || !/[A-Za-z]{2,}/.test(text)) {
        ocrState.error = '图片中未识别到清晰的英文文字。建议：点击「旋转」调整方向、保持光线充足，或直接手动粘贴英文。';
        renderOcrPanel();
        return;
      }
      toast(`识别完成，可在纸面上直接点词或拖框选词（共定位 ${ocrState.boxes.length} 处）`);
      analyzeText(text, { autoTranslate: true });
    } catch (e) {
      ocrState.recognizing = false;
      ocrState.error = (e && e.message) || '图片识别失败，请检查网络连接或尝试「粘贴英文」模式';
      renderOcrPanel();
    }
  }

  function formatFileSize(bytes) {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(2) + ' MB';
  }

  function updateOcrProgress(text, pct) {
    ocrState.progressText = text;
    if (pct !== null && pct !== undefined) ocrState.progress = Math.max(5, Math.min(99, Math.round(pct)));
    const bar = $('#ocrProgBar');
    const label = $('#ocrProgLabel');
    if (bar) bar.style.width = ocrState.progress + '%';
    if (label) label.textContent = `${ocrState.progressText} ${ocrState.progress}%`;
  }

  function parsePageRange(rangeStr, totalPages) {
    const raw = String(rangeStr || '').trim().toLowerCase();
    const maxPages = Math.min(totalPages, 15);
    if (!raw || raw === 'all' || raw === '全部') {
      return Array.from({ length: maxPages }, (_, i) => i + 1);
    }
    const pages = new Set();
    for (const part of raw.split(/[,，\s]+/)) {
      if (!part) continue;
      const m = part.match(/^(\d+)\s*[-–~]\s*(\d+)$/);
      if (m) {
        let a = Math.max(1, Math.min(totalPages, Number(m[1])));
        let b = Math.max(1, Math.min(totalPages, Number(m[2])));
        if (a > b) [a, b] = [b, a];
        for (let p = a; p <= b && pages.size < 15; p++) pages.add(p);
      } else if (/^\d+$/.test(part)) {
        const p = Number(part);
        if (p >= 1 && p <= totalPages && pages.size < 15) pages.add(p);
      }
    }
    if (!pages.size) return [1];
    return Array.from(pages).sort((a, b) => a - b);
  }

  async function extractPdfRange(pdf, rangeStr) {
    const total = pdf.numPages || 1;
    const pages = parsePageRange(rangeStr, total);
    ocrState.recognizing = true;
    ocrState.error = '';
    ocrState.docNote = '';
    updateOcrProgress(`正在读取 PDF 第 ${pages.join(', ')} 页…`, 15);
    renderOcrPanel();

    const chunks = [];
    let scannedPages = 0;

    try {
      for (let i = 0; i < pages.length; i++) {
        const pageNum = pages[i];
        const basePct = 15 + Math.round((i / pages.length) * 75);
        updateOcrProgress(`正在提取 PDF 第 ${pageNum}/${total} 页文字…`, basePct);
        const page = await pdf.getPage(pageNum);
        const content = await page.getTextContent();
        let pageText = (content.items || []).map((it) => it.str || '').join(' ').replace(/\s{2,}/g, ' ').trim();

        // 若该页没有可选英文文字（扫描版 PDF），自动渲染成画布走 OCR！
        if (!/[A-Za-z]{3,}/.test(pageText)) {
          scannedPages += 1;
          updateOcrProgress(`第 ${pageNum} 页为扫描图片，正在启动 OCR 识别…`, basePct + 5);
          const viewport = page.getViewport({ scale: 1.8 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(viewport.width);
          canvas.height = Math.round(viewport.height);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;
          const worker = await getOcrWorker((msg, p) => {
            const sub = p !== null ? Math.round(basePct + (p / 100) * (70 / pages.length)) : basePct;
            updateOcrProgress(`第 ${pageNum} 页扫描识别：${msg}`, sub);
          });
          const { data } = await worker.recognize(canvas.toDataURL('image/png'));
          pageText = cleanOcrText((data && data.text) || '');
        }

        if (pageText) chunks.push(pageText);
      }

      const fullText = cleanOcrText(chunks.join('\n\n'));
      ocrState.recognizing = false;
      ocrState.progress = 100;
      if (scannedPages > 0) {
        ocrState.docNote = `其中 ${scannedPages} 页为扫描版，已自动完成图片 OCR 识别`;
      } else if (total > pages.length) {
        ocrState.docNote = `已提取第 ${pages[0]}${pages.length > 1 ? '–' + pages[pages.length - 1] : ''} 页（共 ${total} 页，可切换页码范围）`;
      }

      if (!fullText || !/[A-Za-z]{2,}/.test(fullText)) {
        ocrState.error = '所选 PDF 页面中未识别到英文内容，请切换其他页码试试。';
        renderOcrPanel();
        return;
      }
      toast(`PDF 提取完成（第 ${pages.join(', ')} 页），正在分档并逐句翻译`);
      analyzeText(fullText, { autoTranslate: true });
    } catch (e) {
      ocrState.recognizing = false;
      ocrState.error = (e && e.message) || 'PDF 解析失败';
      renderOcrPanel();
    }
  }

  function cleanSubtitleText(raw) {
    const lines = String(raw || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    for (const line of lines) {
      const t = line.trim();
      if (!t) continue;
      if (/^WEBVTT/i.test(t) || /^NOTE\b/i.test(t)) continue;
      if (/^\d+$/.test(t)) continue;
      if (/^\d{1,2}:\d{2}:\d{2}[.,]\d{3}\s*-->/.test(t) || /^\d{2}:\d{2}[.,]\d{3}\s*-->/.test(t)) continue;
      const stripped = t.replace(/<[^>]+>/g, '').replace(/\{\\[^}]+\}/g, '').trim();
      if (stripped) out.push(stripped);
    }
    return out.join(' ');
  }

  function cleanMarkdownText(raw) {
    return String(raw || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/^[#>*\-\s]+/gm, '')
      .replace(/[*_`~]+/g, '');
  }

  function cleanHtmlText(raw) {
    try {
      const doc = new DOMParser().parseFromString(String(raw || ''), 'text/html');
      doc.querySelectorAll('script, style, noscript').forEach((n) => n.remove());
      return (doc.body && doc.body.innerText) || doc.documentElement.textContent || '';
    } catch (e) {
      return String(raw || '').replace(/<[^>]+>/g, ' ');
    }
  }

  async function handleDocFile(file) {
    if (!file) return;
    const name = file.name || '未命名文档';
    const ext = (name.split('.').pop() || '').toLowerCase();

    if (file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'].includes(ext)) {
      handleImageFile(file);
      return;
    }

    const supported = ['pdf', 'docx', 'txt', 'md', 'markdown', 'srt', 'vtt', 'html', 'htm', 'csv', 'tsv', 'json'];
    if (!supported.includes(ext)) {
      toast('暂不支持该格式，支持 PDF / DOCX / TXT / MD / SRT / VTT / HTML');
      return;
    }

    ocrState.inputMode = 'file';
    ocrState.docName = name;
    ocrState.docExt = ext.toUpperCase();
    ocrState.docSize = file.size || 0;
    ocrState.docPages = 0;
    ocrState.docPdf = null;
    ocrState.docNote = '';
    ocrState.error = '';
    ocrState.recognizing = true;
    ocrState.progress = 10;
    ocrState.progressText = `正在读取 ${name}…`;
    renderOcrPanel();

    try {
      if (ext === 'pdf') {
        updateOcrProgress('正在加载 PDF 解析引擎…', 18);
        const pdfjsLib = await ensurePdfJs();
        const buf = await file.arrayBuffer();
        updateOcrProgress('正在解析 PDF 目录与页面…', 32);
        const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
        ocrState.docPdf = pdf;
        ocrState.docPages = pdf.numPages || 1;
        ocrState.docPageRange = pdf.numPages <= 3 ? `1-${pdf.numPages}` : '1-3';
        await extractPdfRange(pdf, ocrState.docPageRange);
        return;
      }

      if (ext === 'docx') {
        updateOcrProgress('正在加载 Word (.docx) 解析引擎…', 25);
        const mammoth = await ensureMammoth();
        const buf = await file.arrayBuffer();
        updateOcrProgress('正在提取 Word 文档正文…', 65);
        const res = await mammoth.extractRawText({ arrayBuffer: buf });
        const text = cleanOcrText((res && res.value) || '');
        ocrState.recognizing = false;
        ocrState.progress = 100;
        if (!text || !/[A-Za-z]{2,}/.test(text)) {
          ocrState.error = 'Word 文档中未检测到英文文字。';
          renderOcrPanel();
          return;
        }
        toast('Word 文档解析完成，正在分档并逐句翻译');
        analyzeText(text, { autoTranslate: true });
        return;
      }

      // 纯文本 / 字幕 / Markdown / HTML
      const raw = await file.text();
      let text = raw;
      if (ext === 'srt' || ext === 'vtt') {
        text = cleanSubtitleText(raw);
        ocrState.docNote = '已自动去除字幕时间轴与序号，保留纯净英文台词';
      } else if (ext === 'md' || ext === 'markdown') {
        text = cleanMarkdownText(raw);
      } else if (ext === 'html' || ext === 'htm') {
        text = cleanHtmlText(raw);
      }
      text = cleanOcrText(text);
      ocrState.recognizing = false;
      ocrState.progress = 100;
      if (!text || !/[A-Za-z]{2,}/.test(text)) {
        ocrState.error = '文件中未检测到有效的英文单词或句子。';
        renderOcrPanel();
        return;
      }
      toast(`已解析 ${name}，正在分档并逐句翻译`);
      analyzeText(text, { autoTranslate: true });
    } catch (e) {
      ocrState.recognizing = false;
      ocrState.error = (e && e.message) || '文件解析失败，请确认文件未加密或未损坏';
      renderOcrPanel();
    }
  }

  function runDemoDocFile() {
    const sampleSrt = [
      '1',
      '00:00:01,000 --> 00:00:04,500',
      'Scientific breakthroughs rarely happen in isolation.',
      '',
      '2',
      '00:00:05,000 --> 00:00:09,200',
      'Instead, researchers scrutinize ambiguous evidence and collaborate across diverse disciplines.',
      '',
      '3',
      '00:00:09,800 --> 00:00:14,000',
      'Although initial hypotheses often prove flawed, meticulous observation eventually yields profound insights.',
      '',
      '4',
      '00:00:14,500 --> 00:00:18,800',
      'Curiosity and intellectual humility remain indispensable for sustainable progress.',
    ].join('\n');
    const demoFile = new File([sampleSrt], 'TED-Scientific-Breakthroughs.srt', { type: 'text/plain' });
    handleDocFile(demoFile);
  }

  function handleImageFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      handleDocFile(file);
      return;
    }
    if (ocrState.imageUrl && ocrState.imageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(ocrState.imageUrl);
    }
    ocrState.inputMode = 'image';
    ocrState.imageFile = file;
    ocrState.imageName = file.name || '剪贴板截图.png';
    ocrState.imageUrl = URL.createObjectURL(file);
    ocrState.rotation = 0;
    ocrState.error = '';
    runOcrOnCurrentImage();
  }

  /* ---------------- 单词表筛选与统计 ---------------- */
  function getFilteredWords() {
    let list = ocrState.words.slice();
    if (ocrState.hideStop) {
      list = list.filter((w) => !w.isStop);
    }
    if (ocrState.tierFilter !== 'all') {
      list = list.filter((w) => w.tier === ocrState.tierFilter);
    }
    const q = ocrState.wordSearch.trim().toLowerCase();
    if (q) {
      list = list.filter((w) =>
        w.base.includes(q) ||
        w.raw.toLowerCase().includes(q) ||
        (w.shortGloss && w.shortGloss.includes(q)) ||
        w.senses.some((s) => s.m.includes(q))
      );
    }
    if (ocrState.wordSort === 'hard') {
      list.sort((a, b) => (TIER_META[b.tier].weight - TIER_META[a.tier].weight) || (a.firstIdx - b.firstIdx));
    } else if (ocrState.wordSort === 'easy') {
      list.sort((a, b) => (TIER_META[a.tier].weight - TIER_META[b.tier].weight) || (a.firstIdx - b.firstIdx));
    } else if (ocrState.wordSort === 'alpha') {
      list.sort((a, b) => a.base.localeCompare(b.base));
    } else {
      list.sort((a, b) => a.firstIdx - b.firstIdx);
    }
    return list;
  }

  function getTierCounts() {
    const base = ocrState.hideStop ? ocrState.words.filter((w) => !w.isStop) : ocrState.words;
    const counts = { all: base.length, easy: 0, mid: 0, hard: 0 };
    for (const w of base) {
      if (counts[w.tier] !== undefined) counts[w.tier] += 1;
    }
    return counts;
  }

  /* ---------------- 保存整句到生词本 / 批量保存单词 ---------------- */
  function saveSentenceToBook(sent) {
    if (!sent || !sent.en) return;
    if (findEntryByText(sent.en)) {
      toast('这句话已经在生词本里了');
      return;
    }
    const entry = {
      id: uid(),
      type: 'sentence',
      text: sent.en,
      zh: sent.zh || '',
      senses: [],
      phonetic: '',
      exams: [],
      exam: '',
      forms: [],
      defs: [],
      examples: [],
      audio: '',
      note: '来自拍图识词精读',
      tags: ['识图精读'],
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
    updateBadges();
    toast('整句已收进生词本');
  }

  function batchSaveFilteredWords() {
    const list = getFilteredWords().filter((w) => w.inDict && !findEntryByText(w.base));
    if (!list.length) {
      toast('当前筛选结果中的词典词汇已全部收录');
      return;
    }
    let added = 0;
    for (const w of list) {
      if (addWordToBook(w.base, ['识图识词', TIER_META[w.tier].label])) added += 1;
    }
    updateBadges();
    renderOcrPanel();
    toast(`已将 ${added} 个单词一键收进生词本`);
  }

  function exportFilteredToCustomBook() {
    const list = getFilteredWords();
    if (!list.length) {
      toast('当前档位没有可导出的单词');
      return;
    }
    const tierName = ocrState.tierFilter === 'all' ? '全部单词' : TIER_META[ocrState.tierFilter].label;
    const lines = list.map((w) => {
      const zh = w.senses.length ? sensesToZh(w.senses.slice(0, 2)) : (w.onlineZh || '');
      return zh ? `${w.base}\t${zh}` : w.base;
    });
    openImportBookModal(`识图·${tierName}`, lines.join('\n'));
  }

  function copyBilingualText() {
    if (!ocrState.sentences.length) return;
    const out = ocrState.sentences.map((s, i) => `${i + 1}. ${s.en}\n   ${s.zh || '（未翻译）'}`).join('\n\n');
    navigator.clipboard?.writeText(out)
      .then(() => toast('已复制全文双语译文'))
      .catch(() => toast('复制失败，请手动选中复制'));
  }

  function exportMarkdownNotes() {
    if (!ocrState.sentences.length) return;
    const counts = getTierCounts();
    const lines = [
      `# 拾词 · 拍图精读笔记`,
      ``,
      `> 共识别 ${ocrState.sentences.length} 句 · 有效词汇 ${counts.all} 个（简单词 ${counts.easy} · 进阶词 ${counts.mid} · 难词 ${counts.hard}）`,
      ``,
      `## 一、逐句双语翻译`,
      ``,
    ];
    ocrState.sentences.forEach((s, i) => {
      lines.push(`### ${i + 1}. ${s.en}`);
      lines.push(`${s.zh || '（未翻译）'}`);
      lines.push('');
    });
    const hardWords = ocrState.words.filter((w) => !w.isStop && w.tier === 'hard');
    const midWords = ocrState.words.filter((w) => !w.isStop && w.tier === 'mid');
    if (hardWords.length) {
      lines.push(`## 二、难词表（考研 / 雅思 / 托福 / GRE / 超纲）`);
      lines.push('');
      hardWords.forEach((w) => {
        const zh = w.senses.length ? sensesToZh(w.senses.slice(0, 2)) : (w.onlineZh || '（超纲词）');
        lines.push(`- **${w.base}** ${w.phonetic ? `/${w.phonetic}/` : ''} [${w.exam}]：${zh}`);
      });
      lines.push('');
    }
    if (midWords.length) {
      lines.push(`## 三、进阶词表（四六级核心）`);
      lines.push('');
      midWords.forEach((w) => {
        const zh = w.senses.length ? sensesToZh(w.senses.slice(0, 2)) : '';
        lines.push(`- **${w.base}** ${w.phonetic ? `/${w.phonetic}/` : ''} [${w.exam}]：${zh}`);
      });
      lines.push('');
    }
    download(`拾词-精读笔记-${new Date().toISOString().slice(0, 10)}.md`, lines.join('\n'), 'text/markdown;charset=utf-8');
    toast('已导出精读笔记 (.md)');
  }

  /* ---------------- 渲染视图 ---------------- */
  function renderWordPopHtml(sentId) {
    const pop = ocrState.activeWordPop;
    if (!pop || pop.sentId !== sentId) return '';
    const w = ocrState.words.find((x) => x.base === pop.base) || resolveWord(pop.raw);
    if (!w) return '';
    const saved = findEntryByText(w.base) || findEntryByText(w.raw);
    const zhText = w.senses.length
      ? w.senses.map((s) => `${posLabel(s.pos)} ${s.m}`).join('；')
      : (w.onlineZh || '本地词库未收录，可点击下方「去查词页」在线查询');
    const tierInfo = TIER_META[w.tier];
    return `<div class="ocr-word-pop">
      <div class="ocr-wp-head">
        <div class="ocr-wp-title">
          <b>${esc(w.displayBase || w.base)}</b>
          ${w.base !== pop.raw.toLowerCase() ? `<span class="chip">原文 ${esc(pop.raw)}</span>` : ''}
          ${w.phonetic ? `<span class="phonetic">/${esc(w.phonetic)}/</span>` : ''}
          <span class="ocr-tier-badge tier-${w.tier}">${tierInfo.label} · ${esc(w.exam)}</span>
        </div>
        <button class="icon-btn sm" type="button" data-wp-close="1" aria-label="关闭">✕</button>
      </div>
      <div class="ocr-wp-zh">${esc(zhText)}</div>
      ${w.polysemy ? `<div class="poly-box compact" style="margin:6px 0 10px"><span class="poly-badge">考研常考义</span><span class="poly-text">${esc(w.polysemy)}</span></div>` : ''}
      <div class="ocr-wp-actions">
        <button class="btn ghost sm" type="button" data-ocr-speak="${esc(w.base)}">🔊 朗读</button>
        ${saved
          ? '<span class="saved-note">已在生词本</span>'
          : `<button class="btn primary sm" type="button" data-ocr-save="${esc(w.base)}" data-ocr-tier="${w.tier}" ${w.inDict ? '' : 'disabled'}>＋ 收进生词本</button>`}
        <button class="btn ghost sm" type="button" data-ocr-lookup="${esc(w.base)}">去查词页看例句</button>
      </div>
    </div>`;
  }

  function renderSentencesView() {
    if (!ocrState.sentences.length) return '';
    const doneCount = ocrState.sentences.filter((s) => !!s.zh).length;
    const statusText = ocrState.translatingAll
      ? `正在逐句翻译 (${ocrState.translateDone}/${ocrState.translateTotal})…`
      : `已完成 ${doneCount}/${ocrState.sentences.length} 句翻译`;

    return `<div class="ocr-ctrl-bar">
      <div class="ocr-ctrl-left">
        <label class="ocr-toggle">
          <input type="checkbox" id="ocrToggleGloss" ${ocrState.showGloss ? 'checked' : ''}>
          <span>逐词行间释义（逐字翻译）</span>
        </label>
        <label class="ocr-toggle">
          <input type="checkbox" id="ocrToggleColor" ${ocrState.colorByTier ? 'checked' : ''}>
          <span>按难度着色</span>
        </label>
        <span class="ocr-trans-status" id="ocrTransStatus">${esc(statusText)}</span>
      </div>
      <div class="ocr-ctrl-right">
        <button class="btn ghost sm" type="button" id="ocrRetranslateAll">全部重译</button>
        <button class="btn ghost sm" type="button" id="ocrCopyBilingual">复制全文双语</button>
        <button class="btn ghost sm" type="button" id="ocrExportMd">导出笔记</button>
      </div>
    </div>

    ${ocrState.colorByTier ? `<div class="ocr-legend">
      <span class="ocr-legend-item"><i class="dot tier-hard"></i>难词（考研/雅思/托福/GRE/超纲）</span>
      <span class="ocr-legend-item"><i class="dot tier-mid"></i>进阶词（四六级）</span>
      <span class="ocr-legend-item"><i class="dot tier-easy"></i>简单词（初中/高中）</span>
      <span class="ocr-legend-tip">点击句中任意单词可查看详解并收藏</span>
    </div>` : '<p class="hint" style="margin:6px 0 12px">点击句中任意单词可查看音标、完整释义并一键加入生词本。</p>'}

    <div class="ocr-sent-list">
      ${ocrState.sentences.map((s) => {
        const tokensHtml = s.tokens.map((t) => {
          if (!t.isWord) {
            return `<span class="ocr-punc">${esc(t.text)}</span>`;
          }
          const isActive = ocrState.activeWordPop && ocrState.activeWordPop.sentId === s.id && ocrState.activeWordPop.base === t.base;
          const tierCls = ocrState.colorByTier && !t.isStop ? ` tier-${t.tier}` : '';
          const glossHtml = ocrState.showGloss
            ? `<span class="ocr-gloss${t.isStop ? ' stop' : ''}">${esc(t.shortGloss || (t.inDict ? '' : '?'))}</span>`
            : '';
          return `<span class="ocr-tok${tierCls}${isActive ? ' active' : ''}" data-sid="${s.id}" data-raw="${esc(t.text)}" data-base="${esc(t.base)}"><span class="ocr-en-w">${esc(t.text)}</span>${glossHtml}</span>`;
        }).join('');

        let zhInner = '';
        if (s.loading) {
          zhInner = `<span class="ocr-zh-loading"><span class="spinner sm"></span>正在翻译本句…</span>`;
        } else if (s.error) {
          zhInner = `<span class="ocr-zh-err">${esc(s.error)} <button class="link" type="button" data-sent-retry="${s.id}">重试</button></span>`;
        } else if (s.zh) {
          zhInner = `<span class="ocr-zh-label">译</span><span class="ocr-zh-text">${esc(s.zh)}</span>`;
        } else {
          zhInner = `<button class="link" type="button" data-sent-retry="${s.id}">点击翻译本句</button>`;
        }

        return `<article class="card ocr-sent-card" data-sid="${s.id}">
          <div class="ocr-sent-head">
            <span class="ocr-sent-num">句 ${String(s.id).padStart(2, '0')}</span>
            <div class="ocr-sent-actions">
              <button class="link" type="button" data-sent-speak="${s.id}">朗读</button>
              <button class="link" type="button" data-sent-copy="${s.id}">复制</button>
              <button class="link" type="button" data-sent-save="${s.id}">收藏整句</button>
              <button class="link" type="button" data-sent-retry="${s.id}">重译</button>
            </div>
          </div>
          <div class="ocr-sent-en${ocrState.showGloss ? ' with-gloss' : ''}">${tokensHtml}</div>
          ${renderWordPopHtml(s.id)}
          <div class="ocr-sent-zh">${zhInner}</div>
        </article>`;
      }).join('')}
    </div>`;
  }

  function renderWordsView() {
    const counts = getTierCounts();
    const list = getFilteredWords();
    const unsavedCount = list.filter((w) => w.inDict && !findEntryByText(w.base)).length;

    return `<div class="ocr-word-toolbar">
      <div class="ocr-tier-pills" role="tablist" aria-label="按难度筛选单词">
        <button class="ocr-tier-pill${ocrState.tierFilter === 'all' ? ' on' : ''}" type="button" data-tier="all">全部单词 <b>${counts.all}</b></button>
        <button class="ocr-tier-pill tier-easy${ocrState.tierFilter === 'easy' ? ' on' : ''}" type="button" data-tier="easy">简单词 <b>${counts.easy}</b></button>
        <button class="ocr-tier-pill tier-mid${ocrState.tierFilter === 'mid' ? ' on' : ''}" type="button" data-tier="mid">进阶词 · 四六级 <b>${counts.mid}</b></button>
        <button class="ocr-tier-pill tier-hard${ocrState.tierFilter === 'hard' ? ' on' : ''}" type="button" data-tier="hard">难词 · 考研/高阶 <b>${counts.hard}</b></button>
      </div>

      <div class="ocr-word-subbar">
        <label class="ocr-toggle">
          <input type="checkbox" id="ocrHideStop" ${ocrState.hideStop ? 'checked' : ''}>
          <span>隐藏极简虚词 (the / is / of…)</span>
        </label>
        <div class="ocr-word-filters">
          <input id="ocrWordSearch" type="search" value="${esc(ocrState.wordSearch)}" placeholder="筛选当前词表…">
          <select id="ocrWordSort" aria-label="词表排序">
            <option value="order"${ocrState.wordSort === 'order' ? ' selected' : ''}>按文中顺序</option>
            <option value="hard"${ocrState.wordSort === 'hard' ? ' selected' : ''}>从难到易</option>
            <option value="easy"${ocrState.wordSort === 'easy' ? ' selected' : ''}>从易到难</option>
            <option value="alpha"${ocrState.wordSort === 'alpha' ? ' selected' : ''}>字母顺序</option>
          </select>
        </div>
      </div>

      <div class="ocr-batch-bar">
        <span>当前显示 <b>${list.length}</b> 个单词${unsavedCount ? `（${unsavedCount} 个未在生词本）` : ''}</span>
        <div class="ocr-batch-btns">
          <button class="btn ghost sm" type="button" id="ocrToCustomBook" ${list.length ? '' : 'disabled'}>存为自定义词库</button>
          <button class="btn primary sm" type="button" id="ocrBatchSave" ${unsavedCount ? '' : 'disabled'}>一键加入生词本</button>
        </div>
      </div>
    </div>

    ${list.length ? `<div class="ocr-word-grid">
      ${list.map((w) => {
        const saved = findEntryByText(w.base);
        const tierInfo = TIER_META[w.tier];
        const zhHtml = w.senses.length
          ? w.senses.slice(0, 2).map((s) => `<span class="pos-pill">${esc(posLabel(s.pos))}</span> ${esc(s.m)}`).join('；')
          : (w.onlineZh ? esc(w.onlineZh) : `<span class="muted">词库未收录</span> <button class="link" type="button" data-ocr-online="${esc(w.base)}">在线翻译</button>`);
        return `<div class="card ocr-word-card tier-${w.tier}">
          <div class="ocr-wc-top">
            <div class="ocr-wc-word">
              <strong>${esc(w.displayBase || w.base)}</strong>
              ${w.phonetic ? `<span class="phonetic">/${esc(w.phonetic)}/</span>` : ''}
              ${w.count > 1 ? `<span class="ocr-cnt">×${w.count}</span>` : ''}
            </div>
            <span class="ocr-tier-badge tier-${w.tier}">${tierInfo.label} · ${esc(w.exam)}</span>
          </div>
          <div class="ocr-wc-zh">${zhHtml}</div>
          ${w.polysemy ? `<div class="ocr-wc-poly">考研常考义：${esc(w.polysemy)}</div>` : ''}
          <div class="ocr-wc-foot">
            <div class="ocr-wc-tags">
              ${(w.tags || []).slice(0, 4).map((t) => `<span class="chip exam">${esc(t)}</span>`).join('')}
            </div>
            <div class="ocr-wc-actions">
              <button class="link" type="button" data-ocr-speak="${esc(w.base)}">朗读</button>
              <button class="link" type="button" data-ocr-lookup="${esc(w.base)}">详情</button>
              ${saved
                ? '<span class="saved-note">已收录</span>'
                : `<button class="btn ghost sm" type="button" data-ocr-save="${esc(w.base)}" data-ocr-tier="${w.tier}" ${w.inDict ? '' : 'disabled'}>＋ 收词</button>`}
            </div>
          </div>
        </div>`;
      }).join('')}
    </div>` : `<div class="card ocr-empty">当前档位没有匹配的单词，试着切换其他档位或取消勾选「隐藏极简虚词」。</div>`}`;
  }

  function renderPaperStageHtml() {
    const imgSrc = ocrState.displayUrl || ocrState.imageUrl;
    const hasBoxes = ocrState.boxes.length > 0 && !!ocrState.displayUrl;
    const selectedArr = Array.from(ocrState.selectedBases);
    const activeBox = ocrState.activeBoxId ? ocrState.boxes.find((b) => b.id === ocrState.activeBoxId) : null;
    const activeWordInfo = activeBox
      ? (ocrState.words.find((w) => w.base === activeBox.base) || resolveWord(activeBox.raw))
      : null;

    const boxesHtml = hasBoxes ? ocrState.boxes.map((b) => {
      const isSelected = ocrState.selectedBases.has(b.base);
      const isActive = ocrState.activeBoxId === b.id;
      const isSaved = !!findEntryByText(b.base);
      let visibleMark = false;
      if (ocrState.boxFilter === 'nonstop') visibleMark = !b.isStop;
      else if (ocrState.boxFilter === 'midhard') visibleMark = !b.isStop && (b.tier === 'mid' || b.tier === 'hard');
      else if (ocrState.boxFilter === 'hard') visibleMark = !b.isStop && b.tier === 'hard';
      const cls = [
        'ocr-bbox',
        `tier-${b.tier}`,
        visibleMark ? 'marked' : 'quiet',
        isSelected ? 'selected' : '',
        isActive ? 'active' : '',
        isSaved ? 'saved' : '',
      ].filter(Boolean).join(' ');
      const tip = `${b.displayBase || b.raw}${b.shortGloss ? ' · ' + b.shortGloss : ''} (${TIER_META[b.tier].label})`;
      return `<button type="button" class="${cls}" data-box-id="${b.id}" data-box-base="${esc(b.base)}" title="${esc(tip)}" style="left:${b.x.toFixed(3)}%;top:${b.y.toFixed(3)}%;width:${b.w.toFixed(3)}%;height:${b.h.toFixed(3)}%"></button>`;
    }).join('') : '';

    let activePopHtml = '';
    if (activeWordInfo && activeBox) {
      const saved = findEntryByText(activeWordInfo.base);
      const isSel = ocrState.selectedBases.has(activeWordInfo.base);
      const tierInfo = TIER_META[activeWordInfo.tier];
      const zhText = activeWordInfo.senses.length
        ? activeWordInfo.senses.map((s) => `${posLabel(s.pos)} ${s.m}`).join('；')
        : (activeWordInfo.onlineZh || '本地词库未收录，可点击「去查词页」在线查询');
      activePopHtml = `<div class="ocr-paper-pop">
        <div class="ocr-wp-head">
          <div class="ocr-wp-title">
            <b>${esc(activeWordInfo.displayBase || activeWordInfo.base)}</b>
            ${activeWordInfo.base !== activeBox.raw.toLowerCase() ? `<span class="chip">纸面原文 ${esc(activeBox.raw)}</span>` : ''}
            ${activeWordInfo.phonetic ? `<span class="phonetic">/${esc(activeWordInfo.phonetic)}/</span>` : ''}
            <span class="ocr-tier-badge tier-${activeWordInfo.tier}">${tierInfo.label} · ${esc(activeWordInfo.exam)}</span>
          </div>
          <button class="icon-btn sm" type="button" id="ocrPaperPopClose" aria-label="关闭">✕</button>
        </div>
        <div class="ocr-wp-zh">${esc(zhText)}</div>
        ${activeWordInfo.polysemy ? `<div class="poly-box compact" style="margin:6px 0 10px"><span class="poly-badge">考研常考义</span><span class="poly-text">${esc(activeWordInfo.polysemy)}</span></div>` : ''}
        <div class="ocr-wp-actions">
          <button class="btn ghost sm" type="button" data-ocr-speak="${esc(activeWordInfo.base)}">🔊 朗读</button>
          ${saved
            ? '<span class="saved-note">已在生词本</span>'
            : `<button class="btn primary sm" type="button" data-ocr-save="${esc(activeWordInfo.base)}" data-ocr-tier="${activeWordInfo.tier}" ${activeWordInfo.inDict ? '' : 'disabled'}>＋ 收进生词本</button>`}
          <button class="btn ghost sm" type="button" id="ocrToggleSelectActive" data-base="${esc(activeWordInfo.base)}">${isSel ? '✓ 已在纸面选中' : '＋ 加入纸面已选'}</button>
          <button class="btn ghost sm" type="button" data-ocr-lookup="${esc(activeWordInfo.base)}">去查词页</button>
        </div>
      </div>`;
    }

    let selectedBarHtml = '';
    if (selectedArr.length) {
      const unsavedSel = selectedArr.filter((base) => {
        const w = ocrState.words.find((x) => x.base === base) || resolveWord(base);
        return w && w.inDict && !findEntryByText(base);
      });
      selectedBarHtml = `<div class="ocr-paper-selbar">
        <div class="ocr-ps-head">
          <span>已在纸面选中 <b>${selectedArr.length}</b> 个单词</span>
          <div class="ocr-ps-acts">
            <button class="btn ghost sm" type="button" id="ocrPaperSelToBook">存为自定义词库</button>
            <button class="btn primary sm" type="button" id="ocrPaperSelSave" ${unsavedSel.length ? '' : 'disabled'}>一键收进生词本 (${unsavedSel.length})</button>
            <button class="link" type="button" id="ocrPaperSelClear">清空已选</button>
          </div>
        </div>
        <div class="ocr-ps-chips">
          ${selectedArr.map((base) => {
            const w = ocrState.words.find((x) => x.base === base) || resolveWord(base);
            const gloss = w && w.shortGloss ? ` · ${w.shortGloss}` : '';
            const tier = w ? w.tier : 'easy';
            return `<span class="ocr-sel-chip tier-${tier}">
              <button type="button" class="ocr-sc-word" data-sel-inspect="${esc(base)}">${esc(base)}${esc(gloss)}</button>
              <button type="button" class="ocr-sc-rm" data-sel-rm="${esc(base)}" aria-label="移除">×</button>
            </span>`;
          }).join('')}
        </div>
      </div>`;
    }

    return `<div class="ocr-paper-toolbar">
      <div class="ocr-pt-left">
        ${hasBoxes ? `
          <div class="ocr-box-filters" role="group" aria-label="纸面标亮档位">
            <button class="ocr-bf-btn${ocrState.boxFilter === 'nonstop' ? ' on' : ''}" type="button" data-bf="nonstop">标全部词</button>
            <button class="ocr-bf-btn${ocrState.boxFilter === 'midhard' ? ' on' : ''}" type="button" data-bf="midhard">进阶+难词</button>
            <button class="ocr-bf-btn${ocrState.boxFilter === 'hard' ? ' on' : ''}" type="button" data-bf="hard">只标难词</button>
            <button class="ocr-bf-btn${ocrState.boxFilter === 'quiet' ? ' on' : ''}" type="button" data-bf="quiet">静默</button>
          </div>
          <label class="ocr-toggle sm" title="开启后点击纸上的词直接多选，不弹窗打断">
            <input type="checkbox" id="ocrMultiSelChk" ${ocrState.multiSelectMode ? 'checked' : ''}>
            <span>连续点选模式</span>
          </label>
        ` : ''}
      </div>
      <div class="ocr-pt-right">
        <button class="btn ghost sm" type="button" id="ocrToggleRawBtn">${ocrState.showRawEditor ? '收起原文' : '编辑原文'}</button>
        <button class="btn ghost sm" type="button" id="ocrPickBtn">换一张图</button>
        <button class="btn ghost sm" type="button" id="ocrPasteClipBtn">粘贴新图</button>
        <button class="btn ghost sm" type="button" id="ocrRotateBtn">旋转 90°</button>
        <label class="ocr-toggle sm">
          <input type="checkbox" id="ocrEnhanceChk" ${ocrState.enhance ? 'checked' : ''}>
          <span>增强</span>
        </label>
        <button class="btn primary sm" type="button" id="ocrRerunBtn" ${ocrState.recognizing ? 'disabled' : ''}>重新识别</button>
      </div>
    </div>

    ${hasBoxes ? `<div class="ocr-paper-tip">直接在下方纸面上 <b>单击任意单词</b> 立即查译与收藏，或 <b>按住鼠标拖框</b> 一次选中多个词；下方依然保留完整逐字逐句翻译与难度词表。</div>` : ''}

    <div class="ocr-paper-wrap">
      <div class="ocr-paper-canvas" id="ocrPaperCanvas">
        <img src="${imgSrc}" alt="已识别图片（可直接点词或拖框选词）" draggable="false" style="${!ocrState.displayUrl && ocrState.rotation ? `transform:rotate(${ocrState.rotation}deg)` : ''}">
        ${hasBoxes ? `<div class="ocr-box-layer" id="ocrBoxLayer">${boxesHtml}</div><div class="ocr-marquee" id="ocrMarquee" hidden></div>` : ''}
      </div>
    </div>

    ${activePopHtml}
    ${selectedBarHtml}

    ${ocrState.showRawEditor ? `
      <div class="ocr-text-col" style="margin-top:12px">
        <div class="ocr-col-head">
          <span>识别到的英文原文（可直接修正错字）</span>
          <button class="btn ghost sm" type="button" id="ocrReanalyzeBtn" ${ocrState.recognizing ? 'disabled' : ''}>更新分级与翻译</button>
        </div>
        <textarea id="ocrRawTextarea" rows="5" placeholder="识别完成后将在这里显示英文原文，你也可以手动微调…">${esc(ocrState.rawText)}</textarea>
      </div>
    ` : ''}
    <div class="ocr-drop-hint">随时可拖拽新图片/文件到页面任意位置，或按 ${IS_MAC ? '⌘V' : 'Ctrl+V'} 粘贴替换</div>`;
  }

  function renderOcrPanel() {
    const root = $('#ocrRoot');
    if (!root) return;

    const counts = getTierCounts();
    const hasResult = ocrState.sentences.length > 0;

    root.innerHTML = `
      <div class="card ocr-input-card">
        <div class="ocr-mode-bar">
          <div class="ocr-mode-tabs">
            <button class="ocr-mode-btn${ocrState.inputMode === 'image' ? ' on' : ''}" type="button" data-ocr-mode="image">📷 图片识别</button>
            <button class="ocr-mode-btn${ocrState.inputMode === 'file' ? ' on' : ''}" type="button" data-ocr-mode="file">📄 文件识别</button>
            <button class="ocr-mode-btn${ocrState.inputMode === 'text' ? ' on' : ''}" type="button" data-ocr-mode="text">📝 直接粘贴</button>
          </div>
          <div class="ocr-quick-btns">
            <button class="btn ghost sm" type="button" id="ocrDemoBtn">${ocrState.inputMode === 'file' ? '✨ 用示例文件体验' : '✨ 用示例图体验'}</button>
            ${(ocrState.imageUrl || ocrState.docName || ocrState.rawText) ? '<button class="link" type="button" id="ocrResetBtn">清空重来</button>' : ''}
          </div>
        </div>

        ${ocrState.inputMode === 'image' ? `
          <input type="file" id="ocrFileInput" accept="image/*" hidden>
          ${!ocrState.imageUrl ? `
            <div class="ocr-dropzone" id="ocrDropzone" tabindex="0" role="button" aria-label="点击或拖拽上传英文图片">
              <div class="ocr-dz-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-6 6-2.5-2.5L3 19"/></svg>
              </div>
              <div class="ocr-dz-title">点击选择图片、拖拽到这里，或直接按 <kbd>${IS_MAC ? '⌘V' : 'Ctrl+V'}</kbd> 粘贴截图</div>
              <div class="ocr-dz-sub">支持英文课本、试卷、论文截图、网页拍照；浏览器本地识别，不上传服务器，保护隐私</div>
              <div class="ocr-dz-actions">
                <button class="btn primary" type="button" id="ocrPickBtn">选择图片 / 拍照</button>
                <button class="btn ghost" type="button" id="ocrPasteClipBtn">📋 粘贴剪贴板</button>
                <button class="btn ghost" type="button" id="ocrDemoBtn2">用示例图测试</button>
              </div>
            </div>
          ` : renderPaperStageHtml()}
        ` : ocrState.inputMode === 'file' ? `
          <input type="file" id="ocrDocInput" accept=".pdf,.docx,.txt,.md,.markdown,.srt,.vtt,.html,.htm,.csv,.tsv,.json" hidden>
          ${!ocrState.docName ? `
            <div class="ocr-dropzone" id="ocrDocDropzone" tabindex="0" role="button" aria-label="点击或拖拽上传英文文档文件">
              <div class="ocr-dz-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>
              </div>
              <div class="ocr-dz-title">点击选择文件、拖拽到这里，或直接按 <kbd>${IS_MAC ? '⌘V' : 'Ctrl+V'}</kbd> 粘贴复制的文件</div>
              <div class="ocr-dz-sub">支持 <b>PDF</b>（文字版 & 扫描版自动 OCR）、<b>Word (.docx)</b>、<b>TXT / Markdown</b>、<b>SRT / VTT 英文字幕</b>、<b>HTML</b></div>
              <div class="ocr-dz-actions">
                <button class="btn primary" type="button" id="ocrDocPickBtn">选择文件上传</button>
                <button class="btn ghost" type="button" id="ocrPasteClipBtn">📋 粘贴剪贴板</button>
                <button class="btn ghost" type="button" id="ocrDocDemoBtn">用示例字幕文件测试</button>
              </div>
            </div>
          ` : `
            <div class="ocr-doc-bar">
              <div class="ocr-doc-info">
                <span class="ocr-doc-badge">${esc(ocrState.docExt || 'FILE')}</span>
                <strong class="ocr-doc-name">${esc(ocrState.docName)}</strong>
                ${ocrState.docSize ? `<span class="muted">${esc(formatFileSize(ocrState.docSize))}</span>` : ''}
                ${ocrState.docPages ? `<span class="chip">共 ${ocrState.docPages} 页</span>` : ''}
              </div>
              <div class="ocr-doc-acts">
                <button class="btn ghost sm" type="button" id="ocrPasteClipBtn">粘贴新文件</button>
                <button class="btn ghost sm" type="button" id="ocrDocPickBtn">换一个文件</button>
              </div>
            </div>
            <div class="ocr-drop-hint" style="margin-top:6px">随时可拖拽新文件/图片到页面任意位置，或按 ${IS_MAC ? '⌘V' : 'Ctrl+V'} 粘贴替换</div>
            ${ocrState.docNote ? `<p class="hint" style="margin:6px 0 10px">${esc(ocrState.docNote)}</p>` : ''}
            ${ocrState.docPdf && ocrState.docPages > 1 ? `
              <div class="ocr-pdf-pager">
                <span>PDF 页码范围（单次最多 15 页）：</span>
                <input id="ocrPdfRange" type="text" value="${esc(ocrState.docPageRange)}" placeholder="如 1-3 或 2,5" aria-label="PDF 页码范围">
                <button class="btn primary sm" type="button" id="ocrPdfExtractBtn" ${ocrState.recognizing ? 'disabled' : ''}>提取该范围</button>
                <button class="btn ghost sm" type="button" id="ocrPdfAllBtn" ${ocrState.recognizing ? 'disabled' : ''}>提取前 ${Math.min(15, ocrState.docPages)} 页</button>
              </div>
            ` : ''}
            <div class="ocr-text-col" style="margin-top:10px">
              <div class="ocr-col-head">
                <span>从文件提取的英文原文（可直接编辑筛选）</span>
                <button class="btn ghost sm" type="button" id="ocrReanalyzeBtn" ${ocrState.recognizing ? 'disabled' : ''}>更新分级与翻译</button>
              </div>
              <textarea id="ocrRawTextarea" rows="6" placeholder="文件提取完成后将在这里显示英文原文…">${esc(ocrState.rawText)}</textarea>
            </div>
          `}
        ` : `
          <div class="ocr-text-mode">
            <textarea id="ocrPasteTextarea" rows="6" placeholder="粘贴任意一段英文文章、真题阅读或句子，立即按难度分档并逐字逐句翻译…">${esc(ocrState.rawText)}</textarea>
            <div class="ocr-text-actions">
              <span class="hint" style="margin:0">本地 1.78 万词库秒级分档 + 双引擎逐句翻译</span>
              <button class="btn primary" type="button" id="ocrAnalyzeTextBtn">开始分级与逐字逐句翻译</button>
            </div>
          </div>
        `}

        ${ocrState.recognizing ? `
          <div class="ocr-progress-box">
            <div class="ocr-prog-head">
              <span id="ocrProgLabel">${esc(ocrState.progressText || '正在识别…')} ${ocrState.progress}%</span>
            </div>
            <div class="ocr-prog-track"><div class="ocr-prog-bar" id="ocrProgBar" style="width:${ocrState.progress}%"></div></div>
          </div>
        ` : ''}

        ${ocrState.error ? `<div class="ocr-error-box">${esc(ocrState.error)}</div>` : ''}
      </div>

      ${hasResult ? `
        <div class="ocr-summary-strip">
          <button class="ocr-stat-card" type="button" data-jump-tab="sentences">
            <span class="ocr-stat-label">识别句子</span>
            <b class="ocr-stat-num">${ocrState.sentences.length}</b>
            <span class="ocr-stat-sub">逐字逐句对照</span>
          </button>
          <button class="ocr-stat-card" type="button" data-jump-tier="all">
            <span class="ocr-stat-label">全部单词</span>
            <b class="ocr-stat-num">${counts.all}</b>
            <span class="ocr-stat-sub">${ocrState.hideStop ? '已过滤极简虚词' : '含全部虚词'}</span>
          </button>
          <button class="ocr-stat-card tier-easy" type="button" data-jump-tier="easy">
            <span class="ocr-stat-label">简单词</span>
            <b class="ocr-stat-num">${counts.easy}</b>
            <span class="ocr-stat-sub">初中 / 高中</span>
          </button>
          <button class="ocr-stat-card tier-mid" type="button" data-jump-tier="mid">
            <span class="ocr-stat-label">进阶词</span>
            <b class="ocr-stat-num">${counts.mid}</b>
            <span class="ocr-stat-sub">四级 / 六级</span>
          </button>
          <button class="ocr-stat-card tier-hard" type="button" data-jump-tier="hard">
            <span class="ocr-stat-label">难词</span>
            <b class="ocr-stat-num">${counts.hard}</b>
            <span class="ocr-stat-sub">考研 / 雅思 / GRE</span>
          </button>
        </div>

        <div class="ocr-result-tabs" role="tablist">
          <button class="ocr-rtab${ocrState.resultTab === 'sentences' ? ' on' : ''}" type="button" data-rtab="sentences">逐字逐句翻译（${ocrState.sentences.length} 句）</button>
          <button class="ocr-rtab${ocrState.resultTab === 'words' ? ' on' : ''}" type="button" data-rtab="words">单词难度分档（${counts.all} 词）</button>
        </div>

        <div class="ocr-result-body">
          ${ocrState.resultTab === 'sentences' ? renderSentencesView() : renderWordsView()}
        </div>
      ` : ''}
    `;

    bindOcrPanelEvents();
  }

  /* ---------------- 事件绑定 ---------------- */
  function bindOcrPanelEvents() {
    const root = $('#ocrRoot');
    if (!root) return;

    // 切换输入模式
    $$('[data-ocr-mode]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        ocrState.inputMode = btn.dataset.ocrMode;
        ocrState.error = '';
        renderOcrPanel();
      });
    });

    // 选择文件 / 拖拽上传
    const fileInput = $('#ocrFileInput');
    const triggerPick = () => fileInput && fileInput.click();
    $('#ocrPickBtn')?.addEventListener('click', triggerPick);
    fileInput?.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) handleImageFile(f);
      e.target.value = '';
    });

    const dz = $('#ocrDropzone');
    if (dz) {
      dz.addEventListener('click', (e) => {
        if (e.target.closest('#ocrDemoBtn2, #ocrPasteClipBtn')) return;
        triggerPick();
      });
      dz.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); triggerPick(); }
      });
      ['dragenter', 'dragover'].forEach((ev) => {
        dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('dragover'); });
      });
      ['dragleave', 'drop'].forEach((ev) => {
        dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('dragover'); });
      });
      dz.addEventListener('drop', (e) => {
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) handleImageFile(f);
      });
    }

    // 文档文件选择 / 拖拽上传
    const docInput = $('#ocrDocInput');
    const triggerDocPick = () => docInput && docInput.click();
    $('#ocrDocPickBtn')?.addEventListener('click', triggerDocPick);
    docInput?.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) handleDocFile(f);
      e.target.value = '';
    });

    const docDz = $('#ocrDocDropzone');
    if (docDz) {
      docDz.addEventListener('click', (e) => {
        if (e.target.closest('#ocrDocDemoBtn, #ocrPasteClipBtn')) return;
        triggerDocPick();
      });
      docDz.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); triggerDocPick(); }
      });
      ['dragenter', 'dragover'].forEach((ev) => {
        docDz.addEventListener(ev, (e) => { e.preventDefault(); docDz.classList.add('dragover'); });
      });
      ['dragleave', 'drop'].forEach((ev) => {
        docDz.addEventListener(ev, (e) => { e.preventDefault(); docDz.classList.remove('dragover'); });
      });
      docDz.addEventListener('drop', (e) => {
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) handleDocFile(f);
      });
    }

    // PDF 页码提取
    $('#ocrPdfExtractBtn')?.addEventListener('click', () => {
      if (!ocrState.docPdf) return;
      const r = ($('#ocrPdfRange')?.value || '').trim() || '1';
      ocrState.docPageRange = r;
      extractPdfRange(ocrState.docPdf, r);
    });
    $('#ocrPdfAllBtn')?.addEventListener('click', () => {
      if (!ocrState.docPdf) return;
      const maxP = Math.min(15, ocrState.docPages || 1);
      ocrState.docPageRange = `1-${maxP}`;
      extractPdfRange(ocrState.docPdf, ocrState.docPageRange);
    });

    // 显式「粘贴剪贴板」按钮（支持读取剪贴板截图，或引导直接 Ctrl+V 粘贴文件）
    $('#ocrPasteClipBtn')?.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
        try {
          const clipItems = await navigator.clipboard.read();
          for (const ci of clipItems) {
            const imgType = ci.types.find((t) => t.startsWith('image/'));
            if (imgType) {
              const blob = await ci.getType(imgType);
              const ext = imgType.split('/')[1] || 'png';
              const f = new File([blob], `剪贴板图片.${ext}`, { type: imgType });
              handleImageFile(f);
              return;
            }
          }
          // 若剪贴板里是纯英文文本，在文本模式或直接分析
          if (navigator.clipboard.readText) {
            const txt = (await navigator.clipboard.readText() || '').trim();
            if (txt && /[A-Za-z]{3,}/.test(txt)) {
              ocrState.inputMode = 'text';
              analyzeText(txt, { autoTranslate: true });
              toast('已粘贴剪贴板中的英文文本并开始翻译');
              return;
            }
          }
          toast(`剪贴板里没有图片；若你复制了本地文件，请直接按 ${IS_MAC ? '⌘V' : 'Ctrl+V'} 粘贴`);
          return;
        } catch (err) {
          // 浏览器限制剪贴板按钮权限时，引导直接 Ctrl+V
        }
      }
      toast(`请直接按键盘 ${IS_MAC ? '⌘V' : 'Ctrl+V'} 粘贴图片或已复制的文件`);
    });

    // 示例图 / 示例文件测试
    const runDemo = () => {
      if (ocrState.inputMode === 'file') {
        runDemoDocFile();
        return;
      }
      ocrState.inputMode = 'image';
      ocrState.imageUrl = createDemoImageDataUrl();
      ocrState.imageName = '示例英文文章.png';
      ocrState.rotation = 0;
      ocrState.error = '';
      runOcrOnCurrentImage();
    };
    $('#ocrDemoBtn')?.addEventListener('click', runDemo);
    $('#ocrDemoBtn2')?.addEventListener('click', (e) => { e.stopPropagation(); runDemo(); });
    $('#ocrDocDemoBtn')?.addEventListener('click', (e) => { e.stopPropagation(); runDemoDocFile(); });

    // 清空重来
    $('#ocrResetBtn')?.addEventListener('click', () => {
      if (ocrState.imageUrl && ocrState.imageUrl.startsWith('blob:')) URL.revokeObjectURL(ocrState.imageUrl);
      ocrState.imageUrl = '';
      ocrState.displayUrl = '';
      ocrState.imgW = 0;
      ocrState.imgH = 0;
      ocrState.boxes = [];
      ocrState.selectedBases = new Set();
      ocrState.activeBoxId = null;
      ocrState.showRawEditor = false;
      ocrState.imageFile = null;
      ocrState.docName = '';
      ocrState.docExt = '';
      ocrState.docSize = 0;
      ocrState.docPages = 0;
      ocrState.docPdf = null;
      ocrState.docNote = '';
      ocrState.rawText = '';
      ocrState.words = [];
      ocrState.sentences = [];
      ocrState.error = '';
      ocrState.activeWordPop = null;
      ocrState.runId += 1;
      renderOcrPanel();
    });

    // 纸面直接点词 / 标亮筛选 / 连续点选 / 拖框批量选词
    $$('[data-bf]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        ocrState.boxFilter = btn.dataset.bf;
        renderOcrPanel();
      });
    });
    $('#ocrMultiSelChk')?.addEventListener('change', (e) => {
      ocrState.multiSelectMode = !!e.target.checked;
      toast(ocrState.multiSelectMode ? '已开启连续点选：直接点纸上的词即可多选' : '已切回单击查译模式（按住拖框仍可多选）');
    });
    $('#ocrToggleRawBtn')?.addEventListener('click', () => {
      ocrState.showRawEditor = !ocrState.showRawEditor;
      renderOcrPanel();
    });
    $('#ocrPaperPopClose')?.addEventListener('click', () => {
      ocrState.activeBoxId = null;
      renderOcrPanel();
    });
    $('#ocrToggleSelectActive')?.addEventListener('click', (e) => {
      const base = e.currentTarget.dataset.base;
      if (!base) return;
      if (ocrState.selectedBases.has(base)) ocrState.selectedBases.delete(base);
      else ocrState.selectedBases.add(base);
      renderOcrPanel();
    });
    $$('[data-sel-inspect]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        const base = btn.dataset.selInspect;
        const hit = ocrState.boxes.find((b) => b.base === base);
        if (hit) {
          ocrState.activeBoxId = hit.id;
          renderOcrPanel();
        }
      });
    });
    $$('[data-sel-rm]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        ocrState.selectedBases.delete(btn.dataset.selRm);
        renderOcrPanel();
      });
    });
    $('#ocrPaperSelClear')?.addEventListener('click', () => {
      ocrState.selectedBases = new Set();
      renderOcrPanel();
    });
    $('#ocrPaperSelSave')?.addEventListener('click', () => {
      const arr = Array.from(ocrState.selectedBases);
      let added = 0;
      for (const base of arr) {
        const w = ocrState.words.find((x) => x.base === base) || resolveWord(base);
        if (w && w.inDict && !findEntryByText(base)) {
          if (addWordToBook(base, ['纸面选词', TIER_META[w.tier].label])) added += 1;
        }
      }
      updateBadges();
      renderOcrPanel();
      toast(added ? `已将纸面选中的 ${added} 个词收进生词本` : '所选词典词汇已全部在生词本中');
    });
    $('#ocrPaperSelToBook')?.addEventListener('click', () => {
      const arr = Array.from(ocrState.selectedBases);
      if (!arr.length) return;
      const lines = arr.map((base) => {
        const w = ocrState.words.find((x) => x.base === base) || resolveWord(base);
        const zh = w && w.senses.length ? sensesToZh(w.senses.slice(0, 2)) : '';
        return zh ? `${base}\t${zh}` : base;
      });
      openImportBookModal('纸面圈选词库', lines.join('\n'));
    });

    // 纸面画布：单击点词 + 按住鼠标拖框批量选词
    const paperCanvas = $('#ocrPaperCanvas');
    const marqueeEl = $('#ocrMarquee');
    if (paperCanvas && ocrState.boxes.length) {
      let dragging = false;
      let moved = false;
      let startX = 0;
      let startY = 0;

      paperCanvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const rect = paperCanvas.getBoundingClientRect();
        dragging = true;
        moved = false;
        startX = e.clientX - rect.left;
        startY = e.clientY - rect.top;

        const onMove = (ev) => {
          if (!dragging || !marqueeEl) return;
          const r = paperCanvas.getBoundingClientRect();
          const curX = Math.max(0, Math.min(r.width, ev.clientX - r.left));
          const curY = Math.max(0, Math.min(r.height, ev.clientY - r.top));
          if (!moved && Math.hypot(curX - startX, curY - startY) > 7) {
            moved = true;
            marqueeEl.hidden = false;
          }
          if (moved) {
            marqueeEl.style.left = Math.min(startX, curX) + 'px';
            marqueeEl.style.top = Math.min(startY, curY) + 'px';
            marqueeEl.style.width = Math.abs(curX - startX) + 'px';
            marqueeEl.style.height = Math.abs(curY - startY) + 'px';
          }
        };

        const onUp = (ev) => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          if (!dragging) return;
          dragging = false;
          if (moved && marqueeEl) {
            const r = paperCanvas.getBoundingClientRect();
            const curX = Math.max(0, Math.min(r.width, ev.clientX - r.left));
            const curY = Math.max(0, Math.min(r.height, ev.clientY - r.top));
            const x1 = (Math.min(startX, curX) / r.width) * 100;
            const y1 = (Math.min(startY, curY) / r.height) * 100;
            const x2 = (Math.max(startX, curX) / r.width) * 100;
            const y2 = (Math.max(startY, curY) / r.height) * 100;
            marqueeEl.hidden = true;

            let count = 0;
            for (const b of ocrState.boxes) {
              if (b.isStop && ocrState.hideStop) continue;
              const bx2 = b.x + b.w;
              const by2 = b.y + b.h;
              const intersects = !(bx2 < x1 || b.x > x2 || by2 < y1 || b.y > y2);
              if (intersects) {
                ocrState.selectedBases.add(b.base);
                count += 1;
              }
            }
            if (count > 0) {
              toast(`已框选 ${count} 处单词（共选中 ${ocrState.selectedBases.size} 个不同单词）`);
              renderOcrPanel();
            }
            return;
          }
          if (marqueeEl) marqueeEl.hidden = true;
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });

      $$('.ocr-bbox', paperCanvas).forEach((btn) => {
        btn.addEventListener('click', (e) => {
          if (moved) return;
          e.stopPropagation();
          const id = Number(btn.dataset.boxId);
          const base = btn.dataset.boxBase;
          if (ocrState.multiSelectMode) {
            if (ocrState.selectedBases.has(base)) ocrState.selectedBases.delete(base);
            else ocrState.selectedBases.add(base);
            ocrState.activeBoxId = id;
          } else {
            ocrState.activeBoxId = (ocrState.activeBoxId === id) ? null : id;
          }
          renderOcrPanel();
        });
      });
    }

    // 图片工具
    $('#ocrRotateBtn')?.addEventListener('click', () => {
      ocrState.rotation = (ocrState.rotation + 90) % 360;
      renderOcrPanel();
    });
    $('#ocrEnhanceChk')?.addEventListener('change', (e) => {
      ocrState.enhance = !!e.target.checked;
    });
    $('#ocrRerunBtn')?.addEventListener('click', () => runOcrOnCurrentImage());
    $('#ocrReanalyzeBtn')?.addEventListener('click', () => {
      const val = $('#ocrRawTextarea')?.value || '';
      if (!val.trim()) { toast('请先输入或识别英文内容'); return; }
      analyzeText(val, { autoTranslate: true });
      toast('已重新分级并更新翻译');
    });

    // 纯文本粘贴分析
    $('#ocrAnalyzeTextBtn')?.addEventListener('click', () => {
      const val = $('#ocrPasteTextarea')?.value || '';
      if (!val.trim() || !/[A-Za-z]{2,}/.test(val)) {
        toast('请粘贴包含英文单词或句子的文本');
        return;
      }
      analyzeText(val, { autoTranslate: true });
    });

    // 顶部统计卡快捷跳转
    $$('[data-jump-tab]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        ocrState.resultTab = btn.dataset.jumpTab;
        renderOcrPanel();
      });
    });
    $$('[data-jump-tier]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        ocrState.resultTab = 'words';
        ocrState.tierFilter = btn.dataset.jumpTier;
        renderOcrPanel();
      });
    });

    // 结果大标签切换
    $$('[data-rtab]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        ocrState.resultTab = btn.dataset.rtab;
        renderOcrPanel();
      });
    });

    // 逐句视图控制
    $('#ocrToggleGloss')?.addEventListener('change', (e) => {
      ocrState.showGloss = !!e.target.checked;
      renderOcrPanel();
    });
    $('#ocrToggleColor')?.addEventListener('change', (e) => {
      ocrState.colorByTier = !!e.target.checked;
      renderOcrPanel();
    });
    $('#ocrRetranslateAll')?.addEventListener('click', () => translateAllSentences(true));
    $('#ocrCopyBilingual')?.addEventListener('click', copyBilingualText);
    $('#ocrExportMd')?.addEventListener('click', exportMarkdownNotes);

    // 句内单词点击 -> 弹出详情卡
    $$('.ocr-tok', root).forEach((el) => {
      el.addEventListener('click', () => {
        const sid = Number(el.dataset.sid);
        const raw = el.dataset.raw;
        const base = el.dataset.base;
        if (ocrState.activeWordPop && ocrState.activeWordPop.sentId === sid && ocrState.activeWordPop.base === base) {
          ocrState.activeWordPop = null;
        } else {
          ocrState.activeWordPop = { sentId: sid, raw, base };
        }
        renderOcrPanel();
      });
    });
    $$('[data-wp-close]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        ocrState.activeWordPop = null;
        renderOcrPanel();
      });
    });

    // 句子操作：朗读 / 复制 / 收藏 / 重译
    $$('[data-sent-speak]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = ocrState.sentences.find((x) => x.id === Number(btn.dataset.sentSpeak));
        if (s) speak(s.en);
      });
    });
    $$('[data-sent-copy]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = ocrState.sentences.find((x) => x.id === Number(btn.dataset.sentCopy));
        if (!s) return;
        const txt = s.zh ? `${s.en}\n${s.zh}` : s.en;
        navigator.clipboard?.writeText(txt).then(() => toast('已复制本句双语'));
      });
    });
    $$('[data-sent-save]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = ocrState.sentences.find((x) => x.id === Number(btn.dataset.sentSave));
        if (s) saveSentenceToBook(s);
      });
    });
    $$('[data-sent-retry]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = ocrState.sentences.find((x) => x.id === Number(btn.dataset.sentRetry));
        if (!s) return;
        sentTransCache.delete(s.en);
        s.zh = '';
        translateOneSentence(s, ocrState.runId);
      });
    });

    // 词表视图筛选
    $$('[data-tier]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        ocrState.tierFilter = btn.dataset.tier;
        renderOcrPanel();
      });
    });
    $('#ocrHideStop')?.addEventListener('change', (e) => {
      ocrState.hideStop = !!e.target.checked;
      renderOcrPanel();
    });
    $('#ocrWordSort')?.addEventListener('change', (e) => {
      ocrState.wordSort = e.target.value;
      renderOcrPanel();
    });
    $('#ocrWordSearch')?.addEventListener('input', (e) => {
      ocrState.wordSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderOcrPanel();
      const inp = $('#ocrWordSearch');
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    });
    $('#ocrBatchSave')?.addEventListener('click', batchSaveFilteredWords);
    $('#ocrToCustomBook')?.addEventListener('click', exportFilteredToCustomBook);

    // 单词操作：朗读 / 收藏 / 跳转查词 / 超纲词在线翻译
    $$('[data-ocr-speak]', root).forEach((btn) => {
      btn.addEventListener('click', () => speak(btn.dataset.ocrSpeak));
    });
    $$('[data-ocr-save]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = btn.dataset.ocrSave;
        const tier = btn.dataset.ocrTier;
        const tags = ['识图识词'];
        if (tier && TIER_META[tier]) tags.push(TIER_META[tier].label);
        if (addWordToBook(w, tags)) {
          updateBadges();
          renderOcrPanel();
        }
      });
    });
    $$('[data-ocr-lookup]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = btn.dataset.ocrLookup;
        switchTab('lookup');
        const qi = $('#q');
        if (qi) qi.value = w;
        doLookup(w);
      });
    });
    $$('[data-ocr-online]', root).forEach((btn) => {
      btn.addEventListener('click', async () => {
        const base = btn.dataset.ocrOnline;
        const target = ocrState.words.find((x) => x.base === base);
        if (!target) return;
        btn.disabled = true;
        btn.textContent = '翻译中…';
        try {
          const res = await fetchTranslate(base, 'en|zh-CN');
          target.onlineZh = (res && res.text) ? res.text : '未查到';
          if (target.onlineZh && !target.shortGloss) {
            target.shortGloss = target.onlineZh.slice(0, 6);
          }
        } catch (e) {
          target.onlineZh = '在线查询失败';
        }
        renderOcrPanel();
      });
    });
  }

  function routeDroppedOrPastedFile(file) {
    if (!file) return;
    if (ui.tab !== 'ocr') switchTab('ocr');
    const ext = ((file.name || '').split('.').pop() || '').toLowerCase();
    if (file.type && file.type.startsWith('image/')) {
      handleImageFile(file);
    } else if (['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'].includes(ext)) {
      handleImageFile(file);
    } else {
      handleDocFile(file);
    }
  }

  // 全局粘贴支持：在「识图·文件」或「查词」页按 Ctrl+V / ⌘V 可直接粘贴截图或从资源管理器复制的任意图片/文件
  document.addEventListener('paste', (e) => {
    const dt = e.clipboardData;
    if (!dt) return;

    // 1) 优先检测粘贴的文件（支持资源管理器 Ctrl+C 复制的图片 / PDF / DOCX / TXT / SRT 等）
    if (dt.files && dt.files.length > 0) {
      const f = dt.files[0];
      if (f) {
        e.preventDefault();
        routeDroppedOrPastedFile(f);
        return;
      }
    }

    // 2) 检测剪贴板 items 里的图片或文件（如微信/QQ/系统截图）
    const items = dt.items;
    if (items && items.length) {
      for (const item of items) {
        if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f) {
            e.preventDefault();
            routeDroppedOrPastedFile(f);
            return;
          }
        }
      }
    }
  });

  // 全页面拖拽上传浮层：无论当前在哪个标签页、是否已有识别结果，拖入图片或文档都能直接松手识别
  let dragDepth = 0;
  function getGlobalDropOverlay() {
    let ov = $('#ocrGlobalDrop');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'ocrGlobalDrop';
      ov.className = 'ocr-global-drop';
      ov.hidden = true;
      ov.innerHTML = `<div class="ocr-gd-card">
        <div class="ocr-gd-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="42" height="42" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        </div>
        <div class="ocr-gd-title">松开鼠标，立即识别并逐字逐句翻译</div>
        <div class="ocr-gd-sub">自动识别图片（JPG / PNG / WebP）与文件（PDF / Word / TXT / Markdown / SRT 字幕 / HTML）</div>
      </div>`;
      document.body.appendChild(ov);
    }
    return ov;
  }

  function hasDraggedFiles(e) {
    const types = e.dataTransfer && e.dataTransfer.types;
    if (!types) return false;
    return Array.from(types).includes('Files');
  }

  window.addEventListener('dragenter', (e) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    dragDepth += 1;
    getGlobalDropOverlay().hidden = false;
  });

  window.addEventListener('dragover', (e) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  });

  window.addEventListener('dragleave', (e) => {
    if (!hasDraggedFiles(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) getGlobalDropOverlay().hidden = true;
  });

  window.addEventListener('drop', (e) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    getGlobalDropOverlay().hidden = true;
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) routeDroppedOrPastedFile(f);
  });

  window.renderOcrPanel = renderOcrPanel;
})();
