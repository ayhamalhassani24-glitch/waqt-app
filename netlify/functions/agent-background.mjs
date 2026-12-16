// Runs one agent answer with no 10-second ceiling, writing progress as it goes.
// The page polls /api/job/<id> and shows the text as it grows.
import { getStore } from '@netlify/blobs';
import crypto from 'node:crypto';
import { jobs, streamClaude, streamPrompt, friendlyError } from '../../api/src/lib/agent.mjs';

const sha = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const sessions = () => getStore({ name: 'waqt-sessions', consistency: 'strong' });
const users = () => getStore({ name: 'waqt-users', consistency: 'strong' });

export default async (req) => {
  let job = null;
  try {
    const { jobId, token } = await req.json().catch(() => ({}));
    if (!jobId || !token) return new Response('bad request', { status: 400 });
    const s = await sessions().get(sha(token), { type: 'json' });
    if (!s || s.exp < Date.now()) return new Response('not allowed', { status: 401 });
    job = await jobs().get(jobId, { type: 'json' });
    if (!job || job.userId !== s.userId) return new Response('no such job', { status: 404 });
    if (job.done || job.started) return new Response('already running', { status: 200 });

    job.started = Date.now();
    await jobs().setJSON(jobId, job);

    let text = '';
    let lastWrite = 0;
    const onDelta = async (piece) => {
      text += piece;
      const now = Date.now();
      if (now - lastWrite > 450) {
        lastWrite = now;
        await jobs().setJSON(jobId, { ...job, text, at: now });
      }
    };

    if (job.kind === 'task') {
      await streamPrompt(job.system, job.convo, onDelta);
    } else {
      await streamClaude(job.convo, job.plan, job.name, onDelta, job.lang);
      // save the answer into the student's chat
      try {
        const d = (await users().get(sha(job.userId), { type: 'json' })) || null;
        if (d && Array.isArray(d.chats)) {
          const chat = d.chats.find((c) => c.id === job.chatId);
          if (chat) {
            chat.messages.push({ role: 'assistant', content: text });
            chat.updated = Date.now();
            d.chats = [chat, ...d.chats.filter((c) => c !== chat)].slice(0, 50);
            d.usage = d.usage && d.usage.day ? d.usage : { day: '', count: 0 };
            d.usage.count = (d.usage.count || 0) + 1;
            await users().setJSON(sha(job.userId), d);
          }
        }
      } catch (e) { console.error('save chat', e && e.message); }
    }

    await jobs().setJSON(jobId, { ...job, text, done: true, at: Date.now() });
    return new Response('ok', { status: 200 });
  } catch (e) {
    console.error('agent-background', e && e.message);
    if (job) {
      try { await jobs().setJSON(job.id, { ...job, done: true, error: friendlyError(e), at: Date.now() }); } catch {}
      // drop the dangling user message so the student can simply resend (chat jobs only)
      if (job.kind !== 'task') try {
        const d = await users().get(sha(job.userId), { type: 'json' });
        if (d && Array.isArray(d.chats)) {
          const chat = d.chats.find((c) => c.id === job.chatId);
          if (chat && chat.messages.length && chat.messages[chat.messages.length - 1].role === 'user') {
            chat.messages.pop();
            if (!chat.messages.length) d.chats = d.chats.filter((c) => c !== chat);
            await users().setJSON(sha(job.userId), d);
          }
        }
      } catch {}
    }
    return new Response('error', { status: 500 });
  }
};
