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
    { id: 'understand', icon: '📚', color: '#2bb3a3', titleKey: 'tool.understand.title', descKey: 'tool.understand.desc', badgeKey: 'tool.understand.badge' }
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
    if (!token()) {
      const gate = document.getElementById('gate-btn');
      if (gate) gate.click();
      return;
    }
    switch (id) {
      case 'recovery': openRecovery(); break;
      case 'coach':    openCoach(); break;
      case 'understand': openUnderstand(); break;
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

  // ── 4. Voice + File: injected into the agent composer ──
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
