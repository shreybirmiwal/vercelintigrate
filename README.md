# Test Vercel Marketplace Integration (native, minimal)

This is a tiny **Vercel Marketplace Integration** demo implementing the **native Marketplace API** partner endpoints. When someone installs it, Vercel calls:

- `GET /v1/installations/:installationId` (existence check)
- `PUT /v1/installations/:installationId` (create/update installation)
- `POST /v1/installations/:installationId/resources` (provision a resource when user connects a project)

References:

- Vercel Marketplace API reference: https://vercel.com/docs/integrations/create-integration/marketplace-api/reference
- Vercel example implementation: https://github.com/vercel/example-marketplace-integration

## What’s implemented

- `GET /v1/installations/:installationId`: returns 404 if the installation is not stored.
- `PUT /v1/installations/:installationId`: stores the installation payload (including `credentials.access_token` if present) and logs basic info. If a token is present, it attempts to call Vercel “list projects” and logs the count.
- `POST /v1/installations/:installationId/resources`: stores + logs resource provisioning requests and returns a minimal “ready” response.

## Local dev (optional)

1. Install deps:

```bash
npm install
```

2. Create `.env.local` (copy from `env.example`) if you want to require auth headers during testing.

3. Run:

```bash
npm run dev
```

If you want to test installs locally, expose your machine with something like ngrok and set the Integration Base URL to `https://<your-ngrok-domain>`.

## Recommended: deploy to Vercel (easiest)

1. Deploy this repo to Vercel so you get a public URL.
2. Create a **Marketplace Integration** in the Vercel Integrations Console and copy:
3. In the Integration’s Marketplace settings set:
   - Base URL: `https://<your-deployed-app>`
4. Install the integration (“Add Integration”) and then check your Vercel deployment logs:
   - You should see `[test-integration] installation upserted` and (optionally) `projectCount`.
