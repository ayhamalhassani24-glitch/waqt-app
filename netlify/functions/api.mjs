// Waqt backend on Netlify: Waqt accounts (sign up / log in), saved plans and chats
// (Netlify Blobs), and the AI agent (Claude). Students never see sources.
import { getStore } from '@netlify/blobs';
import crypto from 'node:crypto';
import KB from '../../api/src/lib/kb.json' with { type: 'json' };

const env = (k, d = '') => (globalThis.Netlify?.env?.get(k) ?? process.env[k] ?? d);
const DAILY_LIMIT = () => +(env('DAILY_MESSAGE_LIMIT', '60'));
const MODEL = () => env('CLAUDE_MODEL', 'claude-haiku-5-5');
const DN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const err = (status, error, message) => json(status, { error, message });
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Muscat' }).format(new Date());

// ---------- accounts: sign up, log in, sessions ----------
const accounts = () => getStore({ name: 'waqt-accounts', consistency: 'strong' });
const sessions = () => getStore({ name: 'waqt-sessions', consistency: 'strong' });
const sha = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const SESSION_DAYS = 30;
const normEmail = (e) => String(e || '').trim().toLowerCase();
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;
const hashPassword = (pw, salt) => new Promise((res, rej) => crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k.toString('hex')))));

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
  return { id: s.userId, email: s.email, name: s.name, token };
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
    return json(200, { token: await newSession(acc), user: { email, name } });
  }
  if (path === 'auth/login' && req.method === 'POST') {
    const email = normEmail(body.email);
    const pw = String(body.password || '');
    const key = sha(email);
    const acc = await accounts().get(key, { type: 'json' });
    if (!acc) return err(401, 'wrong', 'Wrong email or password.');
    if (acc.lockUntil && acc.lockUntil > Date.now()) return err(429, 'locked', 'Too many wrong tries. Wait 15 minutes, then try again.');
    const h = await hashPassword(pw, acc.salt);
    if (!crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(acc.hash, 'hex'))) {
      acc.fails = (acc.fails || 0) + 1;
      if (acc.fails >= 10) { acc.fails = 0; acc.lockUntil = Date.now() + 15 * 6e4; }
      await accounts().setJSON(key, acc);
      return err(401, 'wrong', 'Wrong email or password.');
    }
    if (acc.fails || acc.lockUntil) { acc.fails = 0; acc.lockUntil = 0; await accounts().setJSON(key, acc); }
    return json(200, { token: await newSession(acc), user: { email: acc.email, name: acc.name } });
  }
  const user = await userFrom(req);
  if (path === 'auth/me') return user ? json(200, { user: { id: user.id, email: user.email, name: user.name } }) : err(401, 'signed_out', 'Not logged in.');
  if (path === 'auth/logout' && req.method === 'POST') { if (user) await sessions().delete(sha(user.token)); return json(200, { ok: true }); }
  return err(404, 'not_found', 'Not found');
}

function allowed(user) {
  const list = env('ALLOWED_EMAIL_DOMAINS').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
  if (!list.length) return true;
  const domain = user.email.split('@')[1] || '';
  return list.some((d) => domain === d || domain.endsWith('.' + d));
}

// ---------- storage: one private record per student ----------
const store = () => getStore({ name: 'waqt-users', consistency: 'strong' });
const keyFor = (id) => crypto.createHash('sha256').update(String(id)).digest('hex');
const empty = () => ({ plan: { hpd: 3, days: [0, 1, 2, 3, 6], start: null, tasks: [] }, chats: [], usage: { day: '', count: 0 } });
async function load(id) {
  const d = await store().get(keyFor(id), { type: 'json' });
  return { ...empty(), ...(d || {}) };
}
const save = (id, d) => store().setJSON(keyFor(id), d);

function cleanPlan(p) {
  const num = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : null);
  return {
    hpd: num(p && p.hpd, 0.5, 24, 3),
    days: Array.isArray(p && p.days) ? [...new Set(p.days.map(Number).filter((d) => d >= 0 && d <= 6))].sort() : [0, 1, 2, 3, 6],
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
  if (!plan || !plan.tasks || !plan.tasks.length) return 'The student has not added planner tasks yet.';
  return `Student's planner: studies ${plan.hpd} h per day on ${(plan.days || []).map((d) => DN[d]).join(', ')}, planning from ${plan.start || today()}. Tasks:\n` +
    plan.tasks.map((t) => `- ${t.course} ${t.name} (${t.type}), due ${t.due}, ${t.hrs} h estimated, difficulty ${t.diff}/5`).join('\n');
}
async function askClaude(convo, plan, name) {
  const recent = convo.slice(-4).filter((m) => m.role === 'user').map((m) => m.content).join(' ');
  const pick = [...new Set([...CORE, ...search(recent, 6)])].sort((a, b) => a - b);
  const refs = pick.map((i) => `${KB[i].src}: ${KB[i].t}\n${KB[i].x}`).join('\n\n');
  const system = `You are Waqt, an AI academic planning assistant for students at the University of Technology and Applied Sciences (UTAS), Oman.
Answer using ONLY the guidance below (Waqt's agent instructions and skills) plus the student's own details. Follow its rules: simple, friendly English; short answers unless the student asks for a full plan; ask one focused question when key details are missing; never invent deadlines, grades, hours, policies or availability; plans are guidance, not guarantees; you are not an official UTAS system, so send official questions (extensions, grade weights, rules) to the lecturer or course materials. Use markdown tables for plans and priority lists. Check all hour totals before answering.
Never mention the guidance, files, skills, instructions or sources to the student. Just answer naturally.
Today's date: ${today()}.${name ? ` The student's name: ${name}.` : ''}

=== WAQT GUIDANCE ===
${refs}

=== STUDENT DETAILS ===
${planText(plan)}`;
  const key = env('ANTHROPIC_API_KEY');
  if (!key) throw new Error('ANTHROPIC_API_KEY is not set');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL(), max_tokens: 1500, system, messages: convo.slice(-10) }),
    signal: AbortSignal.timeout(24000)
  });
  if (!res.ok) throw new Error(`Claude API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
}

// ---------- routes ----------
export default async (req) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/?/, '');
  try {
    if (path.startsWith('auth/')) return await authRoute(path, req);

    const user = await userFrom(req);
    if (!user) return err(401, 'signed_out', 'Please log in to Waqt.');
    if (!allowed(user)) return err(403, 'not_utas', 'Waqt is for UTAS accounts.');
    const body = req.method === 'GET' || req.method === 'DELETE' ? {} : await req.json().catch(() => ({}));
    const d = await load(user.id);

    if (path === 'state' && req.method === 'GET') {
      return json(200, { user: { email: user.email, name: user.name }, plan: d.plan, chats: d.chats.map((c) => ({ id: c.id, title: c.title, updated: c.updated })) });
    }
    if (path === 'plan' && req.method === 'PUT') {
      d.plan = cleanPlan(body.plan); d.email = user.email;
      await save(user.id, d);
      return json(200, { ok: true });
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
      if (!chat) { chat = { id: crypto.randomUUID(), title: text.slice(0, 60), updated: Date.now(), messages: [] }; d.chats.unshift(chat); }
      chat.messages.push({ role: 'user', content: text });
      const convo = [];
      for (const m of chat.messages) {
        if (!convo.length && m.role !== 'user') continue;
        if (convo.length && convo[convo.length - 1].role === m.role) convo[convo.length - 1].content += '\n\n' + m.content;
        else convo.push({ role: m.role, content: m.content });
      }
      let reply;
      try { reply = await askClaude(convo, d.plan, user.name); } catch (e) {
        console.error(e);
        return err(502, 'ai_error', "Waqt can't connect right now. Please send your message again in a moment.");
      }
      chat.messages.push({ role: 'assistant', content: reply });
      chat.updated = Date.now();
      d.chats = [chat, ...d.chats.filter((x) => x !== chat)].slice(0, 50);
      d.usage.count += 1; d.email = user.email;
      await save(user.id, d);
      return json(200, { chatId: chat.id, title: chat.title, reply });
    }
    return err(404, 'not_found', 'Not found');
  } catch (e) {
    console.error(e);
    return err(500, 'server', 'Something went wrong. Please try again.');
  }
};

export const config = { path: ['/api/*'] };
