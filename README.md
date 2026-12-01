# Life Moments

A calm, mobile-first community for sharing real-life moments without follower counts, likes, or popularity contests.

## Stack
- React + TypeScript + Vite
- Supabase Auth, Postgres, Row Level Security and private Storage
- Progressive Web App (PWA)

## First-build features
- Email/password sign-up and sign-in
- Public moments and private-to-author moments
- Topic feed and text search
- Image uploads (JPEG, PNG, WebP; 5 MB limit)
- Support comments, share links that open the selected moment, responsive layouts
- Private moments are visible to their author only
- Report and block actions with blocked authors filtered from the feed
- Automatic profile creation when a new auth account is registered
- RLS-protected profiles, moments, comments, blocks, reports, support messages and media bucket

## Local development
1. Install Node.js 20.19+.
2. Copy `.env.example` to `.env` and set the Supabase URL and publishable key.
3. Run `npm install`.
4. Run `npm run dev`.

## Environment
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Only a Supabase publishable key belongs in browser code. Never put a service-role or secret key in a `VITE_*` variable.

## Database
The initial schema is provisioned in the dedicated Life Moments Supabase project. It creates profile, moments, comments, blocks, reports and support-message tables, enables RLS, and provisions the private `moment-media` bucket.

## Current limitations
- No follower or like system by design.
- Reports are stored for moderation; an administrator review dashboard is not yet implemented.
- Messaging is a support-message data foundation, not a full real-time inbox.
- PWA install shell is present; offline content sync and push notifications are not implemented.
- Production hosting must be connected to the intended hosting account before deployment.
