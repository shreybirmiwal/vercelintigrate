# Test Vercel Marketplace Integration (minimal)

This is a tiny **Vercel Marketplace Integration** callback demo. When someone installs it, the callback:

- Logs **connected**
- Logs the installer’s **Vercel projects**
- Redirects the browser to `/connected`

References:

- Vercel Marketplace API reference: https://vercel.com/docs/integrations/create-integration/marketplace-api/reference
- Vercel example implementation: https://github.com/vercel/example-marketplace-integration

## What’s implemented

- `GET /callback`: exchanges the `code` for an access token, then calls Vercel “list projects”, then `console.log`s.
- `GET /connected`: simple confirmation page.

## Local dev (optional)

1. Install deps:

```bash
npm install
```

2. Create `.env.local` (copy from `env.example`) and fill in:

- `INTEGRATION_CLIENT_ID`
- `INTEGRATION_CLIENT_SECRET`

3. Run:

```bash
npm run dev
```

If you want to test installs locally, expose your machine with something like ngrok and set the Integration redirect URL to `https://<your-ngrok-domain>/callback`.

## Recommended: deploy to Vercel (easiest)

1. Deploy this repo to Vercel so you get a public URL.
2. Create a **Marketplace Integration** in the Vercel Integrations Console and copy:
   - Client ID
   - Client Secret
3. In your Vercel project, set env vars:
   - `INTEGRATION_CLIENT_ID`
   - `INTEGRATION_CLIENT_SECRET`
4. In the Integration’s Marketplace settings set:
   - Base URL: `https://<your-deployed-app>`
   - Redirect Login URL: `https://<your-deployed-app>/callback`
5. Install the integration (“Add Integration”) and then check your Vercel deployment logs:
   - You should see `[test-integration] connected` and `[test-integration] projects`.
