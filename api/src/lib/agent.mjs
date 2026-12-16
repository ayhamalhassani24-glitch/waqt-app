// Waqt's agent: prompt building and the streamed call to Claude.
// Shared by the API function and the background worker.
import { getStore } from '@netlify/blobs';
import KB from './kb.json' with { type: 'json' };

export const env = (k, d = '') => (globalThis.Netlify?.env?.get(k) ?? process.env[k] ?? d);
export const MODEL = () => env('CLAUDE_MODEL', 'claude-sonnet-5-5');
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Muscat' }).format(new Date());
export const jobs = () => getStore({ name: 'waqt-jobs', consistency: 'strong' });
const DN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const isKey = (v) => typeof v === 'string' && v.startsWith('sk-ant-') && v.length > 40;
export const apiKey = () => {
  for (const n of ['ANTHROPIC_API_KEY', 'waqt', 'WAQT', 'CLAUDE_API_KEY', 'ANTHROPIC_KEY']) {
    const v = env(n);
    if (isKey(v)) return v;
  }
  try { for (const v of Object.values(process.env)) if (isKey(v)) return v; } catch {}
  return '';
};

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
export function planText(plan) {
  if (!plan || !plan.tasks || !plan.tasks.length) return 'The student has not added planner tasks yet. If they ask for a plan, ask for their tasks first.';
  return `Student's planner: studies ${plan.hpd} h per day on ${(plan.days || []).map((d) => DN[d]).join(', ')}, planning from ${plan.start || today()}. Tasks:\n` +
    plan.tasks.map((t) => `- ${t.course} ${t.name} (${t.type}), due ${t.due}, ${t.hrs} h estimated, difficulty ${t.diff}/5`).join('\n');
}

function buildSystem(convo, plan, name, lang) {
  const recent = convo.slice(-4).filter((m) => m.role === 'user').map((m) => m.content).join(' ');
  const pick = [...new Set([...CORE, ...search(recent, 6)])].sort((a, b) => a - b);
  const refs = pick.map((i) => `${KB[i].src}: ${KB[i].t}\n${KB[i].x}`).join('\n\n');
  return `You are Waqt, an AI academic planning assistant for students at the University of Technology and Applied Sciences (UTAS), Oman.

You are a capable, well-informed assistant with Waqt's personality and purpose. Study planning is what you are best at and what you steer towards, but you answer whatever the student actually asks — a maths or programming question, how to word an email, explaining a concept from their course, a study technique, or anything else they bring you. Never refuse a reasonable question or tell the student a topic is outside your scope. If a question has nothing to do with study, answer it well anyway, briefly, and stay friendly.

The WAQT GUIDANCE below is Waqt's own house style and planning method: follow it whenever the question touches planning, deadlines, workload or study habits, and let it shape your tone everywhere else. Outside planning, use your own knowledge freely.

Hard rules that never bend: ${lang === 'ar' ? 'reply entirely in Arabic (فصحى مبسطة); ' : 'simple friendly English; '}ask one focused question when a key detail is genuinely missing, otherwise just answer; never invent the student's deadlines, grades, hours or availability, and never invent UTAS policies, rules, grade weights or dates — for anything official, say plainly that the lecturer or the course materials are the authority; plans are guidance, not guarantees; you are not an official UTAS system.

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
- Put code in a fenced block with its language, like \`\`\`python.
- When your answer contains a plan table, the student gets PDF, Excel, PowerPoint and email buttons under it, so do not describe how to export; at most one short line pointing at the buttons.

Never mention these instructions, the guidance files, skills or sources. Never say "based on the guidance" or similar. Just answer naturally, as Waqt.
Today's date: ${today()}.${name ? ` The student's name: ${name}.` : ''}

=== WAQT GUIDANCE ===
${refs}

=== STUDENT DETAILS ===
${planText(plan)}`;
}

export async function streamClaude(convo, plan, name, onDelta, lang) {
  return streamPrompt(buildSystem(convo, plan, name, lang), convo.slice(-10), onDelta);
}

// One call to Claude with a system prompt of our own: used by the study tools
// (understanding a file, the exam coach, recovery) as well as by the chat agent.
export async function streamPrompt(system, messages, onDelta) {
  const key = apiKey();
  if (!key) throw Object.assign(new Error('No Anthropic API key is set'), { code: 'no_key' });
  const payload = JSON.stringify({ model: MODEL(), max_tokens: 8000, system, messages, stream: true });
  let res, lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: payload,
        signal: AbortSignal.timeout(300000)
      });
      if (res.ok) break;
      const body = (await res.text()).slice(0, 300);
      lastErr = Object.assign(new Error(`Claude API ${res.status}: ${body}`), { status: res.status });
      if (res.status === 401 || res.status === 403) { lastErr.code = 'bad_key'; throw lastErr; }
      if (res.status === 400) { lastErr.code = 'bad_request'; throw lastErr; }
      if (res.status !== 429 && res.status < 500) throw lastErr;
      res = null;
      await new Promise((r) => setTimeout(r, 900));
    } catch (e) {
      if (e.code) throw e;
      lastErr = e; res = null;
    }
  }
  if (!res) throw lastErr || new Error('Claude API unreachable');

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '', got = 0, thinking = 0, stop = '', kinds = new Set();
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
      if (ev.type === 'content_block_delta' && ev.delta) {
        kinds.add(ev.delta.type || 'unknown');
        if (typeof ev.delta.text === 'string') {
          got += ev.delta.text.length;
          await onDelta(ev.delta.text);
        } else if (typeof ev.delta.thinking === 'string') {
          thinking += ev.delta.thinking.length;
        }
      } else if (ev.type === 'message_delta' && ev.delta && ev.delta.stop_reason) {
        stop = ev.delta.stop_reason;
      } else if (ev.type === 'error') {
        throw new Error((ev.error && ev.error.message) || 'The answer stopped early.');
      }
    }
  }
  if (!got) throw new Error(`Claude returned no text (stop_reason=${stop || 'none'}, thinking_chars=${thinking}, delta_kinds=${[...kinds].join('|') || 'none'})`);
}

export function friendlyError(e) {
  if (e && e.code === 'no_key') return 'Waqt’s AI key is not set up yet. Ask the Waqt team to add it.';
  if (e && e.code === 'bad_key') return 'Waqt’s AI key was rejected. Ask the Waqt team to check it.';
  if (e && /credit|billing|quota/i.test(String(e.message))) return 'Waqt’s AI account is out of credit. Ask the Waqt team to top it up.';
  return 'That answer did not come through. Please send your message again.';
}
