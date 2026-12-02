// Microsoft sign-in for Waqt (Netlify version). It answers the page's
// /.auth/me check from the Microsoft account in this browser and adds the
// student's Microsoft ID token to every /api request.
(function () {
  var realFetch = window.fetch.bind(window);
  var pcaPromise = null;
  var AUTHORITY = 'https://login.microsoftonline.com/organizations';

  function getPca() {
    if (!pcaPromise) {
      pcaPromise = realFetch('/api/config').then(function (r) { return r.json(); }).then(function (cfg) {
        var pca = new msal.PublicClientApplication({
          auth: { clientId: cfg.clientId, authority: AUTHORITY, redirectUri: location.origin + '/login.html' },
          cache: { cacheLocation: 'localStorage' }
        });
        return pca.initialize().then(function () { return pca; });
      });
    }
    return pcaPromise;
  }

  function claimsOf(token) {
    try { return JSON.parse(decodeURIComponent(escape(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; }
  }

  // Token handed over by the Teams sign-in pop-up (see login.html).
  function teamsToken() {
    try {
      var t = localStorage.getItem('waqtTeamsToken');
      var c = t && claimsOf(t);
      if (c && c.exp * 1000 > Date.now() + 60000) return { token: t, claims: c };
    } catch (e) {}
    return null;
  }

  async function current() {
    try {
      var pca = await getPca();
      var acc = pca.getAllAccounts()[0];
      if (acc) {
        var exp = acc.idTokenClaims && acc.idTokenClaims.exp;
        var r = await pca.acquireTokenSilent({ account: acc, scopes: ['openid', 'profile', 'email'], forceRefresh: !exp || exp * 1000 < Date.now() + 300000 });
        return { token: r.idToken, claims: r.idTokenClaims || claimsOf(r.idToken) };
      }
    } catch (e) { console.warn('Waqt sign-in check failed', e); }
    return teamsToken();
  }

  window.fetch = async function (input, init) {
    init = init || {};
    var url = typeof input === 'string' ? input : input.url;
    if (url === '/.auth/me') {
      var cur = await current();
      var c = cur && cur.claims;
      var body = { clientPrincipal: c ? { userId: c.oid || c.sub, userDetails: c.preferred_username || c.email || '', claims: [{ typ: 'name', val: c.name || '' }] } : null };
      return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
    }
    if (url.indexOf('/api/') === 0 && url !== '/api/config') {
      var t = await current();
      var headers = new Headers(init.headers || {});
      if (t) headers.set('authorization', 'Bearer ' + t.token);
      return realFetch(input, Object.assign({}, init, { headers: headers }));
    }
    return realFetch(input, init);
  };

  // Inside Teams, keep the token the sign-in pop-up sends back.
  if (window.microsoftTeams && microsoftTeams.authentication) {
    var orig = microsoftTeams.authentication.authenticate;
    try {
      microsoftTeams.authentication.authenticate = function (p) {
        return orig.call(microsoftTeams.authentication, p).then(function (res) {
          try { var j = JSON.parse(res); if (j && j.idToken) localStorage.setItem('waqtTeamsToken', j.idToken); } catch (e) {}
          return res;
        });
      };
    } catch (e) {}
  }
})();
