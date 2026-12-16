# WhatsApp Platform (POC)

A small web app that connects to the **WhatsApp Business Cloud API** and gives you a **shared inbox**:
customers message your WhatsApp number, the messages appear in the browser, and your team can reply.

What works today:

- Receives WhatsApp messages (webhook), checking that each one really comes from Meta
- Saves contacts, chats and messages in a Postgres database
- Sends text replies and approved **template** messages
- Shows delivery ticks: sent ✓, delivered ✓✓, read, or failed (with the reason)
- Blocks free-text replies after WhatsApp's 24-hour window, and tells you to use a template
- Inbox web page with sign-in through **Zitadel** (own account per person, roles: owner, admin, agent, viewer), or a shared username and password until Zitadel is set up
- Placeholder for Meta **Embedded Signup** (for onboarding customer businesses later)

## How it fits together

```
Customer's WhatsApp ──▶ Meta ──▶ /api/webhook ──▶ queue (in Postgres) ──▶ worker ──▶ database
                                                                                      │
Your team ◀──────────────── Inbox web page ◀──────────────────────────────────────────┘
          ──── reply ────▶ WhatsApp Cloud API ──▶ Customer
```

The **queue** means the webhook answers Meta instantly and a separate **worker** saves the data.
If something fails, the worker retries automatically. This keeps costs low as you grow:
there's no extra service like Redis to pay for, because the queue lives in the same Postgres database.

| Tech | What it does | Why |
|---|---|---|
| TypeScript | Language | Catches many mistakes before the app even runs |
| Next.js | Website + API | One project for both, deploys anywhere |
| Postgres + Drizzle | Database | Works with Supabase today and any cheap server tomorrow |
| pg-boss | Queue | Uses Postgres, so no extra cost |

---

## 1. One-time setup on your computer

1. Install **Node.js 22** or newer from <https://nodejs.org> (choose "LTS").
2. Download this project and open a terminal in its folder.
3. Install the building blocks:
   ```bash
   npm install
   ```
4. Make your settings file:
   ```bash
   cp .env.example .env
   ```
   Open `.env` in a text editor. You'll fill it in over the next steps.

## 2. Get a database (Supabase, free)

1. Sign up at <https://supabase.com> and create a new project. Save the database password it asks for.
2. Click **Connect** (top of the project page) and copy the **Session pooler** connection string.
3. Put it in `.env` as `DATABASE_URL`, replacing `[YOUR-PASSWORD]` with your password.
4. Create the tables:
   ```bash
   npm run db:migrate
   ```
   You should see "Database is up to date."

> Prefer your own computer? If you have Docker, `docker compose up -d db` starts a local database,
> and the default `DATABASE_URL` in `.env.example` already points to it.

## 3. Connect WhatsApp (Meta test number)

1. Go to <https://developers.facebook.com>, open your app, then **WhatsApp → API Setup**.
2. Copy into `.env`:
   - **Temporary access token** → `WHATSAPP_ACCESS_TOKEN` (it expires after about 24 hours; for longer use, create a System User token in Business Settings)
   - **Phone number ID** → `WHATSAPP_PHONE_NUMBER_ID`
3. Go to **App Settings → Basic**, click "Show" next to **App Secret**, copy it to `WHATSAPP_APP_SECRET`.
4. Make up a long random text for `WHATSAPP_VERIFY_TOKEN` (for example, mash the keyboard).
5. Choose an inbox login: `INBOX_USER` and `INBOX_PASSWORD`. (Later, switch to proper accounts with [docs/zitadel-setup.md](docs/zitadel-setup.md).)
6. On the API Setup page, add your own phone number as a test recipient (the test number can only message numbers you add there).

## 4. Run it

Open **two** terminals in the project folder:

```bash
npm run dev       # terminal 1: the website, at http://localhost:3000
npm run worker    # terminal 2: the background worker that saves incoming messages
```

Open <http://localhost:3000> and log in with your inbox username and password.

### Let Meta reach your computer

Meta needs a public web address for the webhook. While testing on your computer, use a tunnel such as
[ngrok](https://ngrok.com) (`ngrok http 3000`) or Cloudflare Tunnel. It gives you an address like
`https://abcd.ngrok-free.app`.

In Meta: **WhatsApp → Configuration → Webhook → Edit**:

- **Callback URL**: `https://YOUR-ADDRESS/api/webhook`
- **Verify token**: the same text as `WHATSAPP_VERIFY_TOKEN`
- Click **Verify and save**, then under **Webhook fields** subscribe to **messages**.

### Try it

1. In the inbox click **+ New chat**, type your own number with country code (e.g. `919876543210`) and send the `hello_world` template.
2. You get it on WhatsApp. Reply to it.
3. Your reply appears in the inbox within a few seconds. You can now send free text for 24 hours.

## 5. Put it online

### Option A: free to start (Vercel + Supabase)

1. Import this GitHub repo at <https://vercel.com/new> (Framework: Next.js, no other settings needed).
2. In Supabase click **Connect** and copy the **Transaction pooler** connection string (port `6543`).
   Serverless functions open many short connections, and the transaction pooler handles that best.
3. In Vercel → Project → Settings → Environment Variables, add these for **Production**:
   `DATABASE_URL` (the 6543 string), `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`,
   `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `INBOX_USER`, `INBOX_PASSWORD` (or the Zitadel
   settings from [docs/zitadel-setup.md](docs/zitadel-setup.md)), and
   **`WEBHOOK_MODE=inline`**. Vercel can't run an always-on worker, so in this mode the webhook
   saves messages itself.
4. Redeploy (Deployments → ⋯ → Redeploy). Production builds run `npm run db:migrate` first
   (see the `vercel-build` script), so the tables are created for you. Preview builds skip it.
5. Optional: Settings → Domains → add a subdomain such as `whatsapp.example.com`, and add the
   `CNAME` record Vercel shows at your DNS provider.
6. In Meta set the Callback URL to `https://YOUR-DOMAIN/api/webhook`.

### Option B: cheapest when you grow (your own server)

A small VPS (Hetzner, DigitalOcean, etc., roughly ₹400–1,000 a month) can run the database,
website and worker together. Install [Coolify](https://coolify.io) on it for a Vercel-like dashboard,
or simply:

```bash
docker compose up -d --build
```

Keep `WEBHOOK_MODE=queue` here. If traffic grows, start more worker copies.
To move your data from Supabase, use `pg_dump` and `pg_restore` (standard Postgres tools).

---

## Everyday commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the website in development mode |
| `npm run worker` | Start the background worker |
| `npm run db:migrate` | Create or update database tables |
| `npm run db:generate` | After editing `src/db/schema.ts`, create the change file for the database |
| `npm test` | Run the automatic checks |
| `npm run typecheck` | Check the code for type mistakes |

## Where things are

```
src/app/api/webhook/route.ts     Receives events from Meta (checks the signature)
src/app/api/embedded-signup/     Placeholder for onboarding customer businesses
src/app/inbox/                   The inbox web page and its buttons
src/lib/whatsapp.ts              Everything that talks to the WhatsApp API
src/lib/process-webhook.ts       Saves incoming messages and delivery ticks
src/lib/outbound.ts              Sends a message and saves it
src/lib/queue.ts                 The Postgres queue
src/worker/index.ts              The background worker
src/db/schema.ts                 Database tables
src/proxy.ts                     Login check for every page
src/lib/auth/                    Zitadel login, sessions, roles and permissions
src/app/api/auth/                Login, callback and logout routes
docs/zitadel-setup.md            How to set up Zitadel
drizzle/                         Database change files
```

## Not built yet (next steps)

- Embedded Signup, so each customer business connects its own number (multi-business support)
- Each company seeing only its own chats (companies, per-company data)
- Images, documents and other media
- Template management (create and check approval status from the app)
- Live updates instead of refreshing every 5 seconds

## Safety notes

- Never share or commit your `.env` file. It is already excluded from git.
- The webhook rejects any request not signed with your App Secret.
- If a token leaks, create a new one in Meta and update `.env`.
