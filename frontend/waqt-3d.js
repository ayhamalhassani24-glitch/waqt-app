/* WAQT 3D layer: the live logo clock, hero parallax and pane turns.
   Additive only: if anything here fails, the page keeps working exactly as before. */
(() => {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => document.querySelector(s);
  const start = () => { try { hero(); panes(); team(); feedback(); reveal(); scene(); } catch (e) { console.warn('3D layer off:', e); } };

  /* ---------- feedback: the panel tilts, the stars spin as they light ---------- */
  function feedback() {
    const box = $('#feedback .box');
    if (!box) return;
    box.querySelectorAll('.field').forEach((f, i) => f.style.setProperty('--d', i));
    const btn = box.querySelector('.btn.wide'); if (btn) btn.style.setProperty('--d', 2);
    const note = box.querySelector(':scope > .note'); if (note) note.style.setProperty('--d', 3);
    if (RM) return;

    box.addEventListener('pointermove', e => {
      const r = box.getBoundingClientRect();
      box.style.setProperty('--tx', ((e.clientX - r.left) / r.width - .5) * 7);
      box.style.setProperty('--ty', ((e.clientY - r.top) / r.height - .5) * 5);
    }, { passive: true });
    box.addEventListener('pointerleave', () => { box.style.setProperty('--tx', 0); box.style.setProperty('--ty', 0); });

    const stars = box.querySelector('.rate .stars');
    if (!stars) return;
    stars.addEventListener('animationend', e => e.target.classList.remove('w3pop'));
    stars.addEventListener('click', () => setTimeout(() => {
      [...stars.children].forEach((b, i) => {
        b.classList.remove('w3pop');
        if (b.classList.contains('on')) setTimeout(() => b.classList.add('w3pop'), i * 70);
      });
    }, 0));
  }

  /* ---------- the team on a turning ring, as on the concept page ---------- */
  function team() {
    const grid = $('#fgrid');
    if (!grid) return;
    const COL = ['#dd750d', '#4d63ae', '#2bb3a3', '#7b5cd6', '#e0457b'];
    let ring, idx = 0, auto = null, step = 72;

    const turn = () => { ring.style.transform = `translateZ(calc(var(--rz) * -1)) rotateY(${-idx * step}deg)`; };
    const stop = () => { clearInterval(auto); auto = null; };
    const play = () => { if (RM || auto || !ring) return; auto = setInterval(() => { idx++; turn(); }, 3200); };

    const build = () => {
      const cards = [...grid.querySelectorAll('.fcard')];
      if (!cards.length) return false;
      step = 360 / cards.length;

      const wrap = document.createElement('div');
      wrap.className = 'w3ring-wrap';
      ring = document.createElement('div');
      ring.className = 'w3ring';

      cards.forEach((c, i) => {
        const card = document.createElement('div');
        card.className = 'w3card';
        card.style.setProperty('--c', COL[i % COL.length]);
        card.style.transform = `rotateY(${i * step}deg) translateZ(var(--rz))`;
        const av = document.createElement('div');
        av.className = 'w3av';
        av.textContent = (c.querySelector('.fav') || {}).textContent || '';
        const name = document.createElement('b');
        name.textContent = (c.querySelector('b') || {}).textContent || '';
        const role = document.createElement('span');
        role.textContent = (c.querySelector('span') || {}).textContent || '';
        card.append(av, name, role);
        ring.append(card);
      });

      // dots show where you are on the ring
      const ctl = document.createElement('div');
      ctl.className = 'w3ring-ctl';
      const dots = cards.map((c, i) => {
        const d = document.createElement('button');
        d.type = 'button'; d.className = 'w3dot';
        d.setAttribute('aria-label', 'Show ' + ((c.querySelector('b') || {}).textContent || 'card ' + (i + 1)));
        d.onclick = () => { idx = i + Math.round((idx - i) / cards.length) * cards.length; turn(); stop(); };
        ctl.append(d); return d;
      });
      const mark = () => {
        const at = ((idx % cards.length) + cards.length) % cards.length;
        dots.forEach((d, i) => d.classList.toggle('on', i === at));
        ring.setAttribute('aria-label', 'Showing ' + ((cards[at].querySelector('b') || {}).textContent || ''));
      };
      const show = () => { turn(); mark(); };

      wrap.append(ring);
      const hint = document.createElement('p');
      hint.className = 'w3hint';
      hint.textContent = 'Swipe to meet the team';
      grid.after(wrap, ctl, hint);
      grid.hidden = true;            // the flat grid stays in the page for anything without 3D
      document.body.classList.add('hasring');

      const rz = () => ring.style.setProperty('--rz', (innerWidth < 700 ? 240 : 310) + 'px');
      rz(); addEventListener('resize', rz); show();

      // swipe with a finger, drag with the mouse, or use the arrow keys
      const DEG = .32;                        // degrees of turn per pixel dragged
      let id = null, x0 = 0, dx = 0, moved = false;
      wrap.tabIndex = 0;
      wrap.setAttribute('role', 'group');
      wrap.addEventListener('pointerdown', e => {
        if (id !== null) return;
        id = e.pointerId; x0 = e.clientX; dx = 0; moved = false;
        stop(); wrap.classList.add('w3grab'); ring.style.transition = 'none';
        wrap.setPointerCapture(id);
      });
      wrap.addEventListener('pointermove', e => {
        if (e.pointerId !== id) return;
        dx = e.clientX - x0;
        if (Math.abs(dx) > 4) moved = true;
        ring.style.transform = `translateZ(calc(var(--rz) * -1)) rotateY(${-idx * step + dx * DEG}deg)`;
      });
      const release = e => {
        if (e.pointerId !== id) return;
        wrap.releasePointerCapture(id); id = null;
        wrap.classList.remove('w3grab'); ring.style.transition = '';
        if (moved) {
          // a flick of a third of a card is enough to move on
          const by = dx * DEG / step;
          idx -= Math.abs(by) > .33 ? (by > 0 ? Math.max(1, Math.round(by)) : Math.min(-1, Math.round(by))) : 0;
        }
        show();
      };
      wrap.addEventListener('pointerup', release);
      wrap.addEventListener('pointercancel', release);
      wrap.addEventListener('keydown', e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault(); stop(); idx += e.key === 'ArrowRight' ? 1 : -1; show();
      });
      wrap.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') stop(); });
      const ticker = setInterval(() => { if (auto) mark(); }, 400);
      addEventListener('pagehide', () => { clearInterval(ticker); stop(); });
      return true;
    };

    if (!build()) {
      // the app fills the grid from its own script, so wait for the cards to land
      const mo = new MutationObserver(() => { if (build()) { mo.disconnect(); play(); } });
      mo.observe(grid, { childList: true });
      return;
    }
    const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? play() : stop()), { threshold: .2 });
    io.observe(grid.parentElement);
  }

  /* ---------- founders and feedback turn in as they come into view ---------- */
  function reveal() {
    const mark = () => {
      document.querySelectorAll('#fgrid .fcard').forEach((c, i) => c.style.setProperty('--d', i));
      document.querySelectorAll('#feedback .rate .stars button').forEach((b, i) => b.style.setProperty('--d', i));
    };
    mark();
    // both grids are filled by the app's own script, so pick the children up when they land
    ['#fgrid', '#feedback .rate .stars'].forEach(sel => {
      const el = document.querySelector(sel);
      if (el) new MutationObserver(mark).observe(el, { childList: true });
    });
    if (RM) return;
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in3d');
      setTimeout(() => e.target.classList.add('w3settled'), 2600);
      io.unobserve(e.target);
    }), { threshold: .12 });
    ['#founders', '#feedback', '#tools'].forEach(sel => { const s = document.querySelector(sel); if (s) io.observe(s); });
  }

  /* ---------- hero: split the headline, parallax the layers ---------- */
  function hero() {
    const h1 = $('.hero h1');
    if (h1 && !h1.querySelector('.w3')) {
      const walk = n => {
        [...n.childNodes].forEach(c => {
          if (c.nodeType === 3 && c.textContent.trim()) {
            const frag = document.createDocumentFragment();
            c.textContent.split(/(\s+)/).forEach(part => {
              if (!part.trim()) return frag.append(part);
              const s = document.createElement('span');
              s.className = 'w3';
              s.textContent = part;
              frag.append(s);
            });
            c.replaceWith(frag);
          } else if (c.nodeType === 1) walk(c);
        });
      };
      walk(h1);
      [...h1.querySelectorAll('.w3')].forEach((w, i) => w.style.setProperty('--d', i));
    }
    document.querySelectorAll('.hero .stats>div').forEach((d, i) => d.style.setProperty('--d', i));
    const hr = $('.hero');
    if (hr && !RM && matchMedia('(hover:hover) and (pointer:fine)').matches) {
      addEventListener('pointermove', e => {
        const r = hr.getBoundingClientRect();
        if (r.bottom < 0) return;
        hr.style.setProperty('--hx', (((e.clientX - r.left) / r.width - .5) * 10).toFixed(2));
        hr.style.setProperty('--hy', (((e.clientY - r.top) / r.height - .5) * 7).toFixed(2));
      }, { passive: true });
      addEventListener('pointerleave', () => { hr.style.removeProperty('--hx'); hr.style.removeProperty('--hy'); });
    }
  }

  /* ---------- the planner and agent panes turn like a cube ---------- */
  let onMode = () => {};
  function panes() {
    document.querySelectorAll('.band.mode').forEach(sec => {
      sec.querySelectorAll('.box').forEach((b, i) => b.style.setProperty('--d', i));
      new MutationObserver(() => {
        if (sec.hidden) return;
        onMode(sec.id);
        if (RM) return;
        sec.classList.remove('in3d');
        void sec.offsetWidth;
        sec.classList.add('in3d');
      }).observe(sec, { attributes: true, attributeFilter: ['hidden'] });
    });
  }

  /* ---------- the live 3D clock, built from the Waqt logo ---------- */
  function scene() {
    const T = window.THREE;
    const cv = $('#bg3d');
    if (!T || !cv) return;
    const host = document.querySelector('.hero .wrap') || document.querySelector('.hero') || document.body;
    host.prepend(cv);
    document.body.classList.add('has3d');
    const R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, 2.5));
    const P = { deep: 0x090d22, navy: 0x1c2458, ice: 0xd0deff, major: 0xafc2ee, minor: 0x4d63ae, orange: 0xdd750d };
    const S = new T.Scene(); S.fog = new T.Fog(0x050816, 16, 46);
    const cam = new T.PerspectiveCamera(42, 1, .1, 120);
    S.add(new T.AmbientLight(0x8aa0e0, .45));
    const key = new T.DirectionalLight(0xffffff, 1.15); key.position.set(-6, 9, 10); S.add(key);
    const rim = new T.PointLight(P.minor, 3, 30); rim.position.set(-5, 4, 3); S.add(rim);
    const warm = new T.PointLight(P.orange, 1.6, 22); warm.position.set(5, -3, 5); S.add(warm);
    const std = (c, o = {}) => new T.MeshStandardMaterial({ color: c, ...o });
    const basic = (c, o = {}) => new T.MeshBasicMaterial({ color: c, transparent: true, ...o });
    const glowTex = (rgb, a) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); };
    const glow = (rgb, a, s) => { const m = new T.Sprite(new T.SpriteMaterial({ map: glowTex(rgb, a), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); m.scale.set(s, s, 1); return m; };

    const grid = new T.GridHelper(120, 80, 0x2a3770, 0x141a40); grid.material.transparent = true; grid.material.opacity = .3; grid.position.y = -5.2; S.add(grid);

    const core = new T.Group(); S.add(core);
    const halo = glow('38,50,110', .4, 10.5); halo.position.set(0, 0, -.8); core.add(halo);
    const body = new T.Mesh(new T.CylinderGeometry(2.62, 2.72, .46, 128), std(0x0e1436, { metalness: .9, roughness: .26 })); body.rotation.x = Math.PI / 2; body.position.z = -.26; core.add(body);
    const bezel = new T.Mesh(new T.TorusGeometry(2.6, .1, 28, 180), std(0x161d48, { metalness: 1, roughness: .16 })); bezel.position.z = .02; core.add(bezel);
    const hair = new T.Mesh(new T.TorusGeometry(2.48, .012, 8, 220), basic(P.major, { opacity: .8 })); hair.position.z = .05; core.add(hair);
    const faceMat = new T.MeshBasicMaterial({ color: P.deep });
    core.add(new T.Mesh(new T.CircleGeometry(2.46, 128), faceMat));
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d');
      x.drawImage(im, 0, 0, 2048, 2048);
      try {
        const id = x.getImageData(0, 0, 2048, 2048), px = id.data;
        for (let i = 0; i < px.length; i += 4) {
          const l = (px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11) / 255;
          const q = Math.min(Math.max((l - .3) / .4, 0), 1), f = .55 + .55 * q * q * (3 - 2 * q);
          px[i] = Math.min(255, px[i] * f); px[i + 1] = Math.min(255, px[i + 1] * f); px[i + 2] = Math.min(255, px[i + 2] * f);
        }
        x.putImageData(id, 0, 0);
      } catch (e) { /* keep the plain drawing */ }
      const tx = new T.CanvasTexture(c); tx.anisotropy = R.capabilities.getMaxAnisotropy();
      faceMat.map = tx; faceMat.color.set(0xffffff); faceMat.needsUpdate = true;
    };
    im.src = 'logo.svg';
    const k = 2.46 / 256;

    class Arc extends T.Curve {
      constructor(r, from, len) { super(); this.r = r; this.f = from; this.l = len; }
      getPoint(t, o = new T.Vector3()) { const a = this.f - t * this.l; return o.set(Math.cos(a) * this.r, Math.sin(a) * this.r, .07); }
    }
    const ARC = new Arc(224.77 * k, Math.PI / 2, Math.PI * .733);
    const arcCore = new T.Mesh(new T.TubeGeometry(ARC, 240, .03, 10, false), basic(0xf0862a, { opacity: 1 })); core.add(arcCore);
    const arcGlow = new T.Mesh(new T.TubeGeometry(ARC, 240, .11, 10, false), basic(P.orange, { opacity: .32, blending: T.AdditiveBlending, depthWrite: false })); core.add(arcGlow);
    const comet = glow('255,160,60', 1, .7); core.add(comet);
    const head = new T.Mesh(new T.SphereGeometry(.07, 20, 20), basic(0xffc078)); core.add(head);

    const dots = Array.from({ length: 60 }, (_, i) => {
      const a = Math.PI / 2 - i / 60 * Math.PI * 2, big = i % 5 === 0;
      const m = new T.Mesh(new T.CircleGeometry(big ? .045 : .028, 16), basic(big ? P.major : P.minor, { opacity: .5 }));
      m.position.set(Math.cos(a) * 2.33, Math.sin(a) * 2.33, .06); core.add(m); return m;
    });

    const hand = (len, w, tail, mat, z) => { const g = new T.BoxGeometry(w, len + tail, .06); g.translate(0, (len - tail) / 2, 0); const m = new T.Mesh(g, mat); m.position.z = z; core.add(m); return m; };
    const iceMat = std(P.ice, { metalness: .5, roughness: .25, emissive: P.minor, emissiveIntensity: .35 });
    const hH = hand(1.05, .12, .18, iceMat, .12), hM = hand(1.6, .075, .22, iceMat, .17);
    const hS = hand(1.85, .022, .42, basic(0xff9a3c), .22);
    const tip = glow('255,150,60', .9, .55); tip.position.set(0, 1.85, .02); hS.add(tip);
    const hub = new T.Mesh(new T.CylinderGeometry(.13, .13, .1, 40), std(P.navy, { metalness: .9, roughness: .2 })); hub.rotation.x = Math.PI / 2; hub.position.z = .27; core.add(hub);
    const hubRing = new T.Mesh(new T.TorusGeometry(.13, .025, 10, 40), basic(P.orange)); hubRing.position.z = .32; core.add(hubRing);

    const th = .55, Rs = 2.46 / Math.sin(th);
    const dome = new T.Mesh(new T.SphereGeometry(Rs, 96, 24, 0, Math.PI * 2, 0, th), new T.MeshPhongMaterial({ color: 0x9fb6ff, transparent: true, opacity: .07, shininess: 160, specular: 0xd0deff, depthWrite: false }));
    dome.rotation.x = Math.PI / 2; dome.position.z = -Rs * Math.cos(th) + .04; dome.scale.set(1, .55, 1); core.add(dome);

    const loop = (r, n) => new T.BufferGeometry().setFromPoints(Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0); }));
    const dash = new T.LineLoop(loop(2.98, 240), new T.LineDashedMaterial({ color: P.minor, dashSize: .09, gapSize: .07, transparent: true, opacity: .9 })); dash.computeLineDistances(); dash.position.z = -.05; core.add(dash);
    const segs = new T.Group(); core.add(segs);
    for (let i = 0; i < 12; i++) { const s = new T.Mesh(new T.TorusGeometry(3.24, .016, 6, 24, Math.PI / 9), basic(P.major, { opacity: .5 })); s.rotation.z = i * Math.PI / 6; segs.add(s); }
    const sweep = new T.Mesh(new T.TorusGeometry(3.46, .022, 8, 80, Math.PI / 2.6), basic(P.orange, { opacity: .85 })); core.add(sweep);
    sweep.add(new T.Mesh(new T.TorusGeometry(3.46, .09, 8, 80, Math.PI / 2.6), basic(P.orange, { opacity: .18, blending: T.AdditiveBlending, depthWrite: false })));

    const orbits = [[3.95, 1.15, .35, P.minor], [4.45, 1.75, -.55, P.major]].map(([r, x, z, c]) => { const g = new T.Group(); g.rotation.set(x, 0, z); g.add(new T.Mesh(new T.TorusGeometry(r, .01, 6, 220), basic(c, { opacity: .4 }))); core.add(g); return { g, r }; });
    const orbs = [['255,150,60', P.orange], ['208,222,255', P.ice], ['175,194,238', P.major], ['255,150,60', P.orange]].map(([rgb, c], i) => {
      const o = orbits[i % 2], m = new T.Group();
      m.add(new T.Mesh(new T.SphereGeometry(.1, 20, 20), basic(c))); m.add(glow(rgb, .9, .9)); o.g.add(m);
      return { m, o, ph: i * 1.9, sp: .4 + i * .08 };
    });

    const starTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.22, 'rgba(214,226,255,.85)'); g.addColorStop(1, 'rgba(214,226,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
    const stars = [];
    const mkStars = (n, place, size, parent) => {
      for (let j = 0; j < 3; j++) {
        const p = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) p.set(place(), i * 3);
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3));
        const m = new T.Points(g, new T.PointsMaterial({ map: starTex, color: 0xffffff, size, transparent: true, opacity: .8, depthWrite: false, blending: T.AdditiveBlending }));
        parent.add(m); stars.push({ m, ph: j * 2.1 + Math.random(), sp: 1.1 + j * .55 });
      }
    };
    mkStars(30, () => { const r = .35 + Math.sqrt(Math.random()) * 1.85, a = Math.random() * 6.2832; return [Math.cos(a) * r, Math.sin(a) * r, .08]; }, .095, core);
    mkStars(260, () => [(Math.random() - .5) * 70, (Math.random() - .15) * 38, (Math.random() - .9) * 42], .17, S);

    const SHOTS = { top: [0, 1.2, 13, 0], planner: [0, 1.2, 13, 0], agent: [3.5, -.4, 11, .6], founders: [-3, 2.6, 14, -.5], feedback: [1.5, 3.2, 12, .3] };
    let shot = SHOTS.top.slice(), tgt = SHOTS.top.slice(), spin = 0, mx = 0, my = 0, coreX = 0, coreY = 0;
    onMode = id => { tgt = SHOTS[id] || SHOTS.top; spin += Math.PI * 1.2; };
    addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
    // the solid outer ring of the clock at scale 1; the faint orbits beyond it may bleed
    const R0 = 3.7;
    const size = () => {
      const w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight;
      R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
      const mob = w < 760;
      const wpp = 2 * 13 * Math.tan(21 * Math.PI / 180) / h;   // world units per pixel at the clock's depth
      const pad = mob ? 10 : 20;

      // the biggest circle that clears the hero's text and floating tiles
      let cx = w / 2, cy = h / 2, rPx = Math.min(w, h) / 2 - pad, keepLeft = 0;
      if (!mob) {
        const box = cv.getBoundingClientRect(), keep = [];
        const add = e => {
          const r = e && e.getBoundingClientRect();
          if (r && r.width > 1 && r.height > 1) keep.push([r.left - box.left, r.top - box.top, r.right - box.left, r.bottom - box.top]);
        };
        add(document.querySelector('.hero .wrap>div'));                  // the column of text
        document.querySelectorAll('.hero .stats>div').forEach(add);      // the tiles that float free
        keepLeft = keep.length ? keep[0][2] : w * .5;
        const away = (x, y, b) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3]));
        rPx = 0;
        for (let i = 0; i <= 48; i++) for (let j = 0; j <= 30; j++) {
          const x = keepLeft + (w - keepLeft) * i / 48, y = h * j / 30;
          let r = Math.min(x - keepLeft, w - x, y, h - y) - pad;
          for (const b of keep) { if (r <= rPx) break; r = Math.min(r, away(x, y, b) - pad); }
          if (r > rPx) { rPx = r; cx = x; cy = y; }
        }
        rPx = Math.max(60, rPx);
      }
      // the camera looks part of the way toward the clock, so aim past where it should land
      coreX = (cx - w / 2) * wpp / .55;
      coreY = (h / 2 - cy) * wpp / .5;
      core.scale.setScalar(Math.max(.45, Math.min(2.4, rPx * wpp / R0)));
    };
    new ResizeObserver(() => size()).observe(cv);
    size(); addEventListener('resize', size);
    setTimeout(size, 2800);   // the hero tiles land after their entry, so measure the room again

    const arcN = arcCore.geometry.index.count, glowN = arcGlow.geometry.index.count;
    const t0 = performance.now(); let last = t0, vis = true, slow = 0;
    document.addEventListener('visibilitychange', () => { vis = !document.hidden; });
    const frame = now => {
      const dt = Math.min((now - last) / 1000, .05), t = (now - t0) / 1000; last = now;
      const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = d.getHours() % 12 + m / 60;
      hS.rotation.z = -s / 60 * 6.2832; hM.rotation.z = -m / 60 * 6.2832; hH.rotation.z = -h / 12 * 6.2832;
      const sf = s / 60;
      dots.forEach((o, i) => { const df = ((sf - i / 60) % 1 + 1) % 1, lit = df < .18 ? 1 - df / .18 : 0; o.material.opacity = .35 + .65 * lit; o.scale.setScalar(1 + lit * .9); });
      const sc = 0;
      const fill = RM ? 1 : 1 - Math.pow(1 - Math.min(Math.max((t - .4) / 1.8, 0), 1), 3);
      arcCore.geometry.setDrawRange(0, Math.floor(arcN * fill / 6) * 6);
      arcGlow.geometry.setDrawRange(0, Math.floor(glowN * fill / 6) * 6);
      head.position.copy(ARC.getPoint(Math.max(fill, .001))); head.visible = fill > .01;
      const ct = RM ? 1 : ((t % 3.2) / 3.2) * fill;
      comet.position.copy(ARC.getPoint(Math.max(ct, .001)));
      comet.material.opacity = RM ? 0 : Math.sin(Math.PI * ((t % 3.2) / 3.2));
      if (!RM) {
        for (let i = 0; i < 4; i++) shot[i] += (tgt[i] - shot[i]) * .04;
        spin *= .94;
        const intro = 1 - Math.pow(1 - Math.min(t / 1.8, 1), 3);
        core.position.set(coreX + sc * 7, coreY + sc * 3 + Math.sin(t * .8) * .12, -sc * 12);
        core.rotation.set(-.15 + my * .12, shot[3] + mx * .25 + spin + (1 - intro) * -3, 0);
        dash.rotation.z += dt * .08; segs.rotation.z -= dt * .05; sweep.rotation.z -= dt * .8;
        orbits.forEach((o, i) => o.g.rotation.y += dt * (.12 + i * .05));
        orbs.forEach(o => { const a = o.ph + t * o.sp; o.m.position.set(Math.cos(a) * o.o.r, Math.sin(a) * o.o.r, 0); });
        halo.material.opacity = .85 + Math.sin(t * 1.3) * .15;
        stars.forEach(o => o.m.material.opacity = .25 + .75 * (.5 + .5 * Math.sin(t * o.sp + o.ph)));
        grid.position.z = (t * 1.2) % 1.5;
        warm.intensity = 1.4 + Math.sin(t * 1.6) * .3;
      } else {
        core.position.set(coreX, coreY, 0); core.rotation.set(-.15, shot[3], 0);
        orbs.forEach(o => o.m.position.set(Math.cos(o.ph) * o.o.r, Math.sin(o.ph) * o.o.r, 0));
      }
      cam.position.set(shot[0] + mx * .6, shot[1] - my * .4 - sc * 1.2, shot[2]);
      cam.lookAt(coreX * .45, coreY * .5 - sc * .6, 0);
      R.render(S, cam);
    };
    const run = now => { if (vis) { if (RM) { if (now - slow > 950) { slow = now; frame(now); } } else frame(now); } requestAnimationFrame(run); };
    addEventListener('scroll', () => { if (RM && vis) frame(performance.now()); }, { passive: true });
    requestAnimationFrame(run);
  }

  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start);
  else start();
})();
