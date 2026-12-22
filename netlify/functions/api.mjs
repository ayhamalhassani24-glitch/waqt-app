// Waqt backend: accounts, saved plans and chats, the AI agent, feedback,
// founder access and emailing a plan. Students never see the agent's sources.
import { getStore } from '@netlify/blobs';
import crypto from 'node:crypto';
import { jobs, apiKey as agentApiKey } from '../../api/src/lib/agent.mjs';

const env = (k, d = '') => (globalThis.Netlify?.env?.get(k) ?? process.env[k] ?? d);
const DAILY_LIMIT = () => +(env('DAILY_MESSAGE_LIMIT', '60'));
const MODEL = () => env('CLAUDE_MODEL', 'claude-sonnet-5-5');
const FOUNDERS = () => env('FOUNDER_EMAILS', '1330s2289@utas.edu.om').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
const DN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,authorization', 'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS', 'access-control-max-age': '86400' };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...CORS } });
const err = (status, error, message) => json(status, { error, message });
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Muscat' }).format(new Date());
const isFounder = (email) => FOUNDERS().includes(String(email || '').toLowerCase());

// ---------- accounts ----------
const accounts = () => getStore({ name: 'waqt-accounts', consistency: 'strong' });
const sessions = () => getStore({ name: 'waqt-sessions', consistency: 'strong' });
const users = () => getStore({ name: 'waqt-users', consistency: 'strong' });
const feedbacks = () => getStore({ name: 'waqt-feedback', consistency: 'strong' });
const sha = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const SESSION_DAYS = 30;
const normEmail = (e) => String(e || '').trim().toLowerCase();
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;
const hashPassword = (pw, salt) => new Promise((res, rej) =>
  crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k.toString('hex')))));

async function newSession(acc) {
  const token = crypto.randomBytes(32).toString('base64url');
  await sessions().setJSON(sha(token), { userId: acc.id, email: acc.email, name: acc.name, exp: Date.now() + SESSION_DAYS * 864e5 });
  return token;
}
async function userFrom(req) {
  const h = req.headers.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token || token.length > 100) return null;
  const s = await sessions().get(sha(token), { type: 'json' });
  if (!s || s.exp < Date.now()) return null;
  return { id: s.userId, email: s.email, name: s.name, token, founder: isFounder(s.email) };
}
function allowed(user) {
  const list = env('ALLOWED_EMAIL_DOMAINS').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
  if (!list.length) return true;
  const domain = String(user.email || '').split('@')[1] || '';
  return list.some((d) => domain === d || domain.endsWith('.' + d));
}

async function authRoute(path, req) {
  const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  if (path === 'auth/signup' && req.method === 'POST') {
    const name = String(body.name || '').trim().slice(0, 80);
    const email = normEmail(body.email);
    const pw = String(body.password || '');
    if (!name) return err(400, 'name', 'Enter your name.');
    if (!validEmail(email)) return err(400, 'email', 'Enter a valid email address.');
    if (!allowed({ email })) return err(403, 'not_utas', 'Use your UTAS email address to sign up.');
    if (pw.length < 8) return err(400, 'password', 'Use a password with at least 8 characters.');
    const key = sha(email);
    if (await accounts().get(key, { type: 'json' })) return err(409, 'exists', 'An account with this email already exists. Log in instead.');
    const salt = crypto.randomBytes(16).toString('hex');
    const acc = { id: crypto.randomUUID(), email, name, salt, hash: await hashPassword(pw, salt), created: Date.now(), fails: 0, lockUntil: 0 };
    await accounts().setJSON(key, acc);
    return json(200, { token: await newSession(acc), user: { email, name, founder: isFounder(email) } });
  }
  if (path === 'auth/login' && req.method === 'POST') {
    const email = normEmail(body.email);
    const pw = String(body.password || '');
    const acc = await accounts().get(sha(email), { type: 'json' });
    if (!acc) return err(401, 'wrong', 'Wrong email or password.');
    if (acc.lockUntil && acc.lockUntil > Date.now()) return err(429, 'locked', 'Too many wrong tries. Wait 15 minutes, then try again.');
    const h = await hashPassword(pw, acc.salt);
    if (!crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(acc.hash, 'hex'))) {
      acc.fails = (acc.fails || 0) + 1;
      if (acc.fails >= 10) { acc.fails = 0; acc.lockUntil = Date.now() + 15 * 6e4; }
      await accounts().setJSON(sha(email), acc);
      return err(401, 'wrong', 'Wrong email or password.');
    }
    if (acc.fails || acc.lockUntil) { acc.fails = 0; acc.lockUntil = 0; await accounts().setJSON(sha(email), acc); }
    return json(200, { token: await newSession(acc), user: { email: acc.email, name: acc.name, founder: isFounder(acc.email) } });
  }
  const user = await userFrom(req);
  if (path === 'auth/me') return user ? json(200, { user: { id: user.id, email: user.email, name: user.name, founder: user.founder } }) : err(401, 'signed_out', 'Not logged in.');
  if (path === 'auth/logout' && req.method === 'POST') { if (user) await sessions().delete(sha(user.token)); return json(200, { ok: true }); }
  if (path === 'auth/delete-account' && req.method === 'POST') {
    if (!user) return err(401, 'signed_out', 'Log in first.');
    const acc = await accounts().get(sha(user.email), { type: 'json' });
    if (acc) {
      const h = await hashPassword(String(body.password || ''), acc.salt);
      if (h.length !== acc.hash.length || !crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(acc.hash, 'hex')))
        return err(401, 'wrong', 'Wrong password. Enter your current password to delete your account.');
      await accounts().delete(sha(user.email));
    }
    await users().delete(sha(user.id)).catch(() => null);
    try {
      const { blobs } = await sessions().list();
      await Promise.all(blobs.map(async (b) => {
        const sess = await sessions().get(b.key, { type: 'json' }).catch(() => null);
        if (sess && (sess.userId === user.id || sess.exp < Date.now())) await sessions().delete(b.key).catch(() => null);
      }));
    } catch { await sessions().delete(sha(user.token)).catch(() => null); }
    return json(200, { ok: true });
  }
  return err(404, 'not_found', 'Not found');
}

// ---------- saved plans and chats ----------
const empty = () => ({ plan: { hpd: 3, days: [0, 1, 2, 3, 6], start: null, tasks: [] }, chats: [], usage: { day: '', count: 0 } });
const load = async (id) => ({ ...empty(), ...((await users().get(sha(id), { type: 'json' })) || {}) });
const save = (id, d) => users().setJSON(sha(id), d);

function cleanPlan(p) {
  const num = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : null);
  return {
    hpd: num(p && p.hpd, 0.5, 24, 3),
    days: Array.isArray(p && p.days) ? [...new Set(p.days.map(Number).filter((d) => d >= 0 && d <= 6))].sort((a, b) => a - b) : [0, 1, 2, 3, 6],
    start: date(p && p.start),
    tasks: (Array.isArray(p && p.tasks) ? p.tasks : []).slice(0, 150).filter((t) => t && date(t.due)).map((t) => ({
      course: str(t.course, 40), name: str(t.name, 120), type: str(t.type, 30),
      due: date(t.due), hrs: num(t.hrs, 0.5, 500, 1), diff: num(t.diff, 1, 5, 3)
    }))
  };
}

// ---------- email ----------
async function sendEmail({ to, name, subject, html, filename, content }) {
  const brevo = env('BREVO_API_KEY');
  const resend = env('RESEND_API_KEY');
  const smtpUser = env('SMTP_USER');
  const smtpPass = env('SMTP_PASS');
  const fromEmail = env('MAIL_FROM', '') || smtpUser;
  const fromName = env('MAIL_FROM_NAME', 'Waqt');
  // Outlook (or any other mailbox) over SMTP: the plan arrives from a real inbox
  if (smtpUser && smtpPass) {
    const { default: nodemailer } = await import('nodemailer');
    const host = env('SMTP_HOST', 'smtp-mail.outlook.com');
    const port = +env('SMTP_PORT', '587');
    const transport = nodemailer.createTransport({
      host, port, secure: port === 465,
      requireTLS: port !== 465,
      auth: { user: smtpUser, pass: smtpPass },
      connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 20000
    });
    const mail = {
      from: { name: fromName, address: fromEmail },
      to: [{ name: name || to, address: to }],
      subject, html, replyTo: fromEmail
    };
    if (content && filename) mail.attachments = [{ filename, content, encoding: 'base64' }];
    try {
      await transport.sendMail(mail);
    } catch (e) {
      const code = String(e && (e.responseCode || e.code) || '');
      if (code === '535' || code === '534' || code === 'EAUTH')
        throw Object.assign(new Error(`SMTP auth refused: ${String(e.message || '').slice(0, 200)}`), { code: 'smtp_auth' });
      throw new Error(`SMTP ${code}: ${String(e.message || '').slice(0, 200)}`);
    }
    return 'smtp';
  }
  if (brevo) {
    if (!fromEmail) throw Object.assign(new Error('MAIL_FROM is not set'), { code: 'no_from' });
    const body = { sender: { name: fromName, email: fromEmail }, to: [{ email: to, name: name || to }], subject, htmlContent: html };
    if (content && filename) body.attachment = [{ content, name: filename }];
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { accept: 'application/json', 'api-key': brevo, 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(20000)
    });
    if (!r.ok) throw new Error(`Brevo ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return 'brevo';
  }
  if (resend) {
    const body = { from: `${fromName} <${fromEmail || 'onboarding@resend.dev'}>`, to: [to], subject, html };
    if (content && filename) body.attachments = [{ filename, content }];
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${resend}`, 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(20000)
    });
    if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return 'resend';
  }
  throw Object.assign(new Error('no email provider'), { code: 'not_configured' });
}

// ---------- the plan as a Word document ----------
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc32 = (buf) => { let c = -1; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function zipStore(files) {
  const locals = [], central = []; let offset = 0;
  for (const [name, data] of files) {
    const nb = Buffer.from(name, 'utf8'), crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0, 6); lh.writeUInt16LE(0, 8);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(nb.length, 26);
    locals.push(lh, nb, data);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6);
    cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(data.length, 20); cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(nb.length, 28); cd.writeUInt32LE(offset, 42);
    central.push(cd, nb);
    offset += lh.length + nb.length + data.length;
  }
  const cdBuf = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdBuf, end]);
}
const xesc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const wRun = (text, { b = false, size = 20, color = '0A1636' } = {}) =>
  `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>${b ? '<w:b/>' : ''}<w:color w:val="${color}"/><w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${xesc(text)}</w:t></w:r>`;
const wPara = (text, o = {}) =>
  `<w:p><w:pPr><w:spacing w:after="${o.after == null ? 120 : o.after}"/>${o.align ? `<w:jc w:val="${o.align}"/>` : ''}</w:pPr>${text === '' ? '' : wRun(text, o)}</w:p>`;
function wTable(head, rows, widths) {
  const borders = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
    .map((e) => `<w:${e} w:val="single" w:sz="4" w:space="0" w:color="C9D6F5"/>`).join('');
  const cell = (text, i, { b = false, fill = null } = {}) =>
    `<w:tc><w:tcPr><w:tcW w:w="${widths[i]}" w:type="dxa"/>${fill ? `<w:shd w:val="clear" w:fill="${fill}"/>` : ''}<w:vAlign w:val="center"/></w:tcPr>` +
    `<w:p><w:pPr><w:spacing w:before="40" w:after="40"/></w:pPr>${wRun(text, { b, size: 19, color: b ? '08255E' : '0A1636' })}</w:p></w:tc>`;
  const tr = (cells) => `<w:tr>${cells}</w:tr>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="9360" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr>` +
    `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>` +
    tr(head.map((t, i) => cell(t, i, { b: true, fill: 'EEF3FF' })).join('')) +
    rows.map((r) => tr(r.map((t, i) => cell(t, i)).join(''))).join('') +
    `</w:tbl>${wPara('', { after: 160 })}`;
}
function planDocx(doc) {
  const meta = doc.meta || {};
  const check = Array.isArray(doc.check) ? doc.check.slice(0, 300) : [];
  const sessions = Array.isArray(doc.sessions) ? doc.sessions.slice(0, 400) : [];
  const hrs = (v) => `${Math.round((+v || 0) * 10) / 10} h`;
  let body = '';
  body += `<w:p><w:pPr><w:spacing w:after="60"/></w:pPr>${wRun('Your Waqt study plan', { b: true, size: 36, color: '0A5CD0' })}</w:p>`;
  body += wPara(`${hrs(meta.hpd)} a day on ${meta.studyDays || 'your study days'}, from ${meta.start || ''}.`, { color: '53648C', size: 19 });
  if (meta.owner) body += wPara(`For ${meta.owner} · made ${meta.generated || ''}`, { color: '53648C', size: 18, after: 240 });
  body += `<w:p><w:pPr><w:spacing w:after="80"/></w:pPr>${wRun('Your tasks', { b: true, size: 26, color: '08255E' })}</w:p>`;
  body += wTable(['Course and task', 'Deadline', 'Needed', 'Planned', 'Status'],
    check.map((c) => [`${c.course || ''} · ${c.task || ''}`, c.due || '', hrs(c.needed), hrs(c.planned), c.status || '']),
    [3800, 1500, 1200, 1200, 1660]);
  if (sessions.length) {
    body += `<w:p><w:pPr><w:spacing w:after="80"/></w:pPr>${wRun('Day by day', { b: true, size: 26, color: '08255E' })}</w:p>`;
    body += wTable(['Date', 'Day', 'Course and task', 'Hours'],
      sessions.map((s) => [s.date || '', s.day || '', `${s.course || ''} · ${s.task || ''}`, hrs(s.hours)]),
      [1600, 1200, 4860, 1700]);
  }
  body += wPara(`Totals: ${hrs(meta.totalNeeded)} needed, ${hrs(meta.totalPlanned)} planned across ${meta.tasks || check.length} tasks.`, { size: 19, color: '53648C' });
  body += wPara('Waqt — built by UTAS students. Plans are guidance, not a guarantee.', { size: 18, color: '8795B5' });
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`;
  const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;
  const B = (s2) => Buffer.from(s2, 'utf8');
  return zipStore([
    ['[Content_Types].xml', B(types)],
    ['_rels/.rels', B(rels)],
    ['word/_rels/document.xml.rels', B(docRels)],
    ['word/document.xml', B(document)]
  ]);
}

// ---------- routes ----------
export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/?/, '');
  try {
    if (path.startsWith('auth/')) return await authRoute(path, req);
    const user = await userFrom(req);
    const body = req.method === 'GET' || req.method === 'DELETE' ? {} : await req.json().catch(() => ({}));

    // feedback: students may send it without an account; only founders read it
    if (path === 'feedback') {
      if (req.method === 'POST') {
        const rating = Math.min(5, Math.max(0, Math.round(+body.rating || 0)));
        const message = String(body.message || '').trim().slice(0, 2000);
        if (!rating && !message) return err(400, 'empty', 'Add a star rating or a message first.');
        const item = {
          id: crypto.randomUUID(), at: Date.now(), rating, message,
          where: String(body.where || 'page').slice(0, 20),
          question: String(body.question || '').slice(0, 200),
          answer: String(body.answer || '').slice(0, 400),
          name: user ? user.name : 'Guest', email: user ? user.email : ''
        };
        await feedbacks().setJSON(`${Date.now()}-${item.id}`, item);
        return json(200, { ok: true });
      }
      if (req.method === 'GET') {
        if (!user || !user.founder) return err(403, 'not_founder', 'This area is private to the Waqt founder account.');
        const { blobs } = await feedbacks().list();
        const keys = blobs.map((b) => b.key).sort().reverse().slice(0, 300);
        const items = (await Promise.all(keys.map(async (k) => {
          const v = await feedbacks().get(k, { type: 'json' }).catch(() => null);
          return v ? { ...v, key: k } : null;
        }))).filter(Boolean);
        const rated = items.filter((i) => i.rating > 0);
        const stats = {
          count: items.length,
          avg: rated.length ? rated.reduce((s, i) => s + i.rating, 0) / rated.length : 0,
          students: new Set(items.map((i) => i.email).filter(Boolean)).size
        };
        return json(200, { items, stats });
      }
      return err(405, 'method', 'Not allowed');
    }
    if (path.startsWith('feedback/') && req.method === 'DELETE') {
      if (!user || !user.founder) return err(403, 'not_founder', 'This area is private to the Waqt founder account.');
      const what = decodeURIComponent(path.slice(9));
      if (what === 'all') {
        const { blobs } = await feedbacks().list();
        await Promise.all(blobs.map((b) => feedbacks().delete(b.key).catch(() => null)));
        return json(200, { ok: true, deleted: blobs.length });
      }
      await feedbacks().delete(what);
      return json(200, { ok: true, deleted: 1 });
    }

    if (path === 'timetable' && req.method === 'POST') {
      const apiKey = agentApiKey();
      if (!apiKey) return err(500, 'no_key', 'AI key missing');
      const TT_PROMPT = `You are a timetable parser. Extract university class information from the provided content.
Return ONLY a JSON array of classes. Each class object must have:
- "course": course code (e.g. "BSHR3206")
- "day": day name in English lowercase (e.g. "sunday", "monday")
- "from": start time in 24h format "HH:MM" (e.g. "08:00")
- "to": end time in 24h format "HH:MM" (e.g. "09:50")
- "room": room/location if found, otherwise empty string
If you cannot find any class information, return an empty array [].
Return ONLY the JSON array, no explanation.`;
      const content = [];
      if (body.image) {
        content.push({ type: 'image', source: { type: 'base64', media_type: body.mediaType || 'image/jpeg', data: body.image } });
        content.push({ type: 'text', text: 'Extract all class/lecture information from this timetable image.' });
      } else if (body.text) {
        content.push({ type: 'text', text: 'Extract all class/lecture information from this text:\n\n' + String(body.text).slice(0, 8000) });
      } else {
        return err(400, 'empty', 'No content provided.');
      }
      const m = env('TT_MODEL', 'claude-haiku-5-5');
      const payload = { model: m, max_tokens: 1500, system: TT_PROMPT, messages: [{ role: 'user', content }] };
      let r;
      try {
        r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(120000)
        });
      } catch (fetchErr) {
        console.error('Timetable fetch error', fetchErr.message);
        return err(502, 'timeout', 'Request timed out. Try a smaller image.');
      }
      if (!r.ok) {
        const errBody = await r.text().catch(() => '');
        console.error('Timetable AI error', r.status, m, errBody);
        return err(502, 'ai_error', `AI error (${r.status}). Try again.`);
      }
      const data = await r.json();
      const raw = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
      try {
        const match = raw.match(/\[[\s\S]*\]/);
        return json(200, { classes: match ? JSON.parse(match[0]) : [] });
      } catch { return json(200, { classes: [] }); }
    }

    if (path === 'quiz' && req.method === 'POST') {
      const apiKey = agentApiKey();
      if (!apiKey) return err(500, 'no_key', 'AI key missing');
      const lang = body.lang || 'en';
      const QUIZ_PROMPT = `You are a quiz generator for university students. Given study material, create a multiple-choice quiz.
Return ONLY a JSON array of question objects. Each object must have:
- "q": the question text (clear, specific)
- "options": an array of exactly 4 answer choices (strings)
- "correct": the index (0-3) of the correct option
- "explanation": a brief explanation of why the correct answer is right (1-2 sentences)
Generate 10-15 questions covering the key concepts, varying difficulty.${lang === 'ar' ? ' Write all text in Arabic.' : ''}
Return ONLY the JSON array, no explanation.`;
      const content = [];
      if (body.image) {
        content.push({ type: 'image', source: { type: 'base64', media_type: body.mediaType || 'image/jpeg', data: body.image } });
        content.push({ type: 'text', text: 'Create a multiple-choice quiz from this material.' });
      } else if (body.text) {
        content.push({ type: 'text', text: 'Create a multiple-choice quiz from this material:\n\n' + String(body.text).slice(0, 12000) });
      } else {
        return err(400, 'empty', 'No content provided.');
      }
      const m = env('TT_MODEL', 'claude-haiku-5-5');
      const payload = { model: m, max_tokens: 4000, system: QUIZ_PROMPT, messages: [{ role: 'user', content }] };
      let r;
      try {
        r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(120000)
        });
      } catch (fetchErr) {
        return err(502, 'timeout', 'Request timed out.');
      }
      if (!r.ok) {
        const errBody = await r.text().catch(() => '');
        console.error('Quiz AI error', r.status, errBody);
        return err(502, 'ai_error', `AI error (${r.status}). Try again.`);
      }
      const data = await r.json();
      const raw = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
      try {
        const match = raw.match(/\[[\s\S]*\]/);
        return json(200, { questions: match ? JSON.parse(match[0]) : [] });
      } catch { return json(200, { questions: [] }); }
    }

    if (path === 'flashcards' && req.method === 'POST') {
      const apiKey = agentApiKey();
      if (!apiKey) return err(500, 'no_key', 'AI key missing');
      const FC_PROMPT = `You are a flashcard generator for university students. Given study material, create flashcards.
Return ONLY a JSON array of flashcard objects. Each object must have:
- "q": the question (clear, concise)
- "a": the answer (brief but complete)
Generate 8-15 flashcards covering the key concepts. Return ONLY the JSON array, no explanation.`;
      const content = [];
      if (body.image) {
        content.push({ type: 'image', source: { type: 'base64', media_type: body.mediaType || 'image/jpeg', data: body.image } });
        content.push({ type: 'text', text: 'Create flashcards from this material.' });
      } else if (body.text) {
        content.push({ type: 'text', text: 'Create flashcards from this material:\n\n' + String(body.text).slice(0, 12000) });
      } else {
        return err(400, 'empty', 'No content provided.');
      }
      const m = env('TT_MODEL', 'claude-haiku-5-5');
      const payload = { model: m, max_tokens: 3000, system: FC_PROMPT, messages: [{ role: 'user', content }] };
      let r;
      try {
        r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(120000)
        });
      } catch (fetchErr) {
        return err(502, 'timeout', 'Request timed out.');
      }
      if (!r.ok) {
        const errBody = await r.text().catch(() => '');
        console.error('Flashcards AI error', r.status, errBody);
        return err(502, 'ai_error', `AI error (${r.status}). Try again.`);
      }
      const data = await r.json();
      const raw = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
      try {
        const match = raw.match(/\[[\s\S]*\]/);
        return json(200, { cards: match ? JSON.parse(match[0]) : [] });
      } catch { return json(200, { cards: [] }); }
    }

    if (!user) return err(401, 'signed_out', 'Please log in to Waqt.');
    if (!allowed(user)) return err(403, 'not_utas', 'Waqt is for UTAS accounts.');
    const d = await load(user.id);

    if (path === 'state' && req.method === 'GET') {
      return json(200, {
        user: { email: user.email, name: user.name, founder: user.founder },
        plan: d.plan, chats: d.chats.map((c) => ({ id: c.id, title: c.title, updated: c.updated }))
      });
    }
    if (path === 'plan' && req.method === 'PUT') {
      d.plan = cleanPlan(body.plan); d.email = user.email;
      await save(user.id, d);
      return json(200, { ok: true });
    }
    if (path === 'email' && req.method === 'GET') {
      const on = !!((env('SMTP_USER') && env('SMTP_PASS')) || env('BREVO_API_KEY') || env('RESEND_API_KEY'));
      return json(200, { on });
    }
    if (path === 'email' && req.method === 'POST') {
      const subject = String(body.subject || 'Your Waqt study plan').slice(0, 150);
      const html = String(body.html || '').slice(0, 300000);
      let filename = String(body.filename || '').slice(0, 120) || null;
      let content = typeof body.content === 'string' && body.content.length < 8e6 ? body.content : null;
      // the plan travels as a Word document the student can open and edit
      if (body.doc && typeof body.doc === 'object') {
        try {
          content = planDocx(body.doc).toString('base64');
          filename = `Waqt-study-plan-${today()}.docx`;
        } catch (e) { console.error('docx', e); }
      }
      if (!html) return err(400, 'empty', 'Nothing to send.');
      try {
        await sendEmail({ to: user.email, name: user.name, subject, html, filename, content });
        return json(200, { ok: true });
      } catch (e) {
        console.error(e);
        if (e.code === 'not_configured' || e.code === 'no_from') return err(501, 'email_off', 'Email is not switched on for Waqt yet.');
        if (e.code === 'smtp_auth') return err(502, 'email_auth', 'Waqt\u2019s mailbox refused the sign-in, so the email could not be sent. Download the file instead.');
        return err(502, 'email_failed', 'The email could not be sent. Download the file instead.');
      }
    }
    if (path.startsWith('chats/')) {
      const id = decodeURIComponent(path.slice(6));
      if (req.method === 'DELETE') { d.chats = d.chats.filter((c) => c.id !== id); await save(user.id, d); return json(200, { ok: true }); }
      const c = d.chats.find((x) => x.id === id);
      return c ? json(200, c) : err(404, 'not_found', 'This chat no longer exists.');
    }
    if (path === 'chat' && req.method === 'POST') {
      const text = String(body.message || '').trim().slice(0, 4000);
      if (!text) return err(400, 'empty', 'Type a message first.');
      if (d.usage.day !== today()) d.usage = { day: today(), count: 0 };
      if (d.usage.count >= DAILY_LIMIT()) return err(429, 'limit', `You've reached today's limit of ${DAILY_LIMIT()} messages. Try again tomorrow.`);
      let chat = body.chatId && d.chats.find((x) => x.id === body.chatId);
      const isNew = !chat;
      if (!chat) { chat = { id: crypto.randomUUID(), title: text.slice(0, 60), updated: Date.now(), messages: [] }; d.chats.unshift(chat); }
      // the student edited an earlier message: drop it and everything that followed
      const cut = Number(body.truncateAt);
      if (Number.isInteger(cut) && cut >= 0 && cut < chat.messages.length) chat.messages = chat.messages.slice(0, cut);
      chat.messages.push({ role: 'user', content: text });
      chat.updated = Date.now();
      d.chats = [chat, ...d.chats.filter((x) => x !== chat)].slice(0, 50);
      d.email = user.email;
      await save(user.id, d);

      const convo = [];
      for (const m of chat.messages) {
        if (!convo.length && m.role !== 'user') continue;
        if (convo.length && convo[convo.length - 1].role === m.role) convo[convo.length - 1].content += '\n\n' + m.content;
        else convo.push({ role: m.role, content: m.content });
      }
      const chatLang = body.lang === 'ar' ? 'ar' : 'en';
      const jobId = crypto.randomUUID();
      await jobs().setJSON(jobId, {
        id: jobId, userId: user.id, chatId: chat.id, name: user.name,
        plan: d.plan, convo, lang: chatLang, text: '', done: false, error: null, started: 0, at: Date.now()
      });
      // the worker has no 10-second ceiling, so long plans finish properly
      try {
        await fetch(new URL('/.netlify/functions/agent-background', req.url).toString(), {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jobId, token: user.token }), signal: AbortSignal.timeout(5000)
        });
      } catch (e) { console.error('trigger', e && e.message); }
      return json(200, { jobId, chatId: chat.id, title: chat.title, isNew });
    }
    // one-shot AI tasks: understand, coach, recovery, mark
    if (path === 'ask' && req.method === 'POST') {
      const purpose = String(body.purpose || '').slice(0, 20);
      if (!['understand', 'coach', 'mark', 'recovery'].includes(purpose))
        return err(400, 'purpose', 'Unknown purpose.');
      if (d.usage.day !== today()) d.usage = { day: today(), count: 0 };
      if (d.usage.count >= DAILY_LIMIT()) return err(429, 'limit', `You've reached today's limit of ${DAILY_LIMIT()} messages. Try again tomorrow.`);
      const material = String(body.material || '').slice(0, 24000);
      const level = Math.min(3, Math.max(1, Math.round(+body.level || 1)));
      const question = String(body.question || '').trim().slice(0, 2000);
      const lang = body.lang === 'ar' ? 'ar' : 'en';
      const langNote = lang === 'ar' ? '\n\nIMPORTANT: Reply entirely in Arabic.' : '';
      const convo = body.messages && Array.isArray(body.messages)
        ? body.messages.slice(-10).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 4000) }))
        : question ? [{ role: 'user', content: question }] : [];
      if (!convo.length) return err(400, 'empty', 'Send a question or message.');

      const SYSTEMS = {
        understand: `You are Waqt's study helper. The student uploaded course material and wants to understand it. Explain clearly, use examples, and ask if they want deeper detail on any part.${langNote}\n\nMATERIAL:\n${material}`,
        coach: `You are Waqt's AI Exam Coach. The student uploaded their course material. Quiz them at level ${level}/3 (1=basic recall, 2=application, 3=analysis/synthesis). Ask ONE question at a time, wait for their answer, then give feedback and the next question. Be encouraging but accurate. Mark wrong answers clearly.${langNote}\n\nMATERIAL:\n${material}`,
        mark: `You are Waqt's answer checker. The student uploaded course material and will paste their answer to a question. Grade it against the material, explain what's right and wrong, and suggest improvements.${langNote}\n\nMATERIAL:\n${material}`,
        recovery: `You are Waqt's Smart Recovery advisor. The student's planner and grades suggest they are falling behind. Analyse their situation, identify what to prioritise, and build a realistic catch-up plan. Be honest but supportive.${langNote}\n\nSTUDENT PLAN:\n${JSON.stringify(d.plan)}`
      };

      const jobId = crypto.randomUUID();
      await jobs().setJSON(jobId, {
        id: jobId, kind: 'task', userId: user.id, purpose,
        system: SYSTEMS[purpose], convo,
        text: '', done: false, error: null, started: 0, at: Date.now()
      });
      try {
        await fetch(new URL('/.netlify/functions/agent-background', req.url).toString(), {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jobId, token: user.token }), signal: AbortSignal.timeout(5000)
        });
      } catch (e) { console.error('trigger', e && e.message); }
      d.usage.count++;
      await save(user.id, d);
      return json(200, { jobId });
    }
    if (path.startsWith('job/') && req.method === 'GET') {
      const j = await jobs().get(decodeURIComponent(path.slice(4)), { type: 'json' });
      if (!j || j.userId !== user.id) return err(404, 'not_found', 'That answer is no longer available.');
      return json(200, { text: j.text || '', done: !!j.done, error: j.error || null, started: !!j.started });
    }
    return err(404, 'not_found', 'Not found');
  } catch (e) {
    console.error(e);
    return err(500, 'server', 'Something went wrong. Please try again.');
  }
};

export const config = { path: ['/api/*'] };
