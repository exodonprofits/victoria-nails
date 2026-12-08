# Genie Music Box V0.7 — AI-Ready Starter

**Simple: Create · Change · Improve.** Suno default, Udio/generic handoff. Real AI generation works after you set a server-side OpenAI API key. Optional Supabase cloud saves after configuring a project and anonymous authentication.

## Run

1. Install Node.js 20+.
2. `npm install`
3. Copy `.env.example` to `.env.local` and set `OPENAI_API_KEY` (never a public/client variable). Set a model available to your account.
4. `npm run dev`, then visit http://localhost:3000.
5. For cloud saves, create a Supabase project, execute `supabase/schema.sql` in SQL Editor, enable anonymous sign-ins in Authentication settings, and set both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Restart dev server.

## What works

- Three modes: Create, Change (Style Remix or Nhạc Chế), Improve.
- Real server-side LLM request with output parsing and explicit configuration errors.
- The **Style Remix** endpoint enforces master lyrics byte-for-byte unchanged, regardless of model response.
- Editable song kits, clipboard export, variations, TXT downloads.
- Cloud project and variation saves with Supabase RLS when configured; anonymous sign-in is per browser session/device unless upgraded to full login.
- Open Suno or Udio manually, then copy/paste instructions.

## What does not work yet

- No live song/video/audio generation, analysis of social links, audio uploads, note-for-note alignment, automatic Suno form filling or provider API control.
- A reference URL is merely context. Do not claim it was listened to.
- Melody retention needs an authorized reference and compatible music software; it isn't guaranteed.
- RLS and model safety should undergo further security testing before public deployment.
- No account management, billing, usage quotas, rate limiting, background processing or production observability. Add these before a public beta; the current API can incur usage charges if exposed.

## Files

- `app/page.tsx`: main responsive interface
- `app/api/song-kit/route.ts`: server-side AI generation and safeguards
- `supabase/schema.sql`: project / variation tables and ownership policies
- `lib/`: shared types and Supabase browser client

## Acceptance checks

- Create produces fresh lyrics when the AI key is valid.
- Change > Style Remix returns lyrics **identical** to input master lyrics.
- Improve preserves unspecified sections as much as the model can; review edits manually.
- Change > Retain Melody without rights confirmation is blocked from generation; confirming rights still does not validate them.
- Missing API key visibly returns a 503 configuration message, not mock content.
- Project saves cannot be read by a different signed-in Supabase user.
