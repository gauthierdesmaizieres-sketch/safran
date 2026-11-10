# Product
<!-- impeccable:product-schema 1 -->

## Platform

web — an installable PWA, used day to day on an Android phone (390 px wide is the reference viewport).

## Users

- Today: one person, the owner, using the app in French.
- Later: a few close friends or family members may get it too. This is confirmed as non-commercial: no store listing, no pricing, no growth features.
- Each browser gets its own anonymous account. There is no email, and no sign-up.
- The UI is French-first. German and English exist through `t()`, but the nutrition sheets are written in French only.

## Product Purpose

Safran is a food diary with calorie and macro goals. The core loop is: "Je mange → je logue en < 10 s → je vois combien il me reste".

The owner confirmed four equal priorities:

1. **Logging in under 10 seconds.** Photo of the plate (Gemini), barcode (Open Food Facts) or search (Ciqual 2025), then the remaining budget for the day.
2. **Accurate numbers.** Ciqual reference data, editable grams, and cited sources rather than a fast guess.
3. **Understanding nutrition.** The nutrition sheets (`#/learn`) are linked from food tables. The app teaches, it does not just count.
4. **Cooking your own dishes.** Home-made recipes, recipe import from Instagram and YouTube, a shopping list, and cook mode.

## Positioning

A personal, clean-room alternative to the big calorie-tracking apps. It has their useful features but none of their code, assets, copy or names (see `replica/brand.json`). It stands apart from them by combining fast logging with sourced data and real explanations.

## Operating Context

- Used one-handed on a phone, often at the table or in the kitchen, in short sessions several times a day.
- Photo analysis is slow on the Gemini free tier (15 to 45 s) and sometimes overloaded, so waiting and retry states matter.
- Photo scan and recipe import are gated by the owner's access code.

## Capabilities and Constraints

- Backend is Supabase on the free plan: RLS, anonymous auth, a Storage bucket and Edge Functions. Custom auth emails are not possible.
- Clean-room rule: never copy code, assets or copy from the apps this one replicates, and avoid their names.
- Secrets never go in tracked files.
- Every screen is checked with axe in e2e tests.

## Brand Commitments

- Name: **Safran**.
- **Wisp is the mascot.** The character on the app icon is Safran's identity, and it carries an accessory specific to the app. This is confirmed by the owner.
- Seen in the codebase but not stated as a commitment:
  - copy uses informal *tu*, in short sentences;
  - `replica/ideas.md` asks for minimalism and for animations used sparingly (inline SVG, played once, honoring `prefers-reduced-motion`).

## Evidence on Hand

- `replica/recon.md`: screens S01 to S19 and the core flows.
- `replica/features.csv`: parity matrix.
- `replica/build-log.md`, `replica/bugs.md`.
- The e2e suite in `e2e/`.
- No user research beyond the owner's own use.

## Product Principles

1. Speed of the core loop comes first. Nothing may slow down logging a meal.
2. Numbers must be honest: show where they come from and let the user correct them.
3. Explain, don't just count. Nutrients link to sourced explanations.
4. Personal before scalable. Build for one real user, and keep it shareable with a few others.

## Accessibility & Inclusion

- WCAG checks run through axe in every e2e flow.
- Real tables for nutrition values.
- State is never shown by colour alone (for example, the calorie ring shows "+n" when the goal is exceeded).
- Native dialogs give focus handling.
- `prefers-reduced-motion` is honored.
- No horizontal overflow at 390 px.
