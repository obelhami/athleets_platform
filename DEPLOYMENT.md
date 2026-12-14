# Production deployment

This app can run with the frontend on Vercel, the API on Render, and PostgreSQL
on Supabase. Keep the database credentials and all server secrets in provider
environment settings; do not commit them or send them in chat.

## 1. Set up Supabase

1. Create a Supabase project and save its database password securely.
2. In **Connect**, copy the **Session pooler** connection string. Render services
   use IPv4, so use the pooler rather than the direct database address.
3. Keep the connection string for the Render `DATABASE_URL` setting. If the
   password contains URL-reserved characters, URL-encode it before using it in
   the connection string.

## 2. Deploy the API to Render

Create a **Web Service** from this repository with:

| Setting | Value |
| --- | --- |
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm ci && npx prisma generate` |
| Start Command | `npm start` |
| Health Check Path | `/` |

Set these environment variables on the Render service:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `COOKIE_SECURE` | `true` |
| `DATABASE_URL` | Supabase Session pooler connection string |
| `FRONTEND_URL` | The exact public frontend origin, e.g. `https://app.example.com` |
| `JWT_ACCESS_SECRET` | A unique, long random secret |
| `JWT_REFRESH_SECRET` | A different unique, long random secret |
| `JWT_PASSWORD_RESET_SECRET` | Another unique, long random secret |

For the optional email/password-reset feature, also set `SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM`. For 42 Intra sign-in, set
`FT_CLIENT_ID`, `FT_CLIENT_SECRET`, and `FT_REDIRECT_URI`.

Add a custom domain to the Render service, such as `api.example.com`. Once the
service is deployed and has its environment variables, run migrations against
the production database from the Render shell:

```sh
npx prisma migrate deploy
```

Run the seed once if you want the initial super-user account. Set
`FIRST_SUPER_USER_EMAIL` and `FIRST_SUPER_USER_PASSWORD` (and optionally the
name/phone variables) on Render, then run:

```sh
node prisma/seed.js
```

The seed can also create a second super-user with the `SECOND_SUPER_USER_*`
variables. Remove the initial password variables after seeding. Re-running the
seed does not reset an existing user's password.

## 3. Deploy the frontend to Vercel

Import the same repository into Vercel and set:

| Setting | Value |
| --- | --- |
| Root Directory | `frontend` |
| Framework Preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Environment Variable | `VITE_API_URL=https://api.example.com` |

Add a custom domain to Vercel, such as `app.example.com`, and update Render's
`FRONTEND_URL` to that exact origin. The `frontend/vercel.json` file provides
the SPA fallback needed for client-side routes.

Use the custom domains under the **same parent domain** (`app.example.com` and
`api.example.com`). The app's auth cookies use `SameSite=Lax`; the default
`*.vercel.app` and `*.onrender.com` domains are cross-site, which can prevent
the browser from sending those cookies. Keep `COOKIE_SECURE=true` for HTTPS.

## 4. Configure 42 Intra OAuth (if used)

Register this exact callback URL in the 42 Intra application and set it as
Render's `FT_REDIRECT_URI`:

```text
https://api.example.com/api/auth/42/callback
```

After changing Vercel environment variables, redeploy the frontend so the
`VITE_API_URL` value is included in the built assets.

## 5. Verify

1. Visit `https://api.example.com/`; it should return `{"status":"ok","service":"athleets-api"}`.
2. Open `https://app.example.com`, sign in, refresh the page, then sign out.
3. Test password reset/email and 42 sign-in only if those integrations are configured.
