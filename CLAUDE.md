# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` — Start dev server (http://localhost:3000)
- `npm run build` — Production build
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npm run check:sitemap` — Assert the sitemap covers every indexable route

## Sitemap

`src/app/sitemap.ts` is generated from `src/lib/blog.ts`, `src/lib/locations.ts`
and the product table, so content enrols itself. Run `npm run check:sitemap`
after adding, renaming or removing any public page — it fails if an indexable
route is missing from the sitemap or a sitemap URL has no route. A page that
should stay out declares `index: false` in its static `export const metadata`.

## Order follow-ups

`/admin/follow-ups` drafts one message per stalled order and sends nothing
until an operator presses send. There is no scheduler, by design.

The message is chosen by **track**, not by "they haven't paid" — most stalled
orders here are waiting on *us*, and only `PAYMENT_DUE` chases money. The
rules live in `src/lib/order-follow-up.ts`; the client-safe labels and
thresholds in `src/lib/follow-up-constants.ts`.

- `npm run preview:follow-ups` prints the drafts against real orders,
  read-only. Run it after editing any of the copy — these go to customers.
- Follow-ups are transactional, so they omit `List-Unsubscribe`. Everything
  else through `campaign-mailer.ts` must keep passing `unsubscribeUrl`.
- No payment details ever go in the email, only a one-click sign-in link to
  the order. Same rule as `paymentDetailsEmail.ts`.

## OpenAI features

Two admin buttons call OpenAI (`src/lib/openai.ts`, plain fetch to the
Responses API, key in `OPENAI_API_KEY`, model `gpt-5.5` unless
`OPENAI_MODEL` says otherwise). Neither runs on a schedule — each call costs
money, so only a button press starts one.

- **Generate campaign** (`/admin/campaigns`, `src/lib/campaign-ai.ts`) saves an
  ordinary draft; nothing is sent. The *code* picks the bottles — most-ordered
  over the first of 30/90/365 days/all time with enough orders to rank four,
  skipping bottles from the last 3 campaigns that had any (drafts included).
  The model only writes copy from a per-bottle fact sheet. A note stored in
  `Setting` under `campaign-ai:<id>` shows the operator why those bottles.
  Read the output against the product data after editing the prompt — these
  go to customers.
- **Trending bottles** (`/admin/trending`, `src/lib/market-research.ts`) runs a
  web search for bottles in demand now that the catalogue lacks. A source link
  is shown only if the search really opened that page; a suggestion matching a
  catalogue name is dropped and listed as dropped. History lives in `Setting`
  under `market-research.history`.
- Never put customer data (emails, addresses, order contacts) in a prompt.

## Analytics traffic filter

`/admin/analytics` has a **Real users / Bots / All traffic** filter that
rescopes every visitor-derived query, not just the table. Real users is the
default. Rules live in `src/lib/visitor-traffic.ts`.

- `isLikelyBot()` in `visitor.ts` runs at write time and catches whatever
  names itself. Against real data that is **1 visitor in 2994** — do not
  rebuild this filter on it. What gets through sends a genuine Chrome user
  agent, so the rules read the *shape* of the traffic: agents that are not
  browsers, visitors that never requested a page, and clusters of 8+ cookies
  sharing one byte-identical agent with no engagement anywhere in the group.
- **An email address or any measured dwell time outranks every other rule.**
  Counting a bot overstates a number; dropping a customer deletes a real
  person from the numbers. Two live visitors send a user agent of `"pc"` and
  `"android"` and then stayed ~10s — the not-a-browser rule had them as
  robots until engagement was made to override it. Keep that precedence.
- Orders, revenue and subscriber sources are never filtered: they come from
  checkout and signup forms, not from tracking.
- Anything merely unproven stays counted as human and is disclosed in the
  "How a bot is spotted" panel rather than quietly folded in.

## Blocking visitors

The operator can block someone from the whole storefront: **Block** in a
storefront chat thread or on a subscriber row, undone there or at
`/admin/blocked`. A `Block` row records the person's emails, device cookies
(`bol_vid`) and last IPs (`Visitor.lastIp`). MAC addresses are not
available to a website.

- `src/proxy.ts` (was `middleware.ts`, now on Node so it can read the DB)
  checks every non-admin request through `src/lib/block-gate.ts`. The list is
  cached for 15s and the gate **fails open**: a DB error must never take the
  store down.
- Admin paths, `/unsubscribe` and any browser with the admin cookie are never
  blocked.
- Every form that takes an email calls `refuseIfBlocked()` from
  `src/lib/blocking.ts`: sign-in, the sign-in link, checkout, chat and the
  newsletter. Add it to any new one. Campaigns skip blocked emails.

## Architecture

- **Framework**: Next.js 16 with App Router, React 19, TypeScript
- **Styling**: Tailwind CSS v4 (via PostCSS plugin)
- **Path alias**: `@/*` maps to `./src/*`
- **Source structure**: All app code lives under `src/`
  - `src/app/` — App Router routes (layouts, pages, API routes)
