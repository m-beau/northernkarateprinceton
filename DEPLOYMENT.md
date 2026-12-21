# Deployment guide

The site is an Astro site on Cloudflare Pages (project `northernkarateprinceton`). The public
pages are plain static files. The members space at `/kata/` (the kata curriculum, with each
student's practice log) sits behind a sign-in that runs on Cloudflare too.

## How the members space sign-in works

1. A visitor opens `/kata/` and is sent to the sign-in page, `/kata/signin`.
2. They enter their email. If we don't know it, they add their name and are saved as **pending**.
3. The administrator gets an email, opens `/kata/admin`, and presses **Approve** or **Decline**.
4. An approved member gets an email with a sign-in link. From then on, entering their email
   on the sign-in page sends them a new link and a 6-digit code.
5. Approval never expires. It ends only if the administrator presses **Revoke**.
6. A browser stays signed in for 400 days, and each visit starts the 400 days again.

Nothing under `/kata/` is served to someone who isn't signed in: pages, pictures, guide books
and data all pass through `functions/kata/_middleware.js`.

| Where | What |
| --- | --- |
| `functions/kata/` | The gate, the sign-in page, the administrator's page and the `/kata/api/` calls |
| `server/kata/core.js` | Members, sign-in links, sessions and emails |
| `server/kata/practice.js` | Belts, logged kata runs, boards and streaks |
| `server/kata/pages.js` | The sign-in page and the frame of the student database page |
| `server/kata/schema.sql` | The database tables |
| `public/kata/` | The curriculum app itself |
| `public/kata/admin.js`, `admin.css` | The student database page (`/kata/admin`) |

## Belts and practice

These are two separate things, and both live in the database.

- **Practice** is logged by the student. Each press of "Log a Practice Run" on a kata adds one
  run for that day. Every fifth run of a kata breaks a board and the five-count starts again;
  the all-time count beside it never resets. The day streak counts days in a row with at
  least one run.
- **The belt** is set by the administrator only, on the student database page. No amount of
  practice changes it.

The administrator can also correct any student's counts on that page. Students see their own
belt, streak and history by clicking their name at the top of the members space.

## One-time setup 

Do these in order. Everything here is on free plans.

### 1. Resend (sends the emails)

1. In [Resend](https://resend.com), go to **Domains** and add `northernkarateprinceton.com`.
   Choose **Sign in to Cloudflare** so the DNS records are added for you. Wait until the
   domain shows as verified.
2. Go to **API Keys** and create a key named `website` with **Sending access**, limited to
   that domain. Copy it for step 3.

### 2. The database

```bash
npx wrangler login
```

```bash
npx wrangler d1 create nks-kata
```

Copy the `database_id` it prints into `wrangler.toml`, in place of `PASTE-THE-DATABASE-ID-HERE`.
Then create the tables:

```bash
npm run db:remote
```

If the database was created before belts and practice logs were added (December 2026), run
this once as well. It adds the `belt` column and the `kata_runs` table, and removes the old,
unused `progress` table:

```bash
npm run db:upgrade:remote
```

### 3. Secrets

Each command asks for the value. Nothing is written to this repo.

```bash
npx wrangler pages secret put RESEND_API_KEY --project-name northernkarateprinceton
```

```bash
npx wrangler pages secret put ADMIN_EMAIL --project-name northernkarateprinceton
```

`ADMIN_EMAIL` is the address that receives access requests and may open `/kata/admin`.
For more than one administrator, separate the addresses with commas.

In the Cloudflare dashboard, delete the old plain-text `RESEND_API_KEY` variable if it is
still there.

### 4. Spam check on the sign-in form (optional)

1. In the Cloudflare dashboard, go to **Turnstile**, add a widget for
   `northernkarateprinceton.com`, and copy its two keys.
2. Put the site key in `wrangler.toml` as `TURNSTILE_SITE_KEY` (it isn't secret).
3. Set the secret key:

```bash
npx wrangler pages secret put TURNSTILE_SECRET --project-name northernkarateprinceton
```

Without these, the form still works and is protected by rate limits only.

### 5. Deploy and check

Push to GitHub and Cloudflare Pages builds the site. Then check, in a private browser window:

- `https://northernkarateprinceton.com/kata/data/curriculum.json` must say "Please sign in."
- `https://northernkarateprinceton.com/kata/` must show the sign-in page.
- Sign in with the administrator's address, then open `/kata/admin`.

## Running it on your computer

```bash
cp .dev.vars.example .dev.vars
```

```bash
npm run db:local
```

```bash
npm run dev:wrangler
```

Open `http://localhost:8788`. Emails are not sent: they are printed in the terminal, so copy
the sign-in link or code from there. Sign in as `sensei@dojo.test` to be the administrator.

## Day to day

Everything below is on the student database page, `/kata/admin`. Signed in as the
administrator, click your name at the top of the members space, then **Student database**.

- **Approve someone:** open the link in the request email, or use **Waiting for approval** at
  the top of the page.
- **Give a student their belt:** pick it in the **Belt** column. It is saved at once.
- **Correct a name:** click it, type, press Enter.
- **Correct a kata count:** press **Kata** on the student's row, then **−** or **+** beside the
  kata. Each press changes the count by one.
- **Mend a streak, or fix one exact day:** switch to **Raw tables**, and add or remove a run
  on that day in `kata_runs`.
- **Remove someone who left:** **Revoke**. They are signed out at once. Tick **Show declined
  and revoked** to approve them again or delete them for good.
- **Change the administrator:** set `ADMIN_EMAIL` again (step 3) and redeploy.
- **Look at the data without the website:** Cloudflare dashboard, **Storage & Databases**,
  **D1**, `nks-kata`.

## Security notes

- Never commit `.dev.vars` or any key. `.gitignore` already excludes `.dev.vars`.
- The Resend key only needs **Sending access**.
- The database holds members' names, email addresses, belts and practice logs. Only hashes
  of sign-in links and session cookies are stored, never the values themselves.
