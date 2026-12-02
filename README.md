# Waqt: website, AI agent and Teams app

Waqt is a study planner for UTAS students with two options:

- **Plan my week**: students add tasks and study hours, and Waqt builds a timetable that checks every deadline.
- **AI agent**: a chat that answers study-planning questions using Waqt's agent instructions and skill files.

Students **sign in with their UTAS Microsoft (Outlook) account**. The first sign-in creates their Waqt account automatically. Their plan and every chat are saved, so they can sign in from any device or from Microsoft Teams and carry on.

## What's in this folder

| Folder or file | What it is |
|---|---|
| `frontend/` | The website: `index.html`, logo, sign-in pages for Teams, privacy and terms pages, and `staticwebapp.config.json` (sign-in and security settings) |
| `api/` | The backend (Azure Functions). It saves plans and chats and talks to Claude for the AI agent |
| `api/src/lib/kb.json` | Waqt's knowledge: your agent instructions and the 3 skill files, split into 64 sections |
| `teams/` | The Teams app: `manifest.json` and the two icons (kept out of GitHub; Claude gives you the ready zip) |
| `dev-server.js` | Lets you test everything on your own computer |

## What you need

1. **A Microsoft Azure account.** Students can usually get free Azure credit through Azure for Students using a university email. Check Microsoft's current offer.
2. **A GitHub account.** Azure deploys the website from GitHub.
3. **A Claude API key** from the Anthropic Console (console.anthropic.com). This pays for the AI agent's answers.
4. **For all UTAS students in Teams: UTAS IT.** Only a Teams admin can publish an app to everyone in the university.

## Step 1: Create storage for saved plans and chats

1. In the Azure portal, create a **Storage account** (Standard, LRS is enough).
2. Open it, go to **Access keys**, and copy the **Connection string**. You'll paste it in Step 3.

## Step 2: Put the website online

1. Upload this whole folder to a new GitHub repository.
2. In the Azure portal, create a **Static Web App**:
   - Plan: **Free** (or **Standard**; see Step 6)
   - Source: **GitHub**, pick your repository and branch
   - App location: `frontend`
   - Api location: `api`
   - Output location: leave empty
3. Azure builds the site and gives you an address like `https://happy-river-123.azurestaticapps.net`. Write it down.

## Step 3: Add the settings

In your Static Web App, open **Environment variables** (or **Configuration**) and add:

| Name | Value |
|---|---|
| `ANTHROPIC_API_KEY` | Your Claude API key |
| `STORAGE_CONNECTION_STRING` | The connection string from Step 1 |
| `ALLOWED_EMAIL_DOMAINS` | `utas.edu.om` (only these emails can use Waqt; subdomains are allowed too, for example `student.utas.edu.om`) |
| `DAILY_MESSAGE_LIMIT` | `60` (messages per student per day, to control AI cost) |
| `CLAUDE_MODEL` | Optional. Default is `claude-haiku-5-5`, the fastest model |

Check with UTAS IT which domain student emails use. If students have a different domain from staff, list both separated by a comma.

Save, then open your website and press **Sign in**. You'll go to Microsoft's real sign-in page. Waqt never sees passwords.

UTAS may show a "Permissions requested" or "Need admin approval" screen on first sign-in. If it says admin approval is needed, ask UTAS IT to approve the app.

## Step 4: Add Waqt to Microsoft Teams

1. Open `teams/manifest.json` and replace every `YOUR-SITE.azurestaticapps.net` with your real address from Step 2 (without `https://` in `validDomains`).
2. Select the three files inside `teams` (`manifest.json`, `color.png`, `outline.png`), right-click, and choose **Compress to ZIP file**. Zip the files themselves, not the folder.
3. **To test it yourself:** in Teams, go to **Apps**, then **Manage your apps**, then **Upload an app**, then **Upload a custom app**, and pick the zip. Your account may need custom app upload turned on.
4. **For all UTAS students:** send the zip to UTAS IT. They upload it in the **Teams admin center** under **Manage apps** to publish it to the university's app store. They can also pin it for all students with an app setup policy.

Inside Teams, **Sign in** opens a small Microsoft sign-in window, then Waqt loads the student's plan and chats.

## Step 5: Test on your computer first (optional)

You need Node.js 20 or newer.

```
cd api
npm install
cd ..
MOCK_AI=1 ALLOWED_EMAIL_DOMAINS=utas.edu.om node dev-server.js
```

Open http://localhost:4280. In this test mode, "Sign in" signs you in as a test student and the AI gives sample answers. On Windows PowerShell, set the variables first: `$env:MOCK_AI="1"; node dev-server.js`.

To test real AI answers locally, leave out `MOCK_AI` and set `ANTHROPIC_API_KEY`.

## Step 6: Only UTAS accounts at the sign-in page (optional)

On the Free plan, any Microsoft account can reach the sign-in page, but Waqt blocks every account outside `ALLOWED_EMAIL_DOMAINS`. That keeps the data UTAS-only.

To block other accounts at Microsoft's sign-in page itself, switch to the **Standard** plan. Register an app in UTAS's Microsoft Entra ID (UTAS IT does this) and add this to `staticwebapp.config.json`:

```json
"auth": {
  "identityProviders": {
    "azureActiveDirectory": {
      "registration": {
        "openIdIssuer": "https://login.microsoftonline.com/<UTAS_TENANT_ID>/v2.0",
        "clientIdSettingName": "AZURE_CLIENT_ID",
        "clientSecretSettingName": "AZURE_CLIENT_SECRET"
      }
    }
  }
}
```

Then add `AZURE_CLIENT_ID` and `AZURE_CLIENT_SECRET` to the settings from Step 3.

## Where data is saved

Each student has one private file in your Storage account (container `waqt-users`), named with a scrambled version of their Microsoft account ID. It holds their plan settings, tasks, up to 50 chats and today's message count. Students can delete chats themselves.

## Changing Waqt's knowledge

The agent's knowledge is in `api/src/lib/kb.json`. Each section has `src` (which file), `t` (the heading) and `x` (the text). Edit it or add sections, push to GitHub, and Azure redeploys automatically. Students never see these sources, only the answers.
