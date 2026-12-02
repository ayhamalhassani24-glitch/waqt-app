// Waqt accounts in the browser. Keeps the student's login (a session token)
// and adds it to every /api request. Log in and sign up happen on login.html.
(function () {
  var realFetch = window.fetch.bind(window);
  var KEY = 'waqtSession';
  function token() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }

  window.fetch = async function (input, init) {
    init = init || {};
    var url = typeof input === 'string' ? input : input.url;
    if (url === '/.auth/me') {
      var t = token();
      var principal = null;
      if (t) {
        try {
          var r = await realFetch('/api/auth/me', { headers: { authorization: 'Bearer ' + t } });
          if (r.ok) {
            var u = (await r.json()).user;
            principal = { userId: u.id, userDetails: u.email, claims: [{ typ: 'name', val: u.name }] };
          } else if (r.status === 401) { try { localStorage.removeItem(KEY); } catch (e) {} }
        } catch (e) {}
      }
      return new Response(JSON.stringify({ clientPrincipal: principal }), { headers: { 'content-type': 'application/json' } });
    }
    if (url.indexOf('/api/') === 0) {
      var tk = token();
      var headers = new Headers(init.headers || {});
      if (tk) headers.set('authorization', 'Bearer ' + tk);
      return realFetch(input, Object.assign({}, init, { headers: headers }));
    }
    return realFetch(input, init);
  };

  // Inside Teams, keep the login the pop-up window sends back.
  if (window.microsoftTeams && microsoftTeams.authentication) {
    var orig = microsoftTeams.authentication.authenticate;
    try {
      microsoftTeams.authentication.authenticate = function (p) {
        return orig.call(microsoftTeams.authentication, p).then(function (res) {
          try { var j = JSON.parse(res); if (j && j.token) localStorage.setItem(KEY, j.token); } catch (e) {}
          return res;
        });
      };
    } catch (e) {}
  }
})();
