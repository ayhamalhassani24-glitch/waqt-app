# Waqt — complete project

Waqt is an AI study planner for students at the University of Technology and
Applied Sciences (UTAS), Oman. This folder is the whole product: the website,
the backend, the AI agent's knowledge, the logo and these instructions.

**Live site:** https://waqt-utas.netlify.app
**Code:** https://github.com/ayhamalhassani24-glitch/waqt-app

## The Waqt team

| Founder | Role |
|---|---|
| Ayham Anwar Alhassani | Co-founder · contact (1330s2289@utas.edu.om) |
| Ibthal Yasser Alhussaini | Co-founder |
| Hawraa Bader Alaamri | Co-founder |
| Hind Hilal Alharthi | Co-founder |
| Hamza Khalid Alhousni | Co-founder |

---

## 1. What Waqt does

### Option 1 — Plan my week
Three numbered boxes, in order:

1. **Your study time** — hours per day, start date, which days you study.
2. **Your tasks** — course, type, task, deadline, hours needed, difficulty.
3. **Your weekly plan** — built automatically and updated as you type.

The planner splits big tasks into sessions of up to 2 hours, orders them by
deadline and then difficulty, never books more than the daily limit, and never
schedules study on or after a deadline day. The **deadline check** table shows,
for each task: hours needed, study time available before the deadline, hours
planned, and whether it fits or is at risk.

Take the plan away as **PDF, Excel, PowerPoint, CSV, print, or email**.

### Option 2 — Ask the AI agent
A chat powered by Claude, answering only from Waqt's own agent instructions and
skill files (64 sections in `api/src/lib/kb.json`). It sees the tasks from
Option 1. Students never see the sources — only the answer.

Under **every** answer there are buttons: Copy, PDF, Excel, PowerPoint and
"Email it to me", plus a **"Was this helpful?"** star rating. Ratings and
feedback go straight to the founder desk.

### Accounts
Students sign up with a UTAS email and a password. Plans and chats are saved to
the account and open on any device. Passwords are stored only as a salted
scrypt hash. Sessions last 30 days. After 10 wrong passwords an account locks
for 15 minutes.

### Founder access
The account **1330s2289@utas.edu.om** sees a private **Founder desk** on the
feedback section: every rating and message, who sent it, average stars, number
of students, and a CSV download. No other account can load it — the backend
checks the email on every request.

---

## 2. What is in this folder

| Path | What it is |
|---|---|
| `frontend/index.html` | The whole website: hero, both options, founders, feedback, founder desk |
| `frontend/login.html` | Sign up and log in |
| `frontend/logout.html` | Log out |
| `frontend/privacy.html`, `frontend/terms.html` | Privacy and terms |
| `frontend/logo.png`, `logo-small.png` | Cleaned Waqt logo, transparent rounded corners |
| `netlify/functions/api.mjs` | The backend: accounts, plans, chats, AI agent, feedback, email |
| `api/src/lib/kb.json` | Waqt's knowledge: the agent instructions and 3 skill files, 64 sections |
| `netlify.toml`, `package.json` | Build and hosting settings |

---

## 3. Putting a new version online

The site rebuilds itself whenever the code on GitHub changes.

1. Open https://github.com/ayhamalhassani24-glitch/waqt-app
2. Click **Add file → Upload files**.
3. Drag in the **contents** of this folder (the `frontend`, `netlify` and `api`
   folders, plus `netlify.toml`, `package.json`, `README.md`). Keep the folder
   structure — drag the folders themselves, not the files inside them.
4. Click **Commit changes**.
5. Netlify builds in about a minute. Check https://waqt-utas.netlify.app

---

## 4. Settings (Netlify → Site configuration → Environment variables)

| Name | Needed for | Value |
|---|---|---|
| `ANTHROPIC_API_KEY` | The AI agent | Your Claude API key, pasted **in full** |
| `ALLOWED_EMAIL_DOMAINS` | UTAS-only sign-ups | `utas.edu.om` |
| `FOUNDER_EMAILS` | Founder desk | `1330s2289@utas.edu.om` (default if unset) |
| `DAILY_MESSAGE_LIMIT` | Cost control | `60` messages per student per day |
| `CLAUDE_MODEL` | Optional | `claude-haiku-5-5` (default, fastest) |
| `BREVO_API_KEY` | Emailing plans | Brevo API key |
| `MAIL_FROM` | Emailing plans | A sender address verified in Brevo |
| `MAIL_FROM_NAME` | Optional | `Waqt` |

### The Claude API key
Create it at **platform.claude.com → API keys → Create key**, then copy the key
**at the moment it is shown**. The key is long. The value in the keys table is
masked and contains `…` — pasting that masked value is what causes the agent to
answer *"Waqt can't connect right now"*, and the logs then show
`Claude API 401: invalid x-api-key`. Add credit under **Billing**, or even a
correct key is refused.

After changing the key, redeploy: Netlify → **Deploys** → *Trigger deploy*, or
commit any small change on GitHub.

### Turning email on (free)
Without an email provider, "Email my plan" downloads the PDF instead and says
email is not switched on. To send real email:

1. Create a free account at brevo.com (300 emails a day).
2. **Senders & domains** → add your email as a sender and confirm it.
3. **SMTP & API → API keys** → create a key.
4. In Netlify add `BREVO_API_KEY` and `MAIL_FROM` (the sender you verified).

`RESEND_API_KEY` works instead of Brevo if you prefer Resend.

---

## 5. Testing on your own computer

Needs Node.js 20 or newer.

```
npm install
npx netlify dev
```

Then open the address it prints. Option 1 also works by opening
`frontend/index.html` directly — the plan is kept in that browser, and the
export buttons need an internet connection for the PDF, Excel and PowerPoint
libraries.

---

## 6. Where the data lives

Netlify Blobs, in four stores:

- `waqt-accounts` — one record per student: name, email, salted password hash
- `waqt-sessions` — login sessions, 30 days
- `waqt-users` — each student's plan, up to 50 chats, today's message count
- `waqt-feedback` — ratings and messages, read only by the founder account

Students can delete any chat and remove any task themselves.

---

## 7. Changing what the agent knows

`api/src/lib/kb.json` is a list of sections, each with `src` (which file it came
from), `t` (heading) and `x` (the text). Edit it, add sections, upload to
GitHub, and the agent uses the new knowledge on the next deploy. Students never
see these sources.

---

Waqt is a student project and not an official UTAS system. Study plans are
guidance, not a guarantee of results.
