// Azure Functions routes for Waqt. Static Web Apps only lets signed-in
// users reach /api/* (see staticwebapp.config.json).
const { app } = require('@azure/functions');
const h = require('../lib/handlers');

const wrap = (fn) => async (request) => {
  try {
    const user = h.userFrom(request.headers);
    const r = await fn(user, request);
    return { status: r.status, jsonBody: r.body };
  } catch (e) {
    console.error(e);
    return { status: 500, jsonBody: { error: 'server', message: 'Something went wrong. Please try again.' } };
  }
};
const json = async (req) => { try { return await req.json(); } catch { return {}; } };

app.http('state', {
  methods: ['GET'], authLevel: 'anonymous', route: 'state',
  handler: wrap((u) => h.getState(u))
});

app.http('plan', {
  methods: ['PUT'], authLevel: 'anonymous', route: 'plan',
  handler: wrap(async (u, req) => h.putPlan(u, await json(req)))
});

app.http('chat', {
  methods: ['POST'], authLevel: 'anonymous', route: 'chat',
  handler: wrap(async (u, req) => h.postChat(u, await json(req)))
});

app.http('chatById', {
  methods: ['GET', 'DELETE'], authLevel: 'anonymous', route: 'chats/{id}',
  handler: wrap((u, req) => (req.method === 'DELETE' ? h.deleteChat(u, req.params.id) : h.getChat(u, req.params.id)))
});

app.http('timetable', {
  methods: ['POST'], authLevel: 'anonymous', route: 'timetable',
  handler: wrap(async (u, req) => h.extractTimetable(u, await json(req)))
});
