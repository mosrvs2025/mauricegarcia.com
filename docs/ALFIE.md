# Alfie, the site assistant

Alfie answers questions about the published work, links to it, and passes notes to Maurice. He needs no keys to run.

| Piece | File |
| --- | --- |
| Dock, panel, note form, avatar | `components/alfie/`, styles in `app/alfie.css` |
| Built-in answers (no network, no model) | `lib/alfie/engine.ts` |
| Optional model wording | `lib/alfie/llm.ts` |
| Storage | `lib/alfie/store.ts` |
| Request checks and admin token | `lib/alfie/guard.ts` |
| Routes | `app/api/alfie/{chat,log,leads}/route.ts` |

## Rules he follows

- **Facts come from `listedProjects()`**, `lib/profile.ts` and `lib/site.ts`. Drafts and unlisted projects are not in that list, so he cannot mention them. New published projects are picked up automatically.
- **No price talk.** Any money question goes to Maurice. A model reply that mentions money is thrown away and the built-in answer is used.
- **Maturity is stated as recorded**, and a missing answer is "I don't know that one".
- With a model key, the model only rewords the answer. Links, topic and the offer to leave a note always come from the engine. Timeouts, refusals and errors fall back to the built-in text.

## What is recorded

| Where | What |
| --- | --- |
| GA4 and Vercel Analytics | `alfie_open`, `alfie_message` (topic label, typed or suggested), `alfie_nav_click` (target), `alfie_lead_start`, `alfie_lead_submit`. Never names, emails or what was typed |
| Server log | One JSON line per event (`alfie_interaction`, `alfie_lead`): ids, topic, page, lengths. No visitor text |
| Database | Interactions (the question with emails and phone numbers removed) and leads |

Do Not Track or Global Privacy Control turns off both analytics and interaction records. A lead is always kept, because the visitor chose to send it.

## Environment

See `.env.example`. Set one store. Without a store, leads still reach the inbox when `RESEND_API_KEY` is set. With neither, the form says it could not deliver and gives the email address.

### Supabase

Run this in the SQL editor. **Row level security must stay on.** The site already ships a public anon key for the Playground, and without RLS that key could read these tables. The service role key bypasses RLS, so no policies are needed.

```sql
create table public.alfie_interactions (
  id uuid primary key,
  at timestamptz not null default now(),
  session_id text not null,
  action text not null,
  topic text not null,
  page text not null,
  question text
);
create table public.alfie_leads (
  id uuid primary key,
  at timestamptz not null default now(),
  name text not null default '',
  email text not null,
  project_idea text not null,
  page text not null,
  session_id text not null
);
create index on public.alfie_interactions (at desc);
create index on public.alfie_leads (at desc);
alter table public.alfie_interactions enable row level security;
alter table public.alfie_leads enable row level security;
revoke all on public.alfie_interactions, public.alfie_leads from anon, authenticated;
grant select, insert on public.alfie_interactions, public.alfie_leads to service_role;
```

## Reading leads

`GET /api/alfie/leads?limit=100` needs a signed-in `/studio` session, or `Authorization: Bearer $ALFIE_ADMIN_TOKEN` (16+ characters). Everyone else gets a 401.

## Limits

Rate limits are per server instance and in memory, like the contact form. They slow casual abuse; they are not a wall. If a model key is set, also set a spend limit with the provider.
