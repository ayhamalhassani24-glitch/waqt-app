// All Waqt API logic in one place. Each handler gets the signed-in user
// and the request, and returns { status, body }.
const crypto = require('crypto');
const store = require('./store');
const agent = require('./agent');

const DAILY_LIMIT = +(process.env.DAILY_MESSAGE_LIMIT || 60);
const MAX_CHATS = 50;
const MAX_TASKS = 150;

// Azure Static Web Apps passes the signed-in user in this header.
function userFrom(headers) {
  const raw = headers.get ? headers.get('x-ms-client-principal') : headers['x-ms-client-principal'];
  if (!raw) return null;
  try {
    const p = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
    if (!p || !p.userId) return null;
    const email = String(p.userDetails || '').toLowerCase();
    const claims = Array.isArray(p.claims) ? p.claims : [];
    const nameClaim = claims.find((c) => c.typ === 'name');
    return { id: p.userId, email, name: nameClaim ? nameClaim.val : '' };
  } catch {
    return null;
  }
}

// Only UTAS emails, when ALLOWED_EMAIL_DOMAINS is set (e.g. "utas.edu.om").
function allowed(user) {
  const list = (process.env.ALLOWED_EMAIL_DOMAINS || '').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
  if (!list.length) return true;
  const domain = user.email.split('@')[1] || '';
  return list.some((d) => domain === d || domain.endsWith('.' + d));
}

const err = (status, code, message) => ({ status, body: { error: code, message } });

function guard(user) {
  if (!user) return err(401, 'signed_out', 'Please sign in with your UTAS Microsoft account.');
  if (!allowed(user)) return err(403, 'not_utas', 'Waqt is for UTAS accounts. Sign in with your UTAS email.');
  return null;
}

const chatSummary = (c) => ({ id: c.id, title: c.title, updated: c.updated });

function cleanPlan(p) {
  const num = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : null);
  return {
    hpd: num(p && p.hpd, 0.5, 24, 3),
    days: Array.isArray(p && p.days) ? [...new Set(p.days.map(Number).filter((d) => d >= 0 && d <= 6))].sort() : [0, 1, 2, 3, 6],
    start: date(p && p.start),
    tasks: (Array.isArray(p && p.tasks) ? p.tasks : []).slice(0, MAX_TASKS)
      .filter((t) => t && date(t.due))
      .map((t) => ({
        course: str(t.course, 40), name: str(t.name, 120), type: str(t.type, 30),
        due: date(t.due), hrs: num(t.hrs, 0.5, 500, 1), diff: num(t.diff, 1, 5, 3)
      }))
  };
}

async function getState(user) {
  const g = guard(user); if (g) return g;
  const d = await store.load(user.id);
  return { status: 200, body: { user: { email: user.email, name: user.name }, plan: d.plan, chats: d.chats.map(chatSummary) } };
}

async function putPlan(user, body) {
  const g = guard(user); if (g) return g;
  const d = await store.load(user.id);
  d.email = user.email;
  d.plan = cleanPlan(body && body.plan);
  await store.save(user.id, d);
  return { status: 200, body: { ok: true } };
}

async function getChat(user, id) {
  const g = guard(user); if (g) return g;
  const d = await store.load(user.id);
  const c = d.chats.find((x) => x.id === id);
  if (!c) return err(404, 'not_found', 'This chat no longer exists.');
  return { status: 200, body: c };
}

async function deleteChat(user, id) {
  const g = guard(user); if (g) return g;
  const d = await store.load(user.id);
  d.chats = d.chats.filter((x) => x.id !== id);
  await store.save(user.id, d);
  return { status: 200, body: { ok: true } };
}

async function postChat(user, body) {
  const g = guard(user); if (g) return g;
  const text = String((body && body.message) || '').trim().slice(0, 4000);
  if (!text) return err(400, 'empty', 'Type a message first.');
  const d = await store.load(user.id);

  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Muscat' }).format(new Date());
  if (d.usage.day !== day) d.usage = { day, count: 0 };
  if (d.usage.count >= DAILY_LIMIT) return err(429, 'limit', `You've reached today's limit of ${DAILY_LIMIT} messages. Try again tomorrow.`);

  let chat = body.chatId && d.chats.find((x) => x.id === body.chatId);
  if (!chat) {
    chat = { id: crypto.randomUUID(), title: text.slice(0, 60), updated: Date.now(), messages: [] };
    d.chats.unshift(chat);
  }
  chat.messages.push({ role: 'user', content: text });

  // Claude needs the conversation to start with the student and alternate.
  const convo = [];
  for (const m of chat.messages) {
    if (!convo.length && m.role !== 'user') continue;
    if (convo.length && convo[convo.length - 1].role === m.role) convo[convo.length - 1].content += '\n\n' + m.content;
    else convo.push({ role: m.role, content: m.content });
  }

  let reply;
  try {
    reply = await agent.ask(convo, d.plan, user.name);
  } catch (e) {
    chat.messages.pop();
    if (!chat.messages.length) d.chats = d.chats.filter((x) => x !== chat);
    console.error(e);
    return err(502, 'ai_error', "Waqt can't connect right now. Please send your message again in a moment.");
  }
  chat.messages.push({ role: 'assistant', content: reply });
  chat.updated = Date.now();
  d.chats = [chat, ...d.chats.filter((x) => x !== chat)].slice(0, MAX_CHATS);
  d.usage.count += 1;
  d.email = user.email;
  await store.save(user.id, d);
  return { status: 200, body: { chatId: chat.id, title: chat.title, reply } };
}

const TT_PROMPT = `You are a timetable parser. Extract university class information from the provided content.
Return ONLY a JSON array of classes. Each class object must have:
- "course": course code (e.g. "BSHR3206")
- "day": day name in English lowercase (e.g. "sunday", "monday")
- "from": start time in 24h format "HH:MM" (e.g. "08:00")
- "to": end time in 24h format "HH:MM" (e.g. "09:50")
- "room": room/location if found, otherwise empty string

If you cannot find any class information, return an empty array [].
Return ONLY the JSON array, no explanation.`;

async function extractTimetable(user, body) {
  const g = guard(user); if (g) return g;
  if (!process.env.ANTHROPIC_API_KEY) return err(500, 'no_key', 'AI key missing');

  const content = [];
  if (body.image) {
    const mediaType = body.mediaType || 'image/png';
    content.push({ type: 'image', source: { type: 'base64', media_type: mediaType, data: body.image } });
    content.push({ type: 'text', text: 'Extract all class/lecture information from this timetable image.' });
  } else if (body.text) {
    content.push({ type: 'text', text: 'Extract all class/lecture information from this text:\n\n' + String(body.text).slice(0, 8000) });
  } else {
    return err(400, 'empty', 'No content provided.');
  }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: process.env.CLAUDE_MODEL || 'claude-haiku-5-5',
      max_tokens: 1500,
      system: TT_PROMPT,
      messages: [{ role: 'user', content }]
    }),
    signal: AbortSignal.timeout(30000)
  });
  if (!res.ok) return err(502, 'ai_error', 'Could not process the timetable right now.');
  const data = await res.json();
  const raw = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  try {
    const match = raw.match(/\[[\s\S]*\]/);
    const classes = match ? JSON.parse(match[0]) : [];
    return { status: 200, body: { classes } };
  } catch {
    return { status: 200, body: { classes: [] } };
  }
}

module.exports = { userFrom, getState, putPlan, getChat, deleteChat, postChat, extractTimetable };
