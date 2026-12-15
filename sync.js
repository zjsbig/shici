/* 拾词 · 离线二维码与跨设备同步引擎 (sync.js)
 * 1) 纯前端 ISO/IEC 18004 二维码生成（Byte 模式，Version 1-40，EC L/M，8 掩码最优评估）
 * 2) 紧凑压缩编解码（deflate-raw + Base64URL），大幅缩减二维码密度
 * 3) 智能无损双向合并（生词本、背单词进度、自定义词库合并去重，不覆盖丢失）
 */
(function (global) {
  'use strict';

  /* ==================== 1. 轻量标准二维码生成器 (ISO 18004) ==================== */
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    return a && b ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0;
  }

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecLen) {
    const gen = rsGenerator(ecLen);
    const rem = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecLen - 1] = 0;
      if (factor) {
        for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return rem;
  }

  // EC Block specs: [ecCodewordsPerBlock, numBlocks] for EC level L (0) and M (1), Versions 1..40
  const EC_CODEWORDS_PER_BLOCK = {
    L: [0, 7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],
    M: [0,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28],
  };
  const NUM_EC_BLOCKS = {
    L: [0, 1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25],
    M: [0, 1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49],
  };

  function getAlignmentCoords(ver) {
    if (ver === 1) return [];
    const num = Math.floor(ver / 7) + 2;
    const size = ver * 4 + 17;
    const step = ver === 32 ? 26 : Math.ceil((size - 13) / (num * 2 - 2)) * 2;
    const coords = [6];
    for (let pos = size - 7; coords.length < num; pos -= step) coords.splice(1, 0, pos);
    return coords;
  }

  function getNumRawDataModules(ver) {
    let res = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      const nAlign = Math.floor(ver / 7) + 2;
      res -= (25 * nAlign - 10) * nAlign - 55;
      if (ver >= 7) res -= 36;
    }
    return res;
  }

  function getNumDataCodewords(ver, level) {
    return Math.floor(getNumRawDataModules(ver) / 8) - EC_CODEWORDS_PER_BLOCK[level][ver] * NUM_EC_BLOCKS[level][ver];
  }

  function encodeQR(text, preferredLevel) {
    const bytes = new TextEncoder().encode(String(text || ''));
    const level = preferredLevel || (bytes.length <= 700 ? 'M' : 'L');

    // Pick minimum version that fits bytes in Byte mode
    let ver = 0;
    for (let v = 1; v <= 40; v++) {
      const ccBits = v <= 9 ? 8 : 16;
      const capBits = getNumDataCodewords(v, level) * 8;
      if (4 + ccBits + bytes.length * 8 <= capBits) { ver = v; break; }
    }
    if (!ver) return null; // Too large even for Version 40

    const totalDataCw = getNumDataCodewords(ver, level);
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    // Byte mode indicator (0100) + length + payload
    pushBits(0b0100, 4);
    pushBits(bytes.length, ver <= 9 ? 8 : 16);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    // Terminator + byte alignment + pad codewords
    const capBits = totalDataCw * 8;
    pushBits(0, Math.min(4, capBits - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);
    const dataCw = new Uint8Array(totalDataCw);
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataCw[i >>> 3] = b;
    }
    const padBytes = [0xec, 0x11];
    for (let i = bits.length >>> 3, p = 0; i < totalDataCw; i++, p ^= 1) dataCw[i] = padBytes[p];

    // Split into blocks + compute Reed-Solomon EC + interleave
    const numBlocks = NUM_EC_BLOCKS[level][ver];
    const ecLen = EC_CODEWORDS_PER_BLOCK[level][ver];
    const totalCw = Math.floor(getNumRawDataModules(ver) / 8);
    const numShortBlocks = numBlocks - (totalCw % numBlocks);
    const shortBlockLen = Math.floor(totalCw / numBlocks);

    const blocks = [];
    let k = 0;
    for (let i = 0; i < numBlocks; i++) {
      const datLen = shortBlockLen - ecLen + (i < numShortBlocks ? 0 : 1);
      const dat = dataCw.subarray(k, k + datLen);
      k += datLen;
      const ecc = rsRemainder(dat, ecLen);
      blocks.push({ dat, ecc });
    }

    const finalCw = [];
    const maxDatLen = shortBlockLen - ecLen + (numShortBlocks < numBlocks ? 1 : 0);
    for (let i = 0; i < maxDatLen; i++) {
      for (let j = 0; j < numBlocks; j++) {
        if (i < blocks[j].dat.length) finalCw.push(blocks[j].dat[i]);
      }
    }
    for (let i = 0; i < ecLen; i++) {
      for (let j = 0; j < numBlocks; j++) finalCw.push(blocks[j].ecc[i]);
    }

    // Build matrix
    const size = ver * 4 + 17;
    const modules = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (x, y, dark) => {
      if (x < 0 || y < 0 || x >= size || y >= size) return;
      modules[y][x] = dark ? 1 : 0;
      isFunc[y][x] = 1;
    };

    // Timing patterns
    for (let i = 0; i < size; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Finder patterns + separators
    const drawFinder = (cx, cy) => {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFunc(cx + dx, cy + dy, dist !== 2 && dist !== 4);
        }
      }
    };
    drawFinder(3, 3);
    drawFinder(size - 4, 3);
    drawFinder(3, size - 4);

    // Alignment patterns
    const align = getAlignmentCoords(ver);
    for (let i = 0; i < align.length; i++) {
      for (let j = 0; j < align.length; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) continue;
        const cx = align[i], cy = align[j];
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            setFunc(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
          }
        }
      }
    }

    // Reserve format bits + dark module
    const drawFormat = (mask) => {
      const eclBits = level === 'L' ? 1 : 0; // L=01, M=00
      const data = (eclBits << 3) | mask;
      let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const fmt = ((data << 10) | rem) ^ 0x5412;
      for (let i = 0; i <= 5; i++) setFunc(8, i, ((fmt >>> i) & 1) !== 0);
      setFunc(8, 7, ((fmt >>> 6) & 1) !== 0);
      setFunc(8, 8, ((fmt >>> 7) & 1) !== 0);
      setFunc(7, 8, ((fmt >>> 8) & 1) !== 0);
      for (let i = 9; i < 15; i++) setFunc(14 - i, 8, ((fmt >>> i) & 1) !== 0);
      for (let i = 0; i < 8; i++) setFunc(size - 1 - i, 8, ((fmt >>> i) & 1) !== 0);
      for (let i = 8; i < 15; i++) setFunc(8, size - 15 + i, ((fmt >>> i) & 1) !== 0);
      setFunc(8, size - 8, true);
    };
    drawFormat(0);

    // Version info for ver >= 7
    if (ver >= 7) {
      let rem = ver;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const vbits = (ver << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const dark = ((vbits >>> i) & 1) !== 0;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunc(a, b, dark);
        setFunc(b, a, dark);
      }
    }

    // Place data codewords in zigzag order
    let bitIdx = 0;
    const totalBits = finalCw.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!isFunc[y][x] && bitIdx < totalBits) {
            modules[y][x] = (finalCw[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
        }
      }
    }

    // Evaluate all 8 masks and pick lowest penalty
    const applyMask = (mask) => {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (isFunc[y][x]) continue;
          let inv = false;
          switch (mask) {
            case 0: inv = (x + y) % 2 === 0; break;
            case 1: inv = y % 2 === 0; break;
            case 2: inv = x % 3 === 0; break;
            case 3: inv = (x + y) % 3 === 0; break;
            case 4: inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
            case 5: inv = ((x * y) % 2) + ((x * y) % 3) === 0; break;
            case 6: inv = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0; break;
            case 7: inv = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0; break;
          }
          if (inv) modules[y][x] ^= 1;
        }
      }
    };

    const penaltyScore = () => {
      let pen = 0;
      // Rule 1: adjacent runs >= 5
      for (let y = 0; y < size; y++) {
        let runColor = modules[y][0], runLen = 1;
        for (let x = 1; x < size; x++) {
          if (modules[y][x] === runColor) { runLen++; }
          else { if (runLen >= 5) pen += runLen - 2; runColor = modules[y][x]; runLen = 1; }
        }
        if (runLen >= 5) pen += runLen - 2;
      }
      for (let x = 0; x < size; x++) {
        let runColor = modules[0][x], runLen = 1;
        for (let y = 1; y < size; y++) {
          if (modules[y][x] === runColor) { runLen++; }
          else { if (runLen >= 5) pen += runLen - 2; runColor = modules[y][x]; runLen = 1; }
        }
        if (runLen >= 5) pen += runLen - 2;
      }
      // Rule 2: 2x2 blocks
      for (let y = 0; y < size - 1; y++) {
        for (let x = 0; x < size - 1; x++) {
          const c = modules[y][x];
          if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) pen += 3;
        }
      }
      // Rule 4: dark ratio balance
      let dark = 0;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) dark += modules[y][x];
      const pct = Math.abs(Math.round((dark * 100) / (size * size)) - 50);
      pen += Math.floor(pct / 5) * 10;
      return pen;
    };

    let bestMask = 0;
    let bestPen = Infinity;
    for (let m = 0; m < 8; m++) {
      applyMask(m);
      drawFormat(m);
      const p = penaltyScore();
      if (p < bestPen) { bestPen = p; bestMask = m; }
      applyMask(m); // revert
    }
    applyMask(bestMask);
    drawFormat(bestMask);

    return { version: ver, level, size, modules, byteLength: bytes.length };
  }

  function renderQRToCanvas(canvas, text, opts = {}) {
    const qr = encodeQR(text, opts.level);
    if (!qr) return null;
    const quiet = opts.quiet ?? 4;
    const total = qr.size + quiet * 2;
    const targetPx = opts.size || 280;
    const scale = Math.max(2, Math.floor((targetPx * (global.devicePixelRatio || 1)) / total));
    const dim = total * scale;
    canvas.width = dim;
    canvas.height = dim;
    canvas.style.width = targetPx + 'px';
    canvas.style.height = targetPx + 'px';
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = opts.bg || '#ffffff';
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = opts.fg || '#1d1a14';
    for (let y = 0; y < qr.size; y++) {
      for (let x = 0; x < qr.size; x++) {
        if (qr.modules[y][x]) {
          ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
        }
      }
    }
    return qr;
  }

  /* ==================== 2. 紧凑压缩编解码 ==================== */
  function bytesToB64Url(bytes) {
    let bin = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function b64UrlToBytes(str) {
    const pad = str.replace(/-/g, '+').replace(/_/g, '/');
    const padded = pad + '='.repeat((4 - (pad.length % 4)) % 4);
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function compressBytes(bytes) {
    if (typeof CompressionStream === 'undefined') return { mode: 'j1', data: bytes };
    const cs = new CompressionStream('deflate-raw');
    const w = cs.writable.getWriter();
    w.write(bytes);
    w.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return { mode: 'z1', data: new Uint8Array(buf) };
  }

  async function decompressBytes(mode, bytes) {
    if (mode === 'j1') return bytes;
    if (typeof DecompressionStream === 'undefined') throw new Error('当前浏览器不支持解压同步数据，请升级浏览器或使用 JSON 备份');
    const ds = new DecompressionStream('deflate-raw');
    const w = ds.writable.getWriter();
    w.write(bytes);
    w.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  }

  const ST_TO_CODE = { new: 0, learning: 1, known: 2 };
  const CODE_TO_ST = ['new', 'learning', 'known'];

  function hasLocalDict(word) {
    const d = global.DICT || {};
    return !!d[String(word || '').trim().toLowerCase()];
  }

  function packState(state, opts = {}) {
    const incBook = opts.entries !== false;
    const incStudy = opts.study !== false;
    const incCustom = opts.customBooks !== false;
    const recentDays = Number(opts.recentDays) || 0;
    const cutoff = recentDays > 0 ? Date.now() - recentDays * 86400000 : 0;

    const payload = { v: 2 };
    if (state.profile && state.profile.name) payload.n = state.profile.name;
    if (state.exam && state.exam.date) payload.x = [state.exam.name || '', state.exam.date];
    if (state.achievements && state.achievements.length) payload.a = state.achievements;

    if (incBook && Array.isArray(state.entries)) {
      const list = cutoff
        ? state.entries.filter((e) => (e.createdAt || 0) >= cutoff || (e.lastReview || 0) >= cutoff)
        : state.entries;
      payload.e = list.map((e) => {
        const isSent = e.type === 'sentence';
        const inLocal = !isSent && hasLocalDict(e.text);
        // [text, zhIfNeeded, note, tags, flags(star|sent*2), statusCode, stage, reviews, nextMin, createdMin, lastMin]
        const row = [
          e.text,
          inLocal ? '' : (e.zh || ''),
          e.note || '',
          (e.tags && e.tags.length) ? e.tags : 0,
          (e.starred ? 1 : 0) | (isSent ? 2 : 0),
          ST_TO_CODE[e.status] || 0,
          e.stage || 0,
          e.reviews || 0,
          Math.round((e.nextReview || 0) / 60000),
          Math.round((e.createdAt || 0) / 60000),
          Math.round((e.lastReview || 0) / 60000),
        ];
        // Trim trailing zeros/empty strings for compactness
        while (row.length > 1 && (row[row.length - 1] === 0 || row[row.length - 1] === '')) row.pop();
        return row;
      });
    }

    if (incStudy && state.study) {
      const st = state.study;
      const wMap = {};
      for (const [w, r] of Object.entries(st.words || {})) {
        if (cutoff && (r.last || 0) < cutoff) continue;
        // [stage, nextMin, lastMin, bad, book]
        const arr = [r.stage || 0, Math.round((r.next || 0) / 60000), Math.round((r.last || 0) / 60000), r.bad || 0];
        if (r.book && r.book !== st.book) arr.push(r.book);
        wMap[w] = arr;
      }
      const log = {};
      for (const [day, l] of Object.entries(st.log || {})) {
        if (!l) continue;
        const arr = [l.new || 0, l.review || 0, l.quiz || 0];
        if (arr[0] || arr[1] || arr[2]) log[day] = arr;
      }
      payload.s = {
        b: st.book,
        o: st.order === 'random' ? 1 : 0,
        g: st.goal || 20,
        q: [st.quiz?.total || 0, st.quiz?.correct || 0],
        w: wMap,
        l: log,
      };
    }

    if (incCustom && Array.isArray(state.customBooks) && state.customBooks.length) {
      payload.c = state.customBooks.map((b) => [
        b.id,
        b.name,
        b.items.map((it) => {
          const inLocal = hasLocalDict(it.w);
          if (inLocal && !it.zh && !it.ph) return it.w;
          if (!it.ph) return it.zh ? [it.w, it.zh] : it.w;
          return [it.w, it.zh || '', it.ph];
        }),
      ]);
    }

    return payload;
  }

  async function encodeStateToken(state, opts = {}) {
    const packed = packState(state, opts);
    const jsonBytes = new TextEncoder().encode(JSON.stringify(packed));
    const { mode, data } = await compressBytes(jsonBytes);
    const token = mode + bytesToB64Url(data);
    return { token, packed, rawBytes: jsonBytes.length, compressedBytes: data.length };
  }

  function extractTokenFromInput(input) {
    let s = String(input || '').trim();
    if (!s) return '';
    // Match #sync=... in URL
    const hashMatch = s.match(/[#&?]sync=([A-Za-z0-9\-_]+)/);
    if (hashMatch) return hashMatch[1];
    // Match SHICI-SYNC:... prefix
    s = s.replace(/^SHICI-SYNC:\s*/i, '').trim();
    if (/^(z1|j1)[A-Za-z0-9\-_]+$/.test(s)) return s;
    return '';
  }

  async function decodeStateToken(input) {
    const token = extractTokenFromInput(input);
    if (!token || token.length < 6) throw new Error('无效的同步码或链接');
    const mode = token.slice(0, 2);
    if (mode !== 'z1' && mode !== 'j1') throw new Error('不支持的同步码版本');
    const bytes = b64UrlToBytes(token.slice(2));
    const raw = await decompressBytes(mode, bytes);
    const obj = JSON.parse(new TextDecoder().decode(raw));
    if (!obj || obj.v !== 2) throw new Error('同步数据格式不正确');
    return obj;
  }

  function inspectIncoming(payload, state) {
    const existingEntries = new Set((state.entries || []).map((e) => e.text.trim().toLowerCase()));
    const incEntries = Array.isArray(payload.e) ? payload.e : [];
    let newEntries = 0;
    for (const row of incEntries) {
      const txt = String(row[0] || '').trim().toLowerCase();
      if (txt && !existingEntries.has(txt)) newEntries++;
    }
    const incStudyWords = payload.s && payload.s.w ? Object.keys(payload.s.w).length : 0;
    const incCustom = Array.isArray(payload.c) ? payload.c.length : 0;
    return {
      fromName: payload.n || '',
      totalEntries: incEntries.length,
      newEntries,
      studyWords: incStudyWords,
      customBooks: incCustom,
    };
  }

  function mergeIncoming(payload, state, helpers) {
    const { getLocal, sensesToZh, normalizeEntry, uid } = helpers;
    let addedEntries = 0;
    let updatedEntries = 0;
    let mergedStudy = 0;
    let mergedBooks = 0;

    // 1. Merge entries (生词本)
    if (Array.isArray(payload.e)) {
      const byKey = new Map(state.entries.map((e) => [e.text.trim().toLowerCase(), e]));
      for (const row of payload.e) {
        const text = String(row[0] || '').trim();
        if (!text) continue;
        const zhRaw = String(row[1] || '');
        const note = String(row[2] || '');
        const tags = Array.isArray(row[3]) ? row[3].map(String) : [];
        const flags = Number(row[4]) || 0;
        const starred = !!(flags & 1);
        const isSent = !!(flags & 2);
        const status = CODE_TO_ST[Number(row[5]) || 0] || 'new';
        const stage = Number(row[6]) || 0;
        const reviews = Number(row[7]) || 0;
        const nextReview = (Number(row[8]) || 0) * 60000 || Date.now();
        const createdAt = (Number(row[9]) || 0) * 60000 || Date.now();
        const lastReview = (Number(row[10]) || 0) * 60000;

        const key = text.toLowerCase();
        const cur = byKey.get(key);
        if (cur) {
          let changed = false;
          if (starred && !cur.starred) { cur.starred = true; changed = true; }
          if (note && !cur.note) { cur.note = note; changed = true; }
          else if (note && cur.note && !cur.note.includes(note)) { cur.note = (cur.note + ' / ' + note).slice(0, 400); changed = true; }
          if (tags.length) {
            const set = new Set([...(cur.tags || []), ...tags]);
            if (set.size > (cur.tags || []).length) { cur.tags = [...set].slice(0, 12); changed = true; }
          }
          if (lastReview > (cur.lastReview || 0) || stage > (cur.stage || 0)) {
            cur.stage = Math.max(cur.stage || 0, stage);
            cur.reviews = Math.max(cur.reviews || 0, reviews);
            cur.lastReview = Math.max(cur.lastReview || 0, lastReview);
            cur.nextReview = Math.max(cur.nextReview || 0, nextReview);
            if (ST_TO_CODE[status] > ST_TO_CODE[cur.status || 'new']) cur.status = status;
            changed = true;
          }
          if (changed) updatedEntries++;
        } else {
          const local = !isSent ? getLocal(text) : null;
          const senses = local && local.senses.length
            ? local.senses.slice(0, 3).map((s) => ({ pos: s.pos || '', m: s.m || '' }))
            : (zhRaw ? [{ pos: '', m: zhRaw }] : []);
          const entry = normalizeEntry({
            id: uid(),
            type: isSent ? 'sentence' : 'word',
            text,
            zh: zhRaw || sensesToZh(senses),
            senses,
            phonetic: (local && local.phonetic) || '',
            exams: (local && local.tags) || [],
            exam: (local && local.tags && local.tags[0]) || '',
            forms: (local && local.forms) || [],
            note,
            tags,
            starred,
            status,
            stage,
            reviews,
            nextReview,
            createdAt,
            lastReview,
          });
          state.entries.unshift(entry);
          byKey.set(key, entry);
          addedEntries++;
        }
      }
      state.entries.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }

    // 2. Merge study progress (背单词)
    if (payload.s && typeof payload.s === 'object') {
      const inc = payload.s;
      const st = state.study;
      if (inc.w && typeof inc.w === 'object') {
        for (const [w, arr] of Object.entries(inc.w)) {
          const stage = Number(arr[0]) || 0;
          const next = (Number(arr[1]) || 0) * 60000;
          const last = (Number(arr[2]) || 0) * 60000;
          const bad = Number(arr[3]) || 0;
          const book = arr[4] || inc.b || st.book;
          const cur = st.words[w];
          if (!cur || last > (cur.last || 0) || stage > (cur.stage || 0)) {
            st.words[w] = {
              stage: cur ? Math.max(cur.stage || 0, stage) : stage,
              next: cur && last <= (cur.last || 0) ? cur.next : next,
              last: cur ? Math.max(cur.last || 0, last) : last,
              bad: cur ? Math.max(cur.bad || 0, bad) : bad,
              book,
            };
            mergedStudy++;
          }
        }
      }
      if (inc.l && typeof inc.l === 'object') {
        for (const [day, arr] of Object.entries(inc.l)) {
          const cur = st.log[day] || { new: 0, review: 0, quiz: 0 };
          st.log[day] = {
            new: Math.max(cur.new || 0, Number(arr[0]) || 0),
            review: Math.max(cur.review || 0, Number(arr[1]) || 0),
            quiz: Math.max(cur.quiz || 0, Number(arr[2]) || 0),
          };
        }
      }
      if (Array.isArray(inc.q)) {
        st.quiz.total = Math.max(st.quiz.total || 0, Number(inc.q[0]) || 0);
        st.quiz.correct = Math.max(st.quiz.correct || 0, Number(inc.q[1]) || 0);
      }
    }

    // 3. Merge custom wordbooks (自定义词库)
    if (Array.isArray(payload.c)) {
      state.customBooks = state.customBooks || [];
      for (const row of payload.c) {
        const id = String(row[0] || ('cb_' + uid()));
        const name = String(row[1] || '同步词库').slice(0, 28);
        const rawItems = Array.isArray(row[2]) ? row[2] : [];
        const items = rawItems.map((it) => {
          if (typeof it === 'string') return { w: it, zh: '', ph: '' };
          return { w: String(it[0] || ''), zh: String(it[1] || ''), ph: String(it[2] || '') };
        }).filter((it) => it.w);
        if (!items.length) continue;

        const existing = state.customBooks.find((b) => b.id === id || b.name === name);
        if (existing) {
          const seen = new Set(existing.items.map((x) => x.w.toLowerCase()));
          let added = 0;
          for (const it of items) {
            if (!seen.has(it.w.toLowerCase())) {
              existing.items.push(it);
              seen.add(it.w.toLowerCase());
              added++;
            }
          }
          if (added) mergedBooks++;
        } else {
          state.customBooks.unshift({ id, name, createdAt: Date.now(), items });
          mergedBooks++;
        }
      }
    }

    // 4. Merge exam / achievements / profile name
    if (Array.isArray(payload.x) && payload.x[1] && (!state.exam || !state.exam.date)) {
      state.exam = { name: String(payload.x[0] || ''), date: String(payload.x[1] || '') };
    }
    if (Array.isArray(payload.a) && payload.a.length) {
      state.achievements = [...new Set([...(state.achievements || []), ...payload.a])];
    }
    if (payload.n && state.profile && !state.profile.name) {
      state.profile.name = String(payload.n).slice(0, 20);
    }

    return { addedEntries, updatedEntries, mergedStudy, mergedBooks };
  }

  global.ShiciSync = {
    encodeQR,
    renderQRToCanvas,
    encodeStateToken,
    decodeStateToken,
    extractTokenFromInput,
    inspectIncoming,
    mergeIncoming,
  };
})(window);
