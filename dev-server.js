// Local test server. It imitates Azure Static Web Apps sign-in so you can
// try Waqt on your computer before deploying:
//   MOCK_AI=1 node dev-server.js     then open http://localhost:4280
// "Sign in" here signs you in as a test UTAS student (no real Microsoft login).
const http = require('http');
const fs = require('fs');
const path = require('path');
const h = require('./api/src/lib/handlers');

const PORT = process.env.PORT || 4280;
const ROOT = path.join(__dirname, 'frontend');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };

const principal = (email) => Buffer.from(JSON.stringify({
  identityProvider: 'aad', userId: 'dev-' + email, userDetails: email, userRoles: ['anonymous', 'authenticated'],
  claims: [{ typ: 'name', val: 'Test Student' }]
})).toString('base64');
const cookieEmail = (req) => {
  const m = /(?:^|;\s*)devuser=([^;]+)/.exec(req.headers.cookie || '');
  return m ? decodeURIComponent(m[1]) : null;
};
const send = (res, status, body, type = 'application/json') => {
  res.writeHead(status, { 'content-type': type });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
};

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const email = cookieEmail(req);
  if (url.pathname === '/.auth/me') return send(res, 200, { clientPrincipal: email ? JSON.parse(Buffer.from(principal(email), 'base64')) : null });
  if (url.pathname.startsWith('/.auth/login/')) {
    const who = url.searchParams.get('as') || 'student@utas.edu.om';
    res.writeHead(302, { 'set-cookie': `devuser=${encodeURIComponent(who)}; Path=/`, location: url.searchParams.get('post_login_redirect_uri') || '/' });
    return res.end();
  }
  if (url.pathname === '/.auth/logout') {
    res.writeHead(302, { 'set-cookie': 'devuser=; Path=/; Max-Age=0', location: url.searchParams.get('post_logout_redirect_uri') || '/' });
    return res.end();
  }
  if (url.pathname.startsWith('/api/')) {
    if (!email) return send(res, 401, { error: 'signed_out' });
    const user = h.userFrom({ 'x-ms-client-principal': principal(email) });
    let body = '';
    for await (const c of req) body += c;
    const json = body ? JSON.parse(body) : {};
    const p = url.pathname.slice(5);
    let r;
    if (p === 'state' && req.method === 'GET') r = await h.getState(user);
    else if (p === 'plan' && req.method === 'PUT') r = await h.putPlan(user, json);
    else if (p === 'chat' && req.method === 'POST') r = await h.postChat(user, json);
    else if (p.startsWith('chats/')) r = req.method === 'DELETE' ? await h.deleteChat(user, p.slice(6)) : await h.getChat(user, p.slice(6));
    else r = { status: 404, body: { error: 'not_found' } };
    return send(res, r.status, r.body);
  }
  let file = path.join(ROOT, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) return send(res, 404, 'Not found', 'text/plain');
  send(res, 200, fs.readFileSync(file), TYPES[path.extname(file)] || 'application/octet-stream');
}).listen(PORT, () => console.log(`Waqt test server: http://localhost:${PORT}`));
