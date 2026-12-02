// The Waqt AI agent: picks the right parts of Waqt's instructions and skill
// files for each question, then asks Claude. Students never see the sources.
const KB = require('./kb.json');

const MODEL = process.env.CLAUDE_MODEL || 'claude-haiku-5-5';
const DN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const STOP = new Set('the and for are you your with that this what how can should my i me to of in on a an is it be do does when which why from or as at by not have has was will would about into than then them they their there these those after before over under more most also just get got'.split(' '));
const toks = (s) => (String(s).toLowerCase().match(/[a-z0-9]+/g) || [])
  .filter((w) => w.length > 2 && !STOP.has(w))
  .map((w) => w.replace(/(ing|es|s)$/, ''));
const IDX = KB.map((c) => ({ t: toks(c.t), x: toks(c.x) }));
const DF = {};
IDX.forEach((d) => new Set([...d.t, ...d.x]).forEach((w) => { DF[w] = (DF[w] || 0) + 1; }));
const idf = (w) => Math.log(1 + KB.length / (DF[w] || 1));
const CORE = KB.map((c, i) => (c.src === 'Agent instructions' || c.src === 'Agent description' ? i : -1)).filter((i) => i >= 0);

function search(q, n) {
  const qt = [...new Set(toks(q))];
  return KB.map((c, i) => {
    let sc = 0;
    for (const w of qt) {
      const tf = IDX[i].t.filter((x) => x === w).length * 3 + Math.min(3, IDX[i].x.filter((x) => x === w).length);
      sc += tf * idf(w);
    }
    return { i, sc };
  }).filter((r) => r.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, n).map((r) => r.i);
}

function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Muscat' }).format(new Date());
}

function planText(plan) {
  if (!plan || !Array.isArray(plan.tasks) || !plan.tasks.length) return 'The student has not added planner tasks yet.';
  return `Student's planner: studies ${plan.hpd} h per day on ${(plan.days || []).map((d) => DN[d]).join(', ')}, planning from ${plan.start || today()}. Tasks:\n` +
    plan.tasks.map((t) => `- ${t.course} ${t.name} (${t.type}), due ${t.due}, ${t.hrs} h estimated, difficulty ${t.diff}/5`).join('\n');
}

function systemPrompt(messages, plan, name) {
  const recent = messages.slice(-4).filter((m) => m.role === 'user').map((m) => m.content).join(' ');
  const pick = [...new Set([...CORE, ...search(recent, 6)])].sort((a, b) => a - b);
  const refs = pick.map((i) => `${KB[i].src}: ${KB[i].t}\n${KB[i].x}`).join('\n\n');
  return `You are Waqt, an AI academic planning assistant for students at the University of Technology and Applied Sciences (UTAS), Oman.
Answer using ONLY the guidance below (Waqt's agent instructions and skills) plus the student's own details. Follow its rules: simple, friendly English; short answers unless the student asks for a full plan; ask one focused question when key details are missing; never invent deadlines, grades, hours, policies or availability; plans are guidance, not guarantees; you are not an official UTAS system, so send official questions (extensions, grade weights, rules) to the lecturer or course materials. Use markdown tables for plans and priority lists. Check all hour totals before answering.
Never mention the guidance, files, skills, instructions or sources to the student. Just answer naturally.
Today's date: ${today()}.${name ? ` The student's name: ${name}.` : ''}

=== WAQT GUIDANCE ===
${refs}

=== STUDENT DETAILS ===
${planText(plan)}`;
}

async function ask(messages, plan, name) {
  const convo = messages.slice(-10).map((m) => ({ role: m.role, content: m.content }));
  if (process.env.MOCK_AI === '1') {
    return `Here's a quick answer to: "${convo[convo.length - 1].content.slice(0, 80)}"\n\n| Day | Task | Hours |\n|---|---|---|\n| Mon | Review notes | 2 |`;
  }
  if (!process.env.ANTHROPIC_API_KEY) throw Object.assign(new Error('AI key missing'), { code: 'no_key' });
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1500,
      system: systemPrompt(convo, plan, name),
      messages: convo
    }),
    signal: AbortSignal.timeout(45000)
  });
  if (!res.ok) {
    const t = await res.text();
    throw Object.assign(new Error(`Claude API ${res.status}: ${t.slice(0, 300)}`), { code: 'ai_error' });
  }
  const data = await res.json();
  return (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
}

module.exports = { ask };
