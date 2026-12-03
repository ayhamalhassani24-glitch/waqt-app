/* WAQT iOS — native layer. Loaded only inside the app build.
   Gives the app what the website cannot do: real deadline reminders that
   arrive when the app is closed, native status bar and haptics. */
(function () {
  var C = window.Capacitor;
  if (!C || !C.Plugins) return;
  var LN = C.Plugins.LocalNotifications;
  var SB = C.Plugins.StatusBar;
  var AP = C.Plugins.App;
  var HP = C.Plugins.Haptics;

  /* ---------- status bar: light text on Waqt navy ---------- */
  try { SB && SB.setStyle({ style: 'DARK' }); } catch (e) {}

  /* ---------- the website's install prompt has no place here ---------- */
  var kill = function () {
    var b = document.getElementById('installbtn') || document.querySelector('[data-install]');
    if (b) b.remove();
  };
  kill();
  document.addEventListener('DOMContentLoaded', kill);

  /* ---------- deadline reminders ---------- */
  var KEY = 'waqtNotify';
  var asked = false;

  function allowed() { try { return localStorage.getItem(KEY) === 'on'; } catch (e) { return false; } }

  async function ask() {
    if (!LN || asked) return allowed();
    asked = true;
    try {
      var p = await LN.checkPermissions();
      if (p.display !== 'granted') p = await LN.requestPermissions();
      var ok = p.display === 'granted';
      try { localStorage.setItem(KEY, ok ? 'on' : 'off'); } catch (e) {}
      return ok;
    } catch (e) { return false; }
  }

  function at(dateStr, hour) {
    var p = String(dateStr || '').split('-');
    if (p.length !== 3) return null;
    var d = new Date(+p[0], +p[1] - 1, +p[2], hour, 0, 0, 0);
    return isNaN(d) ? null : d;
  }

  function planned() {
    var st = window.st;
    if (!st || !Array.isArray(st.tasks)) return [];
    var out = [], now = Date.now(), id = 1;
    st.tasks.forEach(function (t, i) {
      var due = at(t.due, 8), eve = at(t.due, 19);
      if (eve) eve.setDate(eve.getDate() - 1);
      var label = (t.course ? t.course + ' · ' : '') + (t.name || 'Task');
      if (eve && eve.getTime() > now) {
        out.push({
          id: 1000 + i * 2, title: 'Due tomorrow', body: label + ' — ' + (t.hrs || 0) + 'h of work. Open Waqt and finish it.',
          schedule: { at: eve, allowWhileIdle: true }
        });
      }
      if (due && due.getTime() > now) {
        out.push({
          id: 1001 + i * 2, title: 'Due today', body: label + ' is due today.',
          schedule: { at: due, allowWhileIdle: true }
        });
      }
    });
    return out.slice(0, 60);
  }

  var last = '';
  async function sync(force) {
    if (!LN) return;
    var list = planned();
    var sig = JSON.stringify(list.map(function (n) { return [n.id, n.body, +n.schedule.at]; }));
    if (!force && sig === last) return;
    if (!list.length) { last = sig; return; }
    if (!(await ask())) return;
    last = sig;
    try {
      var pend = await LN.getPending();
      if (pend && pend.notifications && pend.notifications.length) await LN.cancel({ notifications: pend.notifications });
      await LN.schedule({ notifications: list });
    } catch (e) { /* reminders are a bonus, never block the planner */ }
  }

  /* tasks change through the planner UI; a light poll keeps reminders honest
     without touching the website's own code */
  setInterval(function () { sync(false); }, 20000);
  setTimeout(function () { sync(true); }, 4000);
  AP && AP.addListener && AP.addListener('appStateChange', function (s) { if (s.isActive) sync(true); });

  /* ---------- a small bit of polish: haptic tap when a plan is built ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (b && HP && /plan|build|generate/i.test(b.textContent || '')) {
      try { HP.impact({ style: 'LIGHT' }); } catch (err) {}
    }
  }, true);

  window.waqtNative = { sync: sync, ask: ask, pending: function () { return LN && LN.getPending(); } };
})();
