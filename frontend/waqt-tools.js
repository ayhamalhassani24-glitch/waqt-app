// Waqt Study Tools: Smart Recovery, AI Exam Coach, Upload & Understand, Voice + File
// Talks to /api/ask directly (the main app's helpers are block-scoped and unreachable).
(function () {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const token = () => { try { return localStorage.getItem('waqtSession'); } catch { return null; } };
  const plan = () => { try { return JSON.parse(localStorage.getItem('waqt')); } catch { return null; } };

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
      modalBg.innerHTML = '<div class="w3modal"><div class="w3modal-head"><h3></h3><button class="w3modal-close" aria-label="Close">×</button></div><div class="w3modal-body"></div></div>';
      document.body.appendChild(modalBg);
      modalBg.querySelector('.w3modal-close').onclick = closeModal;
      modalBg.addEventListener('click', e => { if (e.target === modalBg) closeModal(); });
    }
    modalBg.querySelector('h3').textContent = title;
    const body = modalBg.querySelector('.w3modal-body');
    body.innerHTML = '';
    buildBody(body);
    requestAnimationFrame(() => modalBg.classList.add('on'));
  }
  function closeModal() { if (modalBg) modalBg.classList.remove('on'); }

  // ── File reader helper ──
  function readFile(file) {
    return new Promise((res, rej) => {
      if (file.size > 2e6) { rej(new Error('File too large (max 2 MB)')); return; }
      const reader = new FileReader();
      reader.onload = () => res(reader.result);
      reader.onerror = () => rej(new Error('Could not read file'));
      if (/^(text\/|application\/json|application\/xml)/.test(file.type) || /\.(txt|md|csv|json|xml|py|java|c|cpp|js|html|css)$/i.test(file.name)) {
        reader.readAsText(file);
      } else {
        reader.readAsText(file);
      }
    });
  }

  // ── Build tool cards ──
  const TOOLS = [
    { id: 'recovery', icon: '⚡', color: '#e04545', title: 'Smart Recovery', desc: 'Falling behind? Get a realistic catch-up plan based on your tasks.', badge: 'AI' },
    { id: 'coach',    icon: '🎯', color: '#4d63ae', title: 'AI Exam Coach', desc: 'Upload your material and get quizzed at 3 difficulty levels.', badge: '3 levels' },
    { id: 'understand', icon: '📚', color: '#2bb3a3', title: 'Upload & Understand', desc: 'Drop a file and Waqt explains it in plain English.', badge: 'Upload' },
    { id: 'voice',   icon: '🎙️', color: '#7b5cd6', title: 'Voice + File', desc: 'Talk to the AI agent by voice and attach files.', badge: 'Voice' }
  ];

  function init() {
    const section = document.getElementById('tools');
    if (section) return;

    // create the tools section before founders
    const founders = document.getElementById('founders');
    if (!founders) return;
    const sec = document.createElement('section');
    sec.className = 'band mode';
    sec.id = 'tools';
    sec.innerHTML = '<div class="wrap"><div class="panel-head"><span class="pill">Study Tools</span><h2>AI-powered study tools</h2></div><p class="lede">Smart tools that use your course material to help you study, recover and ace your exams.</p><div class="w3tools" id="w3tools"></div></div>';
    founders.parentElement.insertBefore(sec, founders);

    const grid = sec.querySelector('#w3tools');
    TOOLS.forEach((t, i) => {
      const card = document.createElement('div');
      card.className = 'w3tool';
      card.style.setProperty('--d', i);
      card.style.setProperty('--tc', t.color);
      card.innerHTML = `<div class="w3tool-icon">${t.icon}</div><b>${t.title}</b><p>${t.desc}</p><span class="w3badge">${t.badge}</span>`;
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
      case 'voice':    openVoice(); break;
    }
  }

  // ── 1. Smart Recovery ──
  function openRecovery() {
    openModal('⚡ Smart Recovery', body => {
      const p = plan();
      if (!p || !p.tasks || !p.tasks.length) {
        body.innerHTML = '<p style="color:#8faad4">Add tasks to your planner first (Option 1 above), then come back here for a recovery plan.</p>';
        return;
      }
      body.innerHTML = '<p style="color:#8faad4;margin-bottom:16px">Waqt will analyse your planner and build a catch-up plan based on your deadlines and available hours.</p>';
      const ans = document.createElement('div');
      ans.className = 'w3answer';
      const btn = document.createElement('button');
      btn.className = 'w3submit';
      btn.textContent = 'Build my recovery plan';
      btn.onclick = async () => {
        btn.disabled = true;
        ans.textContent = '';
        try {
          const d = await api('ask', { purpose: 'recovery' , question: 'Analyse my planner and build a recovery plan.' });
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
    openModal('🎯 AI Exam Coach', body => {
      let level = 1, material = '', file = null, messages = [];

      body.innerHTML = `
        <div class="w3field"><label>Upload your course material</label>
          <div class="w3drop" id="w3coach-drop"><div class="w3drop-icon">📄</div>Drop a file here or click to browse<input type="file" accept=".txt,.md,.csv,.json,.py,.java,.c,.cpp,.js,.html,.pdf,.doc,.docx" hidden></div>
          <p id="w3coach-fname" style="font-size:13px;color:#dd750d;margin-top:6px"></p></div>
        <div class="w3field"><label>Or paste material directly</label>
          <textarea rows="4" id="w3coach-text" placeholder="Paste your notes, slides text, or chapter content here…"></textarea></div>
        <label style="font-size:13px;color:#8faad4;margin-bottom:6px;display:block">Difficulty level</label>
        <div class="w3levels"><div class="w3lv on" data-l="1">🟢 Basic</div><div class="w3lv" data-l="2">🟡 Medium</div><div class="w3lv" data-l="3">🔴 Hard</div></div>`;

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
        try { material = await readFile(f); file = f; fname.textContent = '✅ ' + f.name; }
        catch (e) { fname.textContent = '❌ ' + e.message; }
      }
      lvls.forEach(l => l.onclick = () => { level = +l.dataset.l; lvls.forEach(x => x.classList.toggle('on', x === l)); });

      const ans = document.createElement('div');
      ans.className = 'w3answer';
      const chatArea = document.createElement('div');
      chatArea.style.cssText = 'margin-top:14px';

      const btn = document.createElement('button');
      btn.className = 'w3submit';
      btn.textContent = 'Start coaching';
      btn.onclick = async () => {
        const mat = material || ta.value.trim();
        if (!mat) { fname.textContent = '❌ Upload or paste material first'; return; }
        btn.disabled = true;
        ans.textContent = '';
        messages = [{ role: 'user', content: 'Start quizzing me.' }];
        try {
          const d = await api('ask', { purpose: 'coach', material: mat, level, messages });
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
    row.style.cssText = 'display:flex;gap:8px;margin-top:10px';
    const inp = document.createElement('textarea');
    inp.rows = 2;
    inp.placeholder = 'Your answer…';
    inp.style.cssText = 'flex:1;background:#0a1230;border:1px solid #1e3060;border-radius:12px;color:#e0e8ff;padding:10px 12px;font:inherit;font-size:14px;resize:none';
    const send = document.createElement('button');
    send.className = 'w3submit';
    send.style.cssText = 'width:auto;padding:10px 18px';
    send.textContent = 'Send';
    send.onclick = async () => {
      const txt = inp.value.trim();
      if (!txt) return;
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
    row.appendChild(inp);
    row.appendChild(send);
    container.appendChild(row);
  }

  // ── 3. Upload & Understand ──
  function openUnderstand() {
    openModal('📚 Upload & Understand', body => {
      let material = '';
      body.innerHTML = `
        <div class="w3field"><label>Upload a file to understand</label>
          <div class="w3drop" id="w3und-drop"><div class="w3drop-icon">📂</div>Drop a file here or click to browse<input type="file" accept=".txt,.md,.csv,.json,.py,.java,.c,.cpp,.js,.html" hidden></div>
          <p id="w3und-fname" style="font-size:13px;color:#dd750d;margin-top:6px"></p></div>
        <div class="w3field"><label>Or paste the content</label>
          <textarea rows="5" id="w3und-text" placeholder="Paste lecture notes, code, or any text you want explained…"></textarea></div>
        <div class="w3field"><label>What do you want to know? (optional)</label>
          <textarea rows="2" id="w3und-q" placeholder="e.g. Explain the main concepts, Summarize this chapter…"></textarea></div>`;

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
        try { material = await readFile(f); fname.textContent = '✅ ' + f.name; }
        catch (e) { fname.textContent = '❌ ' + e.message; }
      }

      const ans = document.createElement('div');
      ans.className = 'w3answer';
      const btn = document.createElement('button');
      btn.className = 'w3submit';
      btn.textContent = 'Explain this';
      btn.onclick = async () => {
        const mat = material || ta.value.trim();
        if (!mat) { fname.textContent = '❌ Upload or paste something first'; return; }
        btn.disabled = true;
        ans.textContent = '';
        try {
          const d = await api('ask', { purpose: 'understand', material: mat, question: q.value.trim() || 'Explain this material clearly.' });
          await pollJob(d.jobId, ans);
        } catch (e) { ans.textContent = e.message; ans.classList.add('error'); }
        btn.disabled = false;
      };
      body.appendChild(btn);
      body.appendChild(ans);
    });
  }

  // ── 4. Voice + File for agent ──
  function openVoice() {
    openModal('🎙️ Voice + File', body => {
      let fileText = '', recognition = null, recording = false;

      body.innerHTML = `
        <p style="color:#8faad4;margin-bottom:14px">Speak your question or drop a file, then send it to the Waqt agent.</p>
        <div class="w3field"><label>Attach a file (optional)</label>
          <div class="w3drop" id="w3vf-drop"><div class="w3drop-icon">📎</div>Drop a file or click to browse<input type="file" hidden></div>
          <p id="w3vf-fname" style="font-size:13px;color:#dd750d;margin-top:6px"></p></div>
        <div class="w3field"><label>Your message</label>
          <textarea rows="3" id="w3vf-msg" placeholder="Type, or tap the microphone to speak…"></textarea></div>
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px">
          <button class="w3voice" id="w3vf-mic" aria-label="Record voice" title="Tap to speak">🎙️</button>
          <span id="w3vf-status" style="font-size:13px;color:#6880aa">Tap the mic to speak</span>
        </div>`;

      const drop = body.querySelector('#w3vf-drop');
      const inp = drop.querySelector('input');
      const fname = body.querySelector('#w3vf-fname');
      const msg = body.querySelector('#w3vf-msg');
      const mic = body.querySelector('#w3vf-mic');
      const status = body.querySelector('#w3vf-status');

      drop.onclick = () => inp.click();
      drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
      drop.ondragleave = () => drop.classList.remove('over');
      drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) pickFile(e.dataTransfer.files[0]); };
      inp.onchange = () => { if (inp.files[0]) pickFile(inp.files[0]); };
      async function pickFile(f) {
        try { fileText = await readFile(f); fname.textContent = '✅ ' + f.name; }
        catch (e) { fname.textContent = '❌ ' + e.message; }
      }

      // speech recognition
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        mic.disabled = true;
        status.textContent = 'Voice not supported in this browser';
      } else {
        mic.onclick = () => {
          if (recording) { recognition.stop(); return; }
          recognition = new SR();
          recognition.lang = 'en-US';
          recognition.interimResults = true;
          recognition.continuous = true;
          let final = msg.value;
          recognition.onresult = e => {
            let interim = '';
            for (let i = e.resultIndex; i < e.results.length; i++) {
              if (e.results[i].isFinal) final += (final ? ' ' : '') + e.results[i][0].transcript;
              else interim += e.results[i][0].transcript;
            }
            msg.value = final + (interim ? ' ' + interim : '');
          };
          recognition.onend = () => { recording = false; mic.classList.remove('recording'); status.textContent = 'Tap the mic to speak'; };
          recognition.onerror = e => { recording = false; mic.classList.remove('recording'); status.textContent = 'Error: ' + e.error; };
          recognition.start();
          recording = true;
          mic.classList.add('recording');
          status.textContent = 'Listening… tap again to stop';
        };
      }

      const ans = document.createElement('div');
      ans.className = 'w3answer';
      const btn = document.createElement('button');
      btn.className = 'w3submit';
      btn.textContent = 'Send to Waqt';
      btn.onclick = async () => {
        const question = msg.value.trim();
        if (!question && !fileText) return;
        btn.disabled = true;
        ans.textContent = '';
        try {
          const purpose = fileText ? 'understand' : 'recovery';
          const d = await api('ask', { purpose, material: fileText, question: question || 'Explain this.' });
          await pollJob(d.jobId, ans);
        } catch (e) { ans.textContent = e.message; ans.classList.add('error'); }
        btn.disabled = false;
      };
      body.appendChild(btn);
      body.appendChild(ans);
    });
  }

  // ── Boot ──
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
