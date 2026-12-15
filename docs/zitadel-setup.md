# Set up Zitadel login (free Zitadel Cloud)

This connects the inbox to Zitadel, so everyone signs in with their own account and gets a role:
**owner**, **admin**, **agent** or **viewer**. It takes about 20 minutes. Until you finish, the old
shared username and password keep working.

Zitadel's screens change from time to time. If a button has a slightly different name, look for the
closest match.

## 1. Create your free instance

1. Go to <https://zitadel.com>, click **Get started**, and sign up with your email.
2. Create a new **instance** on the free plan. Pick the region closest to India that is offered.
3. When it's ready, note its address, for example `https://mycompany-abc123.us1.zitadel.cloud`.
   This is `ZITADEL_ISSUER`.
4. Open the instance's **Console** and sign in as its first admin.

## 2. Name your own organization

Your instance starts with one organization. It is the platform's own organization (yours), not a
customer's. Rename it under **Organization → Settings**, for example to `Your Marketing Manager`.

## 3. Create the project and its roles

1. Go to **Projects → Create New Project**, name it `WhatsApp Inbox`.
2. In the project's **General** settings, turn on:
   - **Assert Roles on Authentication** (roles go into the login token)
   - **Check authorization on Authentication** (people with no role can't sign in)
3. Copy the project's **Resource Id**. This is `ZITADEL_PROJECT_ID`.
4. Under **Roles**, add four roles. The **Key** must be exactly as written, lowercase:

   | Key | Display name |
   | --- | --- |
   | `owner` | Owner |
   | `admin` | Admin |
   | `agent` | Agent |
   | `viewer` | Viewer |

## 4. Create the app connection

1. In the project, go to **Applications → New**. Name it `Inbox web`, type **Web**.
2. Authentication method: **Code** (uses a client secret).
3. Redirect URIs:
   - `https://whatsapp.dev.yourmarketingmanager.in/api/auth/callback`
   - `http://localhost:3000/api/auth/callback` (for your computer; turn on **Development Mode**
     so Zitadel accepts the `http://` address)
4. Post Logout URIs:
   - `https://whatsapp.dev.yourmarketingmanager.in/signed-out`
   - `http://localhost:3000/signed-out`
5. Create it, then copy the **Client Id** and **Client Secret** right away (the secret is shown only
   once). These are `ZITADEL_CLIENT_ID` and `ZITADEL_CLIENT_SECRET`.
6. Open the app's **Token Settings** and turn on **User roles inside ID Token** and
   **User Info inside ID Token**. Save.

## 5. Give yourself the owner role

Go to the project's **Authorizations** (sometimes called Role Assignments) → **New**, pick your own
user, and tick **owner**.

## 6. Add your brand (optional now)

Under **Default Settings → Branding**, upload your logo and set your colours. The login pages and
emails then look like your product.

## 7. Tell the app about Zitadel

Make a session secret (any random text of 32+ characters), for example with `openssl rand -base64 32`.

**On Vercel** (Project → Settings → Environment Variables, Production), add:

| Name | Value |
| --- | --- |
| `ZITADEL_ISSUER` | your instance address from step 1 |
| `ZITADEL_CLIENT_ID` | from step 4 |
| `ZITADEL_CLIENT_SECRET` | from step 4 |
| `ZITADEL_PROJECT_ID` | from step 3 |
| `APP_URL` | `https://whatsapp.dev.yourmarketingmanager.in` |
| `SESSION_SECRET` | the random text you made |

Then redeploy. Opening the inbox now sends you to the Zitadel login page. Once that works, you can
delete `INBOX_USER` and `INBOX_PASSWORD`.

**On your computer**, put the same values in `.env`, with `APP_URL=http://localhost:3000`.

## 8. Try a teammate and a customer company (optional)

- **A teammate in your own organization:** Users → New, then give them a role in the project's
  Authorizations. They get an email to set their password.
- **A test customer company:** Organizations → New (for example `Test company`). Then in
  **Projects → WhatsApp Inbox → Grants**, grant the project to `Test company` with all four roles.
  Switch to `Test company`, add a user, and give them a role under the granted project. They sign in
  with their own email and see their company's name and role in the inbox.

Each company only seeing its own chats comes in the next step of the plan (database changes). For
now, every signed-in person sees the same test inbox.

## Free plan limits

Zitadel Cloud's free plan allows 100 daily active users and 3 identity providers (SSO connections),
and the login pages use the Zitadel address. Before the first paying customer we move to a
self-hosted Zitadel on `login.yourmarketingmanager.in`. The app only needs new `ZITADEL_*` values then.
