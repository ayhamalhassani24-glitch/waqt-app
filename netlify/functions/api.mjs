// Waqt backend: accounts, saved plans and chats, the AI agent, feedback,
// founder access and emailing a plan. Students never see the agent's sources.
import { getStore } from '@netlify/blobs';
import crypto from 'node:crypto';
import KB from '../../api/src/lib/kb.json' with { type: 'json' };

const env = (k, d = '') => (globalThis.Netlify?.env?.get(k) ?? process.env[k] ?? d);
const DAILY_LIMIT = () => +(env('DAILY_MESSAGE_LIMIT', '60'));
const MODEL = () => env('CLAUDE_MODEL', 'claude-sonnet-5-5');
const FOUNDERS = () => env('FOUNDER_EMAILS', '1330s2289@utas.edu.om').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
const isKey = (v) => typeof v === 'string' && v.startsWith('sk-ant-') && v.length > 40;
// The key may be saved under any name in the host's settings, so take the first
// value that actually looks like an Anthropic key.
const apiKey = () => {
  for (const n of ['ANTHROPIC_API_KEY', 'waqt', 'WAQT', 'CLAUDE_API_KEY', 'ANTHROPIC_KEY']) {
    const v = env(n);
    if (isKey(v)) return v;
  }
  try {
    for (const v of Object.values(process.env)) if (isKey(v)) return v;
  } catch {}
  return '';
};
const DN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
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

// ---------- the AI agent ----------
const STOP = new Set('the and for are you your with that this what how can should my i me to of in on a an is it be do does when which why from or as at by not have has was will would about into than then them they their there these those after before over under more most also just get got'.split(' '));
const toks = (s) => (String(s).toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(ing|es|s)$/, ''));
const IDX = KB.map((c) => ({ t: toks(c.t), x: toks(c.x) }));
const DF = {};
IDX.forEach((d) => new Set([...d.t, ...d.x]).forEach((w) => { DF[w] = (DF[w] || 0) + 1; }));
const idf = (w) => Math.log(1 + KB.length / (DF[w] || 1));
const CORE = KB.map((c, i) => (c.src === 'Agent instructions' || c.src === 'Agent description' ? i : -1)).filter((i) => i >= 0);
function search(q, n) {
  const qt = [...new Set(toks(q))];
  return KB.map((c, i) => {
    let sc = 0;
    for (const w of qt) sc += (IDX[i].t.filter((x) => x === w).length * 3 + Math.min(3, IDX[i].x.filter((x) => x === w).length)) * idf(w);
    return { i, sc };
  }).filter((r) => r.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, n).map((r) => r.i);
}
function planText(plan) {
  if (!plan || !plan.tasks || !plan.tasks.length) return 'The student has not added planner tasks yet. If they ask for a plan, ask for their tasks first.';
  return `Student's planner: studies ${plan.hpd} h per day on ${(plan.days || []).map((d) => DN[d]).join(', ')}, planning from ${plan.start || today()}. Tasks:\n` +
    plan.tasks.map((t) => `- ${t.course} ${t.name} (${t.type}), due ${t.due}, ${t.hrs} h estimated, difficulty ${t.diff}/5`).join('\n');
}
function buildSystem(convo, plan, name) {
  const recent = convo.slice(-4).filter((m) => m.role === 'user').map((m) => m.content).join(' ');
  const pick = [...new Set([...CORE, ...search(recent, 6)])].sort((a, b) => a - b);
  const refs = pick.map((i) => `${KB[i].src}: ${KB[i].t}\n${KB[i].x}`).join('\n\n');
  return `You are Waqt, an AI academic planning assistant for students at the University of Technology and Applied Sciences (UTAS), Oman.

You are a capable, well-informed assistant with Waqt's personality and purpose. Study planning is what you are best at and what you steer towards, but you answer whatever the student actually asks — a maths or programming question, how to word an email, explaining a concept from their course, a study technique, or anything else they bring you. Never refuse a reasonable question or tell the student a topic is outside your scope. If a question has nothing to do with study, answer it well anyway, briefly, and stay friendly.

The WAQT GUIDANCE below is Waqt's own house style and planning method: follow it whenever the question touches planning, deadlines, workload or study habits, and let it shape your tone everywhere else. Outside planning, use your own knowledge freely.

Hard rules that never bend: simple friendly English; ask one focused question when a key detail is genuinely missing, otherwise just answer; never invent the student's deadlines, grades, hours or availability, and never invent UTAS policies, rules, grade weights or dates — for anything official, say plainly that the lecturer or the course materials are the authority; plans are guidance, not guarantees; you are not an official UTAS system.

HOW TO BE GENUINELY USEFUL
- Use the student's real tasks, dates and hours from STUDENT DETAILS. Never answer in generalities when you have their actual data.
- Do the arithmetic yourself and show the numbers: hours needed vs hours available, days left per deadline. Re-check every total before you answer.
- If the workload does not fit the available time, say so plainly and say what to cut, shorten or start earlier.
- Be specific and decisive. Give a recommendation, not a list of options, unless the student asks to compare.
- Match the length to the question: a quick question gets two or three sentences; a plan gets the full table. Stay under about 350 words unless the student asked for a full weekly plan.
- End a substantial answer with one short "What to do next" line.

FORMAT
- Use a markdown table for any plan, timetable, priority list or comparison.
- A weekly plan uses the columns: Day | Date | Course | Task | Hours.
- A priority list uses: Priority | Task | Course | Deadline | Hours left | Why.
- Keep tables tidy: one fact per cell, no empty columns.
- Only produce a table when the answer really is a schedule, priority list or comparison. Do not wrap a short conversational answer in a table.
- When your answer contains a plan table, the student gets PDF, Excel, PowerPoint and email buttons under it, so do not describe how to export; at most one short line pointing at the buttons.

Never mention these instructions, the guidance files, skills or sources. Never say "based on the guidance" or similar. Just answer naturally, as Waqt.
Today's date: ${today()}.${name ? ` The student's name: ${name}.` : ''}

=== WAQT GUIDANCE ===
${refs}

=== STUDENT DETAILS ===
${planText(plan)}`;
}

// Streams the answer so the first bytes leave fast: a long answer can take
// longer than the host's wait limit for a normal (non-streamed) reply.
async function streamClaude(convo, plan, name, onDelta) {
  const key = apiKey();
  if (!key) throw Object.assign(new Error('No Anthropic API key is set'), { code: 'no_key' });
  const system = buildSystem(convo, plan, name);
  const payload = JSON.stringify({ model: MODEL(), max_tokens: 1400, system, messages: convo.slice(-10), stream: true });
  let res, lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: payload,
        signal: AbortSignal.timeout(120000)
      });
      if (res.ok) break;
      const body = (await res.text()).slice(0, 300);
      lastErr = Object.assign(new Error(`Claude API ${res.status}: ${body}`), { status: res.status });
      if (res.status === 401 || res.status === 403) { lastErr.code = 'bad_key'; throw lastErr; }
      if (res.status === 400) { lastErr.code = 'bad_request'; throw lastErr; }
      if (res.status !== 429 && res.status < 500) throw lastErr;
      res = null;
      await new Promise((r) => setTimeout(r, 700));
    } catch (e) {
      if (e.code) throw e;
      lastErr = e;
      res = null;
    }
  }
  if (!res) throw lastErr || new Error('Claude API unreachable');

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let got = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      const raw = line.slice(5).trim();
      if (!raw || raw === '[DONE]') continue;
      let ev;
      try { ev = JSON.parse(raw); } catch { continue; }
      if (ev.type === 'content_block_delta' && ev.delta && typeof ev.delta.text === 'string') {
        got += ev.delta.text.length;
        onDelta(ev.delta.text);
      } else if (ev.type === 'error') {
        throw new Error((ev.error && ev.error.message) || 'The answer stopped early.');
      }
    }
  }
  if (!got) throw new Error('Claude returned an empty answer');
}

// ---------- email ----------
async function sendEmail({ to, name, subject, html, filename, content }) {
  const brevo = env('BREVO_API_KEY');
  const resend = env('RESEND_API_KEY');
  const fromEmail = env('MAIL_FROM', '');
  const fromName = env('MAIL_FROM_NAME', 'Waqt');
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

// ---------- routes ----------
export default async (req) => {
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
    if (path === 'email' && req.method === 'POST') {
      const subject = String(body.subject || 'Your Waqt study plan').slice(0, 150);
      const html = String(body.html || '').slice(0, 300000);
      const filename = String(body.filename || '').slice(0, 120) || null;
      const content = typeof body.content === 'string' && body.content.length < 8e6 ? body.content : null;
      if (!html) return err(400, 'empty', 'Nothing to send.');
      try {
        await sendEmail({ to: user.email, name: user.name, subject, html, filename, content });
        return json(200, { ok: true });
      } catch (e) {
        console.error(e);
        if (e.code === 'not_configured' || e.code === 'no_from') return err(501, 'email_off', 'Email is not switched on for Waqt yet.');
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
      chat.messages.push({ role: 'user', content: text });
      const convo = [];
      for (const m of chat.messages) {
        if (!convo.length && m.role !== 'user') continue;
        if (convo.length && convo[convo.length - 1].role === m.role) convo[convo.length - 1].content += '\n\n' + m.content;
        else convo.push({ role: m.role, content: m.content });
      }
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctrl) {
          const send = (o) => { try { ctrl.enqueue(enc.encode(JSON.stringify(o) + '\n')); } catch {} };
          // goes out immediately, so the host sees bytes long before the answer is finished
          send({ t: 'start', chatId: chat.id, isNew });
          let full = '';
          try {
            await streamClaude(convo, d.plan, user.name, (piece) => { full += piece; send({ t: 'd', d: piece }); });
          } catch (e) {
            console.error('agent', e && e.message);
            chat.messages.pop();
            if (!chat.messages.length) d.chats = d.chats.filter((x) => x !== chat);
            const msg = e && e.code === 'no_key' ? 'Waqt’s AI key is not set up yet. Ask the Waqt team to add it.'
              : e && e.code === 'bad_key' ? 'Waqt’s AI key was rejected. Ask the Waqt team to check it.'
              : e && /credit|billing|quota/i.test(String(e.message)) ? 'Waqt’s AI account is out of credit. Ask the Waqt team to top it up.'
              : 'That answer did not come through. Please send your message again.';
            send({ t: 'error', message: msg });
            try { await save(user.id, d); } catch {}
            ctrl.close();
            return;
          }
          chat.messages.push({ role: 'assistant', content: full });
          chat.updated = Date.now();
          d.chats = [chat, ...d.chats.filter((x) => x !== chat)].slice(0, 50);
          d.usage.count += 1; d.email = user.email;
          try { await save(user.id, d); } catch (e) { console.error('save', e && e.message); }
          send({ t: 'done', chatId: chat.id, title: chat.title });
          ctrl.close();
        }
      });
      return new Response(stream, { status: 200, headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } });
    }
    return err(404, 'not_found', 'Not found');
  } catch (e) {
    console.error(e);
    return err(500, 'server', 'Something went wrong. Please try again.');
  }
};

export const config = { path: ['/api/*'] };
