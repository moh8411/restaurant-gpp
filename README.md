# GPP Restaurant

GPP Restaurant is a Next.js dashboard for company meal attendance, inventory, purchases, and stock consumption. It uses Supabase for authentication and data storage.

## Local development

Use Node.js 24. Install dependencies with `npm ci`. Add the following settings to `.env.local` using values from a Supabase project provisioned for GPP Restaurant.

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (server only)

Run `npm run dev` and open [localhost:3000](http://localhost:3000).

## Verification

```sh
npm run lint
node --test src/app/dashboard/attendance/monthly/attendance-rules.test.mjs
npm run build
```
