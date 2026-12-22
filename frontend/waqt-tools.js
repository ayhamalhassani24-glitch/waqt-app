// Waqt Study Tools: Smart Recovery, AI Exam Coach, Upload & Understand, Voice + File
// Talks to /api/ask directly (the main app's helpers are block-scoped and unreachable).
(function () {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const token = () => { try { return localStorage.getItem('waqtSession'); } catch { return null; } };
  const plan = () => { try { return JSON.parse(localStorage.getItem('waqt')); } catch { return null; } };
  const _t = k => window.WAQT_I18N ? window.WAQT_I18N.t(k) : '';
  const _l = () => window.WAQT_I18N ? window.WAQT_I18N.getLang() : 'en';
  const _sl = () => window.WAQT_I18N ? window.WAQT_I18N.speechLang() : 'en-US';

  async function api(path, body) {
    const t = token();
    if (!t) throw Object.assign(new Error('Log in first'), { code: 'auth' });
    const r = await fetch('/api/' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t },
      body: JSON.stringify(body)
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.message || 'Request failed'), { code: d.error, status: r.status });
    return d;
  }

  async function pollJob(jobId, el) {
    const t = token();
    for (let i = 0; i < 300; i++) {
      await new Promise(r => setTimeout(r, 600));
      const r = await fetch('/api/job/' + jobId, { headers: { authorization: 'Bearer ' + t } });
      const d = await r.json().catch(() => ({}));
      if (d.error) { el.textContent = d.error; el.classList.add('error'); return; }
      if (d.text) el.textContent = d.text;
      if (d.done) return;
    }
  }

  // ── Modal helper ──
  let modalBg;
  function openModal(title, buildBody) {
    if (!modalBg) {
      modalBg = document.createElement('div');
      modalBg.className = 'w3modal-bg';
      modalBg.innerHTML = '<div class="w3modal"><div class="w3modal-head"><h3></h3><button class="w3modal-fs" aria-label="Full screen" title="Full screen">⛶</button><button class="w3modal-close" aria-label="Close">×</button></div><div class="w3modal-body"></div></div>';
      document.body.appendChild(modalBg);
      modalBg.querySelector('.w3modal-close').onclick = closeModal;
      modalBg.querySelector('.w3modal-fs').onclick = toggleFullscreen;
      modalBg.addEventListener('click', e => { if (e.target === modalBg) closeModal(); });
    }
    modalBg.querySelector('.w3modal').classList.remove('fullscreen');
    modalBg.querySelector('h3').textContent = title;
    const body = modalBg.querySelector('.w3modal-body');
    body.innerHTML = '';
    buildBody(body);
    requestAnimationFrame(() => modalBg.classList.add('on'));
  }
  function closeModal() { if (modalBg) modalBg.classList.remove('on'); }
  function toggleFullscreen() {
    if (!modalBg) return;
    modalBg.querySelector('.w3modal').classList.toggle('fullscreen');
  }

  // ── Lazy script loader ──
  const _loaded = {};
  function loadScript(url) {
    if (_loaded[url]) return _loaded[url];
    _loaded[url] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = url; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + url));
      document.head.appendChild(s);
    });
    return _loaded[url];
  }

  // ── File reader: extracts text from PDF, DOCX, XLSX, PPTX, and plain text ──
  async function readFile(file) {
    if (file.size > 10e6) throw new Error('File too large (max 10 MB)');
    const name = file.name.toLowerCase();
    const buf = () => new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => rej(new Error('Could not read file'));
      r.readAsArrayBuffer(file);
    });

    // ── PDF: use pdf.js ──
    if (name.endsWith('.pdf')) {
      await loadScript('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.379/build/pdf.min.mjs');
      if (!window.pdfjsLib && window['pdfjs-dist/build/pdf']) window.pdfjsLib = window['pdfjs-dist/build/pdf'];
      // fallback: try the UMD build
      if (!window.pdfjsLib) {
        await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.min.js');
      }
      const lib = window.pdfjsLib;
      if (!lib) throw new Error('PDF parser could not load');
      lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.worker.min.js';
      const doc = await lib.getDocument({ data: await buf() }).promise;
      const pages = [];
      for (let i = 1; i <= Math.min(doc.numPages, 60); i++) {
        const page = await doc.getPage(i);
        const tc = await page.getTextContent();
        pages.push(tc.items.map(it => it.str).join(' '));
      }
      return pages.join('\n\n').slice(0, 24000);
    }

    // ── XLSX: use SheetJS (already in the app, or load it) ──
    if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
      if (!window.XLSX) {
        await loadScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');
      }
      const wb = window.XLSX.read(await buf(), { type: 'array' });
      const text = wb.SheetNames.map(sn => {
        const csv = window.XLSX.utils.sheet_to_csv(wb.Sheets[sn]);
        return '## ' + sn + '\n' + csv;
      }).join('\n\n');
      return text.slice(0, 24000);
    }

    // ── DOCX: unzip and extract text from document.xml ──
    if (name.endsWith('.docx')) {
      const ab = await buf();
      const text = await extractDocxText(ab);
      return text.slice(0, 24000);
    }

    // ── PPTX: unzip and extract text from slide XMLs ──
    if (name.endsWith('.pptx')) {
      const ab = await buf();
      const text = await extractPptxText(ab);
      return text.slice(0, 24000);
    }

    // ── DOC/PPT (old binary formats): warn user ──
    if (name.endsWith('.doc') || name.endsWith('.ppt')) {
      throw new Error('Old .doc/.ppt format not supported — save as .docx/.pptx and try again');
    }

    // ── Plain text fallback ──
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result.slice(0, 24000));
      r.onerror = () => rej(new Error('Could not read file'));
      r.readAsText(file);
    });
  }

  window._waqtReadFile = readFile;
  window._waqtOpenDashboard = function() { openDashboard(); };

  // ── DOCX text extraction using ZIP via DecompressionStream ──
  async function extractDocxText(ab) {
    const entries = await unzip(ab);
    const docXml = entries['word/document.xml'];
    if (!docXml) throw new Error('Not a valid DOCX file');
    const xml = new TextDecoder().decode(docXml);
    // Extract text from <w:t> tags
    const texts = [];
    xml.replace(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g, (_, t) => { texts.push(t); });
    // Add paragraph breaks at </w:p>
    let result = xml.replace(/<\/w:p>/g, '\n').replace(/<w:t[^>]*>/g, '').replace(/<[^>]+>/g, '');
    return decodeXmlEntities(result.replace(/\n{3,}/g, '\n\n').trim());
  }

  // ── PPTX text extraction ──
  async function extractPptxText(ab) {
    const entries = await unzip(ab);
    const slides = Object.keys(entries)
      .filter(k => /^ppt\/slides\/slide\d+\.xml$/.test(k))
      .sort((a, b) => {
        const na = +a.match(/\d+/)[0], nb = +b.match(/\d+/)[0];
        return na - nb;
      });
    const pages = [];
    for (const key of slides.slice(0, 60)) {
      const xml = new TextDecoder().decode(entries[key]);
      const text = xml.replace(/<\/a:p>/g, '\n').replace(/<[^>]+>/g, '').trim();
      if (text) pages.push(decodeXmlEntities(text));
    }
    return pages.join('\n\n---\n\n');
  }

  function decodeXmlEntities(s) {
    return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  }

  // ── Minimal ZIP reader (no library needed) ──
  async function unzip(ab) {
    const dv = new DataView(ab);
    const entries = {};
    // Find end of central directory
    let eocd = -1;
    for (let i = ab.byteLength - 22; i >= Math.max(0, ab.byteLength - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Not a valid ZIP file');
    const cdOffset = dv.getUint32(eocd + 16, true);
    const cdSize = dv.getUint32(eocd + 12, true);
    let pos = cdOffset;
    const end = cdOffset + cdSize;
    while (pos < end) {
      if (dv.getUint32(pos, true) !== 0x02014b50) break;
      const method = dv.getUint16(pos + 10, true);
      const compSize = dv.getUint32(pos + 20, true);
      const uncompSize = dv.getUint32(pos + 24, true);
      const nameLen = dv.getUint16(pos + 28, true);
      const extraLen = dv.getUint16(pos + 30, true);
      const commentLen = dv.getUint16(pos + 32, true);
      const localOffset = dv.getUint32(pos + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(ab, pos + 46, nameLen));
      pos += 46 + nameLen + extraLen + commentLen;

      // Read local file header to find data start
      const lNameLen = dv.getUint16(localOffset + 26, true);
      const lExtraLen = dv.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + lNameLen + lExtraLen;
      const raw = new Uint8Array(ab, dataStart, compSize);

      if (method === 0) {
        entries[name] = raw;
      } else if (method === 8) {
        // Deflate: use DecompressionStream
        try {
          const ds = new DecompressionStream('deflate-raw');
          const writer = ds.writable.getWriter();
          writer.write(raw);
          writer.close();
          const reader = ds.readable.getReader();
          const chunks = [];
          let total = 0;
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            chunks.push(value);
            total += value.length;
          }
          const result = new Uint8Array(total);
          let offset = 0;
          for (const c of chunks) { result.set(c, offset); offset += c.length; }
          entries[name] = result;
        } catch {
          // skip unreadable entries
        }
      }
    }
    return entries;
  }

  // ── Build tool cards ──
  const TOOLS = [
    { id: 'recovery', icon: '⚡', color: '#e04545', titleKey: 'tool.recovery.title', descKey: 'tool.recovery.desc', badgeKey: 'tool.recovery.badge' },
    { id: 'coach',    icon: '🎯', color: '#4d63ae', titleKey: 'tool.coach.title', descKey: 'tool.coach.desc', badgeKey: 'tool.coach.badge' },
    { id: 'quiz', icon: '🧠', color: '#9b59b6', titleKey: 'tool.quiz.title', descKey: 'tool.quiz.desc', badgeKey: 'tool.quiz.badge' },
    { id: 'understand', icon: '📚', color: '#2bb3a3', titleKey: 'tool.understand.title', descKey: 'tool.understand.desc', badgeKey: 'tool.understand.badge' },
    { id: 'focus', icon: '⏱️', color: '#2a86f0', titleKey: 'tool.focus.title', descKey: 'tool.focus.desc', badgeKey: 'tool.focus.badge' }
  ];

  function init() {
    const grid = document.getElementById('w3tools');
    if (!grid || grid.children.length) return;

    const sec = grid.closest('section');
    TOOLS.forEach((t, i) => {
      const card = document.createElement('div');
      card.className = 'w3tool';
      card.style.setProperty('--d', i);
      card.style.setProperty('--tc', t.color);
      card.innerHTML = `<div class="w3tool-icon">${t.icon}</div><b>${_t(t.titleKey)}</b><p>${_t(t.descKey)}</p><span class="w3badge">${_t(t.badgeKey)}</span>`;
      card.onclick = () => openTool(t.id);
      grid.appendChild(card);
    });

    // reveal animation
    if (!RM) {
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in3d');
        setTimeout(() => e.target.classList.add('w3settled'), 2600);
        io.unobserve(e.target);
      }), { threshold: .12 });
      io.observe(sec);
    }
  }

  // ── Tool openers ──
  function openTool(id) {
    if (id !== 'focus' && !token()) {
      const gate = document.getElementById('gate-btn');
      if (gate) gate.click();
      return;
    }
    switch (id) {
      case 'recovery': openRecovery(); break;
      case 'coach':    openCoach(); break;
      case 'understand': openUnderstand(); break;
      case 'quiz':       openQuiz(); break;
      case 'focus':      openFocus(); break;
    }
  }

  // ── 1. Smart Recovery ──
  function openRecovery() {
    openModal('⚡ ' + _t('tool.recovery.title'), body => {
      const p = plan();
      if (!p || !p.tasks || !p.tasks.length) {
        body.innerHTML = '<p style="color:#8faad4">' + _t('tool.recovery.empty') + '</p>';
        return;
      }
      body.innerHTML = '<p style="color:#8faad4;margin-bottom:16px">' + _t('tool.recovery.intro') + '</p>';
      const ans = document.createElement('div');
      ans.className = 'w3answer';
      const btn = document.createElement('button');
      btn.className = 'w3submit';
      btn.textContent = _t('tool.recovery.btn');
      btn.onclick = async () => {
        btn.disabled = true;
        ans.textContent = '';
        try {
          const d = await api('ask', { purpose: 'recovery' , question: 'Analyse my planner and build a recovery plan.', lang: _l() });
          await pollJob(d.jobId, ans);
        } catch (e) { ans.textContent = e.message; ans.classList.add('error'); }
        btn.disabled = false;
      };
      body.appendChild(btn);
      body.appendChild(ans);
    });
  }

  // ── 2. AI Exam Coach ──
  function openCoach() {
    openModal('🎯 ' + _t('tool.coach.title'), body => {
      let level = 1, material = '', file = null, messages = [];

      body.innerHTML = `
        <div class="w3field"><label>${_t('tool.coach.uploadLabel')}</label>
          <div class="w3drop" id="w3coach-drop"><div class="w3drop-icon">📄</div>${_t('tool.dropHint')}<input type="file" accept=".txt,.md,.csv,.json,.py,.java,.c,.cpp,.js,.html,.pdf,.docx,.xlsx,.xls,.pptx" hidden></div>
          <p id="w3coach-fname" style="font-size:13px;color:#dd750d;margin-top:6px"></p></div>
        <div class="w3field"><label>${_t('tool.coach.pasteLabel')}</label>
          <textarea rows="4" id="w3coach-text" placeholder="${_t('tool.coach.pasteHint')}"></textarea></div>
        <label style="font-size:13px;color:#8faad4;margin-bottom:6px;display:block">${_t('tool.coach.diffLabel')}</label>
        <div class="w3levels"><div class="w3lv on" data-l="1">🟢 ${_t('tool.coach.basic')}</div><div class="w3lv" data-l="2">🟡 ${_t('tool.coach.medium')}</div><div class="w3lv" data-l="3">🔴 ${_t('tool.coach.hard')}</div></div>`;

      const drop = body.querySelector('#w3coach-drop');
      const inp = drop.querySelector('input');
      const fname = body.querySelector('#w3coach-fname');
      const ta = body.querySelector('#w3coach-text');
      const lvls = body.querySelectorAll('.w3lv');

      drop.onclick = () => inp.click();
      drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
      drop.ondragleave = () => drop.classList.remove('over');
      drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) pickFile(e.dataTransfer.files[0]); };
      inp.onchange = () => { if (inp.files[0]) pickFile(inp.files[0]); };
      async function pickFile(f) {
        fname.textContent = '⏳ Reading ' + f.name + '…';
        try { material = await readFile(f); file = f; fname.textContent = '✅ ' + f.name + ' (' + Math.round(material.length/1000) + 'k chars)'; }
        catch (e) { fname.textContent = '❌ ' + e.message; }
      }
      lvls.forEach(l => l.onclick = () => { level = +l.dataset.l; lvls.forEach(x => x.classList.toggle('on', x === l)); });

      const ans = document.createElement('div');
      ans.className = 'w3answer';
      const chatArea = document.createElement('div');
      chatArea.style.cssText = 'margin-top:14px';

      const btn = document.createElement('button');
      btn.className = 'w3submit';
      btn.textContent = _t('tool.coach.btn');
      btn.onclick = async () => {
        const mat = material || ta.value.trim();
        if (!mat) { fname.textContent = '❌ ' + _t('tool.coach.noMaterial'); return; }
        btn.disabled = true;
        ans.textContent = '';
        messages = [{ role: 'user', content: 'Start quizzing me.' }];
        try {
          const d = await api('ask', { purpose: 'coach', material: mat, level, messages, lang: _l() });
          await pollJob(d.jobId, ans);
          messages.push({ role: 'assistant', content: ans.textContent });
          showFollowUp(mat, chatArea, ans, messages);
        } catch (e) { ans.textContent = e.message; ans.classList.add('error'); }
        btn.disabled = false;
      };
      body.appendChild(btn);
      body.appendChild(ans);
      body.appendChild(chatArea);
    });
  }

  function showFollowUp(material, container, ans, messages) {
    container.innerHTML = '';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;margin-top:10px;align-items:flex-end';
    const inp = document.createElement('textarea');
    inp.rows = 2;
    inp.placeholder = _t('tool.coach.answerHint');
    inp.style.cssText = 'flex:1;background:#0a1230;border:1px solid #1e3060;border-radius:12px;color:#e0e8ff;padding:10px 12px;font:inherit;font-size:14px;resize:none';

    // voice answer button
    const mic = document.createElement('button');
    mic.className = 'w3voice w3voice-sm';
    mic.type = 'button';
    mic.setAttribute('aria-label', 'Voice answer');
    mic.title = 'Tap to speak your answer';
    mic.textContent = '🎙️';
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null, recording = false;
    if (!SR) { mic.disabled = true; mic.title = 'Voice not supported'; }
    else {
      mic.onclick = () => {
        if (recording) { recognition.stop(); return; }
        recognition = new SR();
        recognition.lang = _sl();
        recognition.interimResults = true;
        recognition.continuous = true;
        let final = inp.value;
        recognition.onresult = e => {
          let interim = '';
          for (let i = e.resultIndex; i < e.results.length; i++) {
            if (e.results[i].isFinal) final += (final ? ' ' : '') + e.results[i][0].transcript;
            else interim += e.results[i][0].transcript;
          }
          inp.value = final + (interim ? ' ' + interim : '');
        };
        recognition.onend = () => { recording = false; mic.classList.remove('recording'); };
        recognition.onerror = () => { recording = false; mic.classList.remove('recording'); };
        recognition.start();
        recording = true;
        mic.classList.add('recording');
      };
    }

    const send = document.createElement('button');
    send.className = 'w3submit';
    send.style.cssText = 'width:auto;padding:10px 18px';
    send.textContent = _t('agent.send');
    send.onclick = async () => {
      const txt = inp.value.trim();
      if (!txt) return;
      if (recording) { recognition.stop(); recording = false; }
      send.disabled = true;
      messages.push({ role: 'user', content: txt });
      ans.textContent = '';
      inp.value = '';
      try {
        const d = await api('ask', { purpose: 'coach', material, level: 1, messages });
        await pollJob(d.jobId, ans);
        messages.push({ role: 'assistant', content: ans.textContent });
      } catch (e) { ans.textContent = e.message; ans.classList.add('error'); }
      send.disabled = false;
    };
    row.appendChild(mic);
    row.appendChild(inp);
    row.appendChild(send);
    container.appendChild(row);
  }

  // ── 3. Upload & Understand ──
  function openUnderstand() {
    openModal('📚 ' + _t('tool.understand.title'), body => {
      let material = '';
      body.innerHTML = `
        <div class="w3field"><label>${_t('tool.understand.uploadLabel')}</label>
          <div class="w3drop" id="w3und-drop"><div class="w3drop-icon">📂</div>${_t('tool.dropHint')}<input type="file" accept=".txt,.md,.csv,.json,.py,.java,.c,.cpp,.js,.html,.pdf,.docx,.xlsx,.xls,.pptx" hidden></div>
          <p id="w3und-fname" style="font-size:13px;color:#dd750d;margin-top:6px"></p></div>
        <div class="w3field"><label>${_t('tool.understand.pasteLabel')}</label>
          <textarea rows="5" id="w3und-text" placeholder="${_t('tool.understand.pasteHint')}"></textarea></div>
        <div class="w3field"><label>${_t('tool.understand.qLabel')}</label>
          <textarea rows="2" id="w3und-q" placeholder="${_t('tool.understand.qHint')}"></textarea></div>`;

      const drop = body.querySelector('#w3und-drop');
      const inp = drop.querySelector('input');
      const fname = body.querySelector('#w3und-fname');
      const ta = body.querySelector('#w3und-text');
      const q = body.querySelector('#w3und-q');

      drop.onclick = () => inp.click();
      drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
      drop.ondragleave = () => drop.classList.remove('over');
      drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) pickFile(e.dataTransfer.files[0]); };
      inp.onchange = () => { if (inp.files[0]) pickFile(inp.files[0]); };
      async function pickFile(f) {
        fname.textContent = '⏳ Reading ' + f.name + '…';
        try { material = await readFile(f); fname.textContent = '✅ ' + f.name + ' (' + Math.round(material.length/1000) + 'k chars)'; }
        catch (e) { fname.textContent = '❌ ' + e.message; }
      }

      const ans = document.createElement('div');
      ans.className = 'w3answer';
      const btn = document.createElement('button');
      btn.className = 'w3submit';
      btn.textContent = _t('tool.understand.btn');
      btn.onclick = async () => {
        const mat = material || ta.value.trim();
        if (!mat) { fname.textContent = '❌ ' + _t('tool.understand.noMaterial'); return; }
        btn.disabled = true;
        ans.textContent = '';
        try {
          const d = await api('ask', { purpose: 'understand', material: mat, question: q.value.trim() || 'Explain this material clearly.', lang: _l() });
          await pollJob(d.jobId, ans);
        } catch (e) { ans.textContent = e.message; ans.classList.add('error'); }
        btn.disabled = false;
      };
      body.appendChild(btn);
      body.appendChild(ans);
    });
  }

  // ── 4. Quiz Me (Multiple Choice) ──
  function openQuiz() {
    openModal('🧠 ' + (_t('tool.quiz.title') || 'Quiz Me'), body => {
      let material = '', file = null;
      body.innerHTML = `
        <div class="w3field"><label>${_t('tool.quiz.uploadLabel') || 'Upload your study material'}</label>
          <div class="w3drop" id="w3quiz-drop"><div class="w3drop-icon">📄</div>${_t('tool.dropHint') || 'Drop a file here or click to browse'}<input type="file" accept=".txt,.md,.csv,.json,.py,.java,.c,.cpp,.js,.html,.pdf,.docx,.xlsx,.xls,.pptx,image/*" hidden></div>
          <p id="w3quiz-fname" style="font-size:13px;color:#dd750d;margin-top:6px"></p></div>
        <div class="w3field"><label>${_t('tool.quiz.pasteLabel') || 'Or paste your notes'}</label>
          <textarea rows="4" id="w3quiz-text" placeholder="${_t('tool.quiz.pasteHint') || 'Paste lecture notes, slides text, etc.'}"></textarea></div>
        <div class="w3field"><label>${_l() === 'ar' ? 'مستوى الصعوبة' : 'Difficulty Level'}</label>
          <div id="w3quiz-diff" style="display:flex;gap:8px;margin-top:6px">
            <button type="button" class="w3diff-btn" data-diff="easy" style="flex:1;padding:10px;border-radius:10px;border:2px solid #2ecc71;background:transparent;color:#2ecc71;font-weight:700;font-size:14px;cursor:pointer;transition:all .2s">🟢 ${_l() === 'ar' ? 'سهل' : 'Easy'}</button>
            <button type="button" class="w3diff-btn active" data-diff="medium" style="flex:1;padding:10px;border-radius:10px;border:2px solid #f39c12;background:#f39c12;color:#000;font-weight:700;font-size:14px;cursor:pointer;transition:all .2s">🟡 ${_l() === 'ar' ? 'متوسط' : 'Medium'}</button>
            <button type="button" class="w3diff-btn" data-diff="hard" style="flex:1;padding:10px;border-radius:10px;border:2px solid #e74c3c;background:transparent;color:#e74c3c;font-weight:700;font-size:14px;cursor:pointer;transition:all .2s">🔴 ${_l() === 'ar' ? 'صعب' : 'Hard'}</button>
          </div></div>`;
      let difficulty = 'medium';
      body.querySelectorAll('.w3diff-btn').forEach(b => {
        b.onclick = () => {
          body.querySelectorAll('.w3diff-btn').forEach(x => { x.style.background = 'transparent'; x.style.color = x.dataset.diff === 'easy' ? '#2ecc71' : x.dataset.diff === 'medium' ? '#f39c12' : '#e74c3c'; });
          b.style.background = b.dataset.diff === 'easy' ? '#2ecc71' : b.dataset.diff === 'medium' ? '#f39c12' : '#e74c3c';
          b.style.color = '#000';
          difficulty = b.dataset.diff;
        };
      });
      const drop = body.querySelector('#w3quiz-drop');
      const inp = drop.querySelector('input');
      const fname = body.querySelector('#w3quiz-fname');
      const ta = body.querySelector('#w3quiz-text');
      drop.onclick = () => inp.click();
      drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
      drop.ondragleave = () => drop.classList.remove('over');
      drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) pickFile(e.dataTransfer.files[0]); };
      inp.onchange = () => { if (inp.files[0]) pickFile(inp.files[0]); };
      async function pickFile(f) {
        fname.textContent = '⏳ Reading ' + f.name + '…';
        try {
          if (f.type.startsWith('image/')) { file = f; material = '__IMAGE__'; fname.textContent = '✅ ' + f.name; }
          else { material = await readFile(f); file = f; fname.textContent = '✅ ' + f.name + ' (' + Math.round(material.length/1000) + 'k chars)'; }
        } catch (e) { fname.textContent = '❌ ' + e.message; }
      }
      const quizArea = document.createElement('div');
      quizArea.style.marginTop = '16px';
      const btn = document.createElement('button');
      btn.className = 'w3submit';
      btn.textContent = _t('tool.quiz.btn') || 'Generate Quiz';
      btn.onclick = async () => {
        const mat = material || ta.value.trim();
        if (!mat) { fname.textContent = '❌ ' + (_t('tool.quiz.noMaterial') || 'Upload or paste material first'); return; }
        btn.disabled = true;
        quizArea.innerHTML = '<p style="color:#8faad4;text-align:center">⏳ ' + (_l() === 'ar' ? 'جاري إنشاء الاختبار…' : 'Generating quiz…') + '</p>';
        try {
          let payload;
          if (mat === '__IMAGE__' && file) {
            const b64 = await window.resizeImg(file, 1200);
            payload = { image: b64, mediaType: 'image/jpeg', lang: _l(), difficulty: difficulty };
          } else {
            payload = { text: mat, lang: _l(), difficulty: difficulty };
          }
          const t = token();
          const r = await fetch('/api/quiz', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t }, body: JSON.stringify(payload) });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'Request failed');
          const data = await r.json();
          if (!data.questions || !data.questions.length) throw new Error('No questions generated');
          runQuiz(quizArea, data.questions);
        } catch (e) { quizArea.innerHTML = '<p style="color:#d6402a">❌ ' + e.message + '</p>'; }
        btn.disabled = false;
      };
      body.appendChild(btn);
      body.appendChild(quizArea);
    });
  }

  function runQuiz(container, questions) {
    let idx = 0, score = 0, answers = [];
    function showQ() {
      const q = questions[idx];
      const isAr = _l() === 'ar';
      let html = '<div style="margin-bottom:8px;font-size:13px;color:#8faad4">' + (isAr ? 'السؤال ' : 'Question ') + (idx + 1) + ' / ' + questions.length + '</div>';
      html += '<div style="font-size:17px;font-weight:600;margin-bottom:16px;line-height:1.5">' + esc(q.q) + '</div>';
      html += '<div class="w3quiz-opts">';
      const letters = ['A', 'B', 'C', 'D'];
      q.options.forEach((opt, i) => {
        html += '<button class="w3quiz-opt" data-i="' + i + '"><span class="w3qlet">' + letters[i] + '</span>' + esc(opt) + '</button>';
      });
      html += '</div>';
      html += '<div id="w3quiz-feedback" style="margin-top:14px;display:none"></div>';
      container.innerHTML = html;
      container.querySelectorAll('.w3quiz-opt').forEach(btn => {
        btn.onclick = () => handleAnswer(btn, q);
      });
    }
    function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
    function handleAnswer(btn, q) {
      const chosen = +btn.dataset.i;
      const correct = q.correct;
      answers.push({ chosen, correct, q: q.q });
      container.querySelectorAll('.w3quiz-opt').forEach(b => { b.disabled = true; b.onclick = null; });
      container.querySelectorAll('.w3quiz-opt').forEach(b => {
        const i = +b.dataset.i;
        if (i === correct) b.classList.add('w3q-correct');
        if (i === chosen && chosen !== correct) b.classList.add('w3q-wrong');
      });
      if (chosen === correct) score++;
      const fb = container.querySelector('#w3quiz-feedback');
      fb.style.display = 'block';
      const isRight = chosen === correct;
      const isAr = _l() === 'ar';
      fb.innerHTML = '<div style="padding:14px;border-radius:14px;background:' + (isRight ? '#49d79e18;border:1px solid #49d79e44' : '#d6402a18;border:1px solid #d6402a44') + '">'
        + '<b style="color:' + (isRight ? 'var(--good)' : 'var(--bad)') + '">' + (isRight ? (isAr ? '✅ صحيح!' : '✅ Correct!') : (isAr ? '❌ خطأ' : '❌ Wrong')) + '</b>'
        + (q.explanation ? '<p style="margin-top:8px;font-size:14px;color:#a7b6dc;line-height:1.5">' + esc(q.explanation) + '</p>' : '')
        + '</div>';
      const nextBtn = document.createElement('button');
      nextBtn.className = 'w3submit';
      nextBtn.style.cssText = 'margin-top:12px';
      nextBtn.textContent = idx < questions.length - 1 ? (isAr ? 'السؤال التالي →' : 'Next Question →') : (isAr ? 'عرض النتيجة' : 'See Results');
      nextBtn.onclick = () => { idx++; if (idx < questions.length) showQ(); else showResults(); };
      fb.appendChild(nextBtn);
    }
    function showResults() {
      const pct = Math.round(score / questions.length * 100);
      const isAr = _l() === 'ar';
      let grade, color, emoji;
      if (pct >= 90) { grade = isAr ? 'ممتاز!' : 'Excellent!'; color = '#49d79e'; emoji = '🏆'; }
      else if (pct >= 70) { grade = isAr ? 'جيد جداً' : 'Great Job!'; color = '#2a86f0'; emoji = '🌟'; }
      else if (pct >= 50) { grade = isAr ? 'جيد' : 'Good Try'; color = '#ffb347'; emoji = '📚'; }
      else { grade = isAr ? 'تحتاج مراجعة' : 'Keep Studying'; color = '#d6402a'; emoji = '💪'; }
      let html = '<div style="text-align:center;padding:28px 0">'
        + '<div style="font-size:56px;margin-bottom:12px">' + emoji + '</div>'
        + '<div style="font-size:36px;font-weight:800;color:' + color + ';margin-bottom:6px">' + pct + '%</div>'
        + '<div style="font-size:22px;font-weight:700;margin-bottom:4px">' + grade + '</div>'
        + '<div style="font-size:15px;color:#8faad4">' + score + ' / ' + questions.length + (isAr ? ' إجابة صحيحة' : ' correct') + '</div>'
        + '</div>';
      html += '<div style="margin-top:16px">';
      questions.forEach((q, i) => {
        const a = answers[i];
        const isRight = a.chosen === a.correct;
        html += '<div style="padding:12px;margin-bottom:8px;border-radius:12px;background:' + (isRight ? '#49d79e10' : '#d6402a10') + ';border:1px solid ' + (isRight ? '#49d79e33' : '#d6402a33') + '">'
          + '<div style="font-size:13px;font-weight:600;margin-bottom:4px">' + (isRight ? '✅' : '❌') + ' ' + esc(q.q) + '</div>';
        if (!isRight) html += '<div style="font-size:12px;color:#a7b6dc">' + (isAr ? 'الجواب الصحيح: ' : 'Correct: ') + esc(q.options[q.correct]) + '</div>';
        if (q.explanation) html += '<div style="font-size:12px;color:#8faad4;margin-top:4px">' + esc(q.explanation) + '</div>';
        html += '</div>';
      });
      html += '</div>';
      const retryBtn = '<button class="w3submit" style="margin-top:14px" onclick="this.closest(\'.w3modal-body\').querySelector(\'.w3submit\').click()">' + (isAr ? 'اختبار جديد' : 'New Quiz') + '</button>';
      container.innerHTML = html + retryBtn;
    }
    showQ();
  }

  // ── 5. Dashboard (modal) ──
  function openDashboard() {
    openModal('📊 ' + (_t('tool.dashboard.title') || 'Study Dashboard'), body => {
      const focus = JSON.parse(localStorage.getItem('waqt_focus') || '{"sessions":[],"total":0}');
      const p = plan();
      const tasks = (p && p.tasks) || [];
      const now = new Date();
      const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay()); weekStart.setHours(0,0,0,0);
      const doneTasks = tasks.filter(t => t.done);
      const weekDone = doneTasks.filter(t => { const d = new Date(t.doneAt || 0); return d >= weekStart; });
      const weekSessions = focus.sessions.filter(s => { const d = new Date(s.at); return d >= weekStart; });
      const weekMin = weekSessions.reduce((a, s) => a + s.min, 0);
      let streak = 0;
      const day = new Date(); day.setHours(0,0,0,0);
      for (let i = 0; i < 365; i++) {
        const d = new Date(day); d.setDate(day.getDate() - i);
        const dk = d.toISOString().slice(0, 10);
        if (focus.sessions.some(s => s.at && s.at.startsWith(dk)) || tasks.some(t => t.doneAt && t.doneAt.startsWith(dk))) streak++;
        else break;
      }
      const pct = tasks.length ? Math.round(doneTasks.length / tasks.length * 100) : 0;
      const isAr = _l() === 'ar';
      const fmtMin = m => m >= 60 ? Math.floor(m/60) + 'h ' + m%60 + 'm' : m + 'm';

      let html = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin-top:12px">';
      [{v: streak, l: isAr ? 'سلسلة الدراسة' : 'Day Streak', c: '#fd8702'}, {v: weekDone.length, l: isAr ? 'مهام الأسبوع' : 'Tasks This Week', c: '#49d79e'}, {v: fmtMin(weekMin), l: isAr ? 'وقت التركيز' : 'Focus Time', c: '#2a86f0'}, {v: pct + '%', l: isAr ? 'نسبة الإنجاز' : 'Completion', c: '#a855f7'}].forEach(s => {
        html += '<div style="text-align:center;padding:16px;border-radius:14px;background:#0c173680;border:1px solid #20305f"><div style="font-size:28px;font-weight:800;color:' + s.c + '">' + s.v + '</div><div style="font-size:12px;color:#a7b6dc;margin-top:4px">' + s.l + '</div></div>';
      });
      html += '</div>';

      html += '<h4 style="margin-top:20px;font-size:14px;color:#8faad4">' + (isAr ? 'خريطة الدراسة — آخر 4 أسابيع' : 'Study Heatmap — Last 4 Weeks') + '</h4>';
      html += '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;margin-top:8px">';
      const dayLabels = isAr ? ['أحد','إثن','ثلا','أرب','خمي','جمع','سبت'] : ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
      dayLabels.forEach(d => { html += '<div style="text-align:center;font-size:9px;color:#8faad4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + d + '</div>'; });
      var heatStart = new Date(); heatStart.setDate(heatStart.getDate() - 27); heatStart.setHours(0,0,0,0);
      var startDay = heatStart.getDay();
      for (var pad = 0; pad < startDay; pad++) html += '<div></div>';
      for (var i = 27; i >= 0; i--) {
        var dt = new Date(); dt.setDate(dt.getDate() - i); dt.setHours(0,0,0,0);
        var dk = dt.toISOString().slice(0, 10);
        var mins = focus.sessions.filter(function(s) { return s.at && s.at.startsWith(dk); }).reduce(function(a, s) { return a + s.min; }, 0);
        var bg = mins >= 120 ? '#0a5cd0' : mins >= 60 ? '#0a5cd099' : mins >= 25 ? '#0a5cd066' : mins > 0 ? '#0a5cd033' : '#0c173680';
        html += '<div style="aspect-ratio:1;border-radius:4px;background:' + bg + ';border:1px solid #20305f" title="' + dk + ': ' + mins + ' min"></div>';
      }
      html += '</div>';

      html += '<div style="margin-top:16px">';
      if (streak >= 7) html += '<div style="padding:10px 14px;border-radius:12px;background:#49d79e15;border:1px solid #49d79e33;font-size:14px;margin-bottom:8px">🔥 ' + (isAr ? 'سلسلة رائعة! ' + streak + ' يوم متواصل' : 'Amazing! ' + streak + ' day streak — keep it up!') + '</div>';
      else if (streak >= 3) html += '<div style="padding:10px 14px;border-radius:12px;background:#0a5cd015;border:1px solid #0a5cd033;font-size:14px;margin-bottom:8px">📈 ' + (isAr ? streak + ' أيام متواصلة!' : streak + ' days in a row!') + '</div>';
      else html += '<div style="padding:10px 14px;border-radius:12px;background:#fd870215;border:1px solid #fd870233;font-size:14px;margin-bottom:8px">💡 ' + (isAr ? 'ابدأ سلسلة دراسية — ادرس اليوم!' : 'Start a study streak — study today!') + '</div>';
      if (weekMin < 60) html += '<div style="padding:10px 14px;border-radius:12px;background:#d6402a15;border:1px solid #d6402a33;font-size:14px;margin-bottom:8px">⏰ ' + (isAr ? 'ركز أكثر هذا الأسبوع' : 'Try to focus more this week') + '</div>';
      html += '</div>';
      body.innerHTML = html;
    });
  }

  // ── 6. Focus Timer (floating countdown) ──
  let focusDur = 25 * 60, focusLeft = 0, focusRunning = false, focusPaused = false, focusTimer = null;
  const FCIRC = 2 * Math.PI * 26;
  const focusStore = JSON.parse(localStorage.getItem('waqt_focus') || '{"sessions":[],"total":0}');

  function ffFmt(s) { const m = Math.floor(s / 60), ss = s % 60; return String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0'); }
  function ffPaint() {
    const arc = document.getElementById('ff-arc');
    const time = document.getElementById('ff-time');
    if (!arc || !time) return;
    const pct = focusDur > 0 ? (focusDur - focusLeft) / focusDur : 0;
    arc.style.strokeDashoffset = FCIRC * (1 - pct);
    time.textContent = ffFmt(focusLeft);
  }
  function ffStop(completed) {
    clearInterval(focusTimer); focusRunning = false; focusPaused = false;
    const el = document.getElementById('focus-float');
    if (el) el.hidden = true;
    if (completed) {
      const mins = Math.round(focusDur / 60);
      focusStore.sessions.push({ at: new Date().toISOString(), min: mins });
      focusStore.total += mins;
      localStorage.setItem('waqt_focus', JSON.stringify(focusStore));
      if (window.toast) window.toast(_l() === 'ar' ? '🎉 انتهت جلسة التركيز!' : '🎉 Focus session complete!');
    }
  }
  function ffTick() {
    if (focusLeft <= 0) { ffStop(true); return; }
    focusLeft--; ffPaint();
  }
  function startFocus(mins) {
    if (focusRunning) return;
    focusDur = mins * 60; focusLeft = focusDur; focusRunning = true; focusPaused = false;
    const el = document.getElementById('focus-float');
    if (el) el.hidden = false;
    ffPaint();
    focusTimer = setInterval(ffTick, 1000);
  }

  function openFocus() {
    openModal('⏱️ ' + (_t('tool.focus.title') || 'Focus Timer'), body => {
      const isAr = _l() === 'ar';
      const today = new Date().toISOString().slice(0, 10);
      const todaySess = focusStore.sessions.filter(s => s.at && s.at.startsWith(today)).length;
      const totalMin = focusStore.sessions.reduce((a, s) => a + s.min, 0);

      let html = '<p style="color:#8faad4;margin-bottom:16px">' + (isAr ? 'اختر مدة التركيز وابدأ. المؤقت يبقى ظاهراً أثناء دراستك.' : 'Pick a duration and start. The timer stays visible while you study.') + '</p>';
      html += '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-bottom:20px">';
      [25, 50, 90].forEach(m => {
        html += '<button class="w3submit w3focus-preset" data-m="' + m + '" style="width:auto;padding:10px 24px">' + m + ' ' + (isAr ? 'دقيقة' : 'min') + '</button>';
      });
      html += '<button class="w3submit w3focus-preset" data-m="0" style="width:auto;padding:10px 24px;background:transparent;border:1.5px solid #20305f">' + (isAr ? 'مخصص' : 'Custom') + '</button>';
      html += '</div>';
      if (focusRunning) {
        html += '<div style="text-align:center;padding:16px;border-radius:14px;background:#fd870215;border:1px solid #fd870233"><p style="color:var(--or);font-weight:600">' + (isAr ? '⏱️ المؤقت يعمل الآن: ' : '⏱️ Timer running: ') + ffFmt(focusLeft) + '</p></div>';
      }
      html += '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:20px">';
      html += '<div style="text-align:center;padding:14px;border-radius:14px;background:#0c173680;border:1px solid #20305f"><b style="font-size:22px">' + todaySess + '</b><div style="font-size:12px;color:#8faad4;margin-top:4px">' + (isAr ? 'جلسات اليوم' : 'Sessions today') + '</div></div>';
      html += '<div style="text-align:center;padding:14px;border-radius:14px;background:#0c173680;border:1px solid #20305f"><b style="font-size:22px">' + (totalMin >= 60 ? Math.floor(totalMin/60) + 'h' : totalMin + 'm') + '</b><div style="font-size:12px;color:#8faad4;margin-top:4px">' + (isAr ? 'إجمالي التركيز' : 'Total focus') + '</div></div>';
      html += '</div>';
      body.innerHTML = html;
      body.querySelectorAll('.w3focus-preset').forEach(btn => {
        btn.onclick = () => {
          let m = +btn.dataset.m;
          if (m === 0) { const c = prompt(isAr ? 'كم دقيقة؟' : 'How many minutes?', '30'); m = parseInt(c) || 25; }
          startFocus(m);
          closeModal();
        };
      });
    });
  }

  // wire floating timer buttons
  setTimeout(() => {
    const pauseBtn = document.getElementById('ff-pause');
    const stopBtn = document.getElementById('ff-stop');
    if (pauseBtn) pauseBtn.onclick = () => {
      if (focusPaused) { focusPaused = false; focusTimer = setInterval(ffTick, 1000); pauseBtn.textContent = '⏸'; }
      else { focusPaused = true; clearInterval(focusTimer); pauseBtn.textContent = '▶'; }
    };
    if (stopBtn) stopBtn.onclick = () => ffStop(false);
  }, 100);

  // ── 7. Voice + File: injected into the agent composer ──
  function initAgentVoiceFile() {
    const composer = document.querySelector('#chatbox .composer');
    if (!composer || composer.querySelector('.w3composer-extra')) return;

    const extra = document.createElement('div');
    extra.className = 'w3composer-extra';

    // file attach
    const fileLabel = document.createElement('label');
    fileLabel.className = 'w3file-label';
    fileLabel.innerHTML = '📎 Attach<input type="file" accept=".txt,.md,.csv,.json,.py,.java,.c,.cpp,.js,.html,.pdf,.docx,.xlsx,.xls,.pptx">';
    const fileInput = fileLabel.querySelector('input');
    const fileStatus = document.createElement('span');
    fileStatus.style.cssText = 'font-size:12px;color:#dd750d';

    fileInput.onchange = async () => {
      const f = fileInput.files[0];
      if (!f) return;
      try {
        window._waqtAttachment = await readFile(f);
        fileStatus.textContent = '✅ ' + f.name;
      } catch (e) { fileStatus.textContent = '❌ ' + e.message; window._waqtAttachment = ''; }
    };

    // voice button
    const mic = document.createElement('button');
    mic.className = 'w3voice';
    mic.type = 'button';
    mic.setAttribute('aria-label', 'Record voice');
    mic.title = 'Tap to speak';
    mic.textContent = '🎙️';

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null, recording = false;
    const ta = composer.querySelector('textarea');

    if (!SR) {
      mic.disabled = true;
      mic.title = 'Voice not supported';
    } else {
      mic.onclick = () => {
        if (recording) { recognition.stop(); return; }
        recognition = new SR();
        recognition.lang = _sl();
        recognition.interimResults = true;
        recognition.continuous = true;
        let final = ta.value;
        recognition.onresult = e => {
          let interim = '';
          for (let i = e.resultIndex; i < e.results.length; i++) {
            if (e.results[i].isFinal) final += (final ? ' ' : '') + e.results[i][0].transcript;
            else interim += e.results[i][0].transcript;
          }
          ta.value = final + (interim ? ' ' + interim : '');
        };
        recognition.onend = () => { recording = false; mic.classList.remove('recording'); };
        recognition.onerror = () => { recording = false; mic.classList.remove('recording'); };
        recognition.start();
        recording = true;
        mic.classList.add('recording');
      };
    }

    extra.appendChild(mic);
    extra.appendChild(fileLabel);
    extra.appendChild(fileStatus);
    composer.appendChild(extra);

    // intercept the Send button to prepend the file content
    const sendBtn = document.getElementById('send');
    if (sendBtn && !sendBtn._w3patched) {
      sendBtn._w3patched = true;
      sendBtn.addEventListener('click', () => {
        if (window._waqtAttachment && ta) {
          const prefix = '📎 [Attached file content]:\n' + window._waqtAttachment.slice(0, 3500) + '\n\n';
          ta.value = prefix + ta.value;
          window._waqtAttachment = '';
          fileStatus.textContent = '';
          fileInput.value = '';
        }
      }, true);
    }
  }

  // observe the chatbox becoming visible to inject voice+file
  const chatbox = document.getElementById('chatbox');
  if (chatbox) {
    new MutationObserver(() => { if (!chatbox.hidden) initAgentVoiceFile(); }).observe(chatbox, { attributes: true, attributeFilter: ['hidden'] });
    if (!chatbox.hidden) initAgentVoiceFile();
  }

  // re-render cards on language change
  window.addEventListener('waqt-lang', () => {
    const grid = document.getElementById('w3tools');
    if (grid) { grid.innerHTML = ''; init(); }
  });

  // ── Boot ──
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
