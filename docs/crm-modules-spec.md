# Pick-your-modules CRM plan

Mike, 2026-12-12: "a dynamic CRM plan SaaS … offered in 0ncore … match all of the settings … they will select them
individually with the service they need … very inexpensive per module … a dynamic upgrade downgrade package from
within 0ncore that opens as a custom page."

## What a customer sees

`/crm/modules` (also `/modules` on app.0ncore.com), opened from a Custom Menu Link inside the CRM with the existing
Custom Page SSO. It starts from what the account has now, prices every add and drop live, names any part of the CRM a
downgrade would hide, and asks for a tick before hiding it.

## Modules

All 35 CRM products the agency's SaaS plans switch are sold, each by exactly one module (`lib/saas/crm-modules.ts`;
`crm-modules.test.mjs` fails if one is missing, doubled or invented). Core CRM is always on. Default prices live in code
and are overridden per module by rows in `crm_module_prices`.

| Module | Default /mo | CRM products |
|---|---|---|
| Core CRM (always on) | $9 | crm, calendar, launchpad, all-reports |
| Two-way texting | $7 | 2-way-text-messaging, sms-email-templates |
| Missed-call text back (needs texting) | $3 | missed-call-text-back |
| Website chat | $3 | web-chat |
| Facebook and Instagram inbox | $3 | facebook-messenger |
| Google Business messages and calls | $4 | gmb-messaging, gmb-call-tracking |
| Email marketing | $7 | email-marketing, campaigns, sms-email-templates |
| Social planner | $5 | social-planner |
| Reviews and reputation | $5 | reputation-management |
| Trigger links and QR codes | $2 | trigger-links, qr-codes |
| Sales pipelines | $5 | opportunities |
| Forms, surveys and quizzes | $4 | form-builder, survey-builder, quizzes |
| Invoices, estimates and text-to-pay | $6 | invoice, proposals-estimates, text-to-pay |
| Websites and funnels | $9 | websites, funnels, html-builder |
| Blog (needs websites) | $3 | blogs |
| Workflows and automation | $9 | workflow, triggers |
| Courses and memberships | $7 | membership, certificates |
| Communities | $5 | communities |
| Affiliate manager | $5 | affiliate-manager |
| Influencer collaborations | $3 | gokollab |
| AI tools | $15 | none per account (see below) |

Everything together: $119/mo, which is past Pro ($97). See "Never a cheaper tier" below.

## How a pick becomes billing and access

1. **Stripe (0nCore's account).** One subscription per CRM account, one line per module, metadata
   `app=0ncore_modules`, `location_id`, `company_id`. Prices are found by lookup key `0ncore_module_<key>_v<cents>` and
   created on first sale; a price change makes a new key, so existing subscribers keep their price. First purchase goes
   through Checkout (opened in a new tab, since Checkout cannot run inside the CRM's frame). Later changes edit the
   subscription's lines in place, prorated.
2. **CRM.** After Stripe accepts the change, `PUT /locations/{id}/permissions` with the agency token replaces the
   account's product list with exactly the picked products, then reads it back and reports anything the CRM refused.
3. **Record.** `location_modules` keeps the pick, the subscription and its status.
4. **Webhook.** The existing 0nCore Stripe endpoint (`/api/webhooks/stripe`) hands any subscription with
   `metadata.app = 0ncore_modules` to `onSubscriptionEvent`: renewals, failed payments and cancellations follow the
   subscription's lines, and a cancelled subscription drops the account to Core.

AI tools (Voice AI, Conversation AI, Agent Studio, Content AI) are plan features, not products, and the CRM has no
per-account switch for them. They are enforced by moving the account between two SaaS plans (with and without AI),
which today is done in the SaaS Configurator.

## Safety switch

`CRM_MODULES_LIVE=1` turns on charging and CRM writes. Without it every apply is a dry run that returns the Stripe
lines and product changes it would make. Only an account admin (or agency user) can apply a change.

## To go live

1. Database: `supabase/migrations/20261214190000_location_modules.sql` (applied 2026-12-14).
2. Stripe webhook: none to create. Stripe already sends subscription events to `/api/webhooks/stripe`.
3. Set `CRM_MODULES_LIVE=1` in production.
4. Make a ceiling SaaS plan (every product on, AI off) and one with AI on; put module customers on it.
5. Add the Custom Menu Link "CRM modules" → `https://app.0ncore.com/crm/modules` (iframe) for the accounts that sell it.

## Never a cheaper tier (Mike, 2026-12-12)

In the CRM, Pro, Agency and Enterprise carry identical permissions (29 products, 66 features, unlimited users and
contacts), so a full module pick matched them on access. What makes a tier worth more is runs, sub-clients, AI and a few
plan features, so module plans are held below the tiers three ways:

1. **Runs.** A module plan includes 100 runs a month (`MODULE_RUNS_PER_MONTH`), the Free allowance. More runs means a
   tier. Module customers keep `profiles.plan = free`, which is what 0n3 meters runs against.
2. **Tier-only features.** Module accounts sit on a ceiling SaaS plan that leaves these out:
   client-portal, custom-objects, custom-reports, private-integrations, documents-contracts, webinars, stores, loyalty, meeting-room, video-testimonials, mobile-app. Sub-accounts (Agency's $7 sub-clients) are never sold as a module.
3. **Pro cap.** Once a pick costs as much as Pro (price from `lib/pricing.ts`), the page offers Pro instead and the
   server refuses to sell the pick as modules (409 with the Pro offer).

### Ceiling plans to create in the SaaS Configurator

Both have all 35 CRM products on (the module pick switches them per account) and no trial.

**0nCore Modules** (47 features): affiliate-manager, agent-report, analytics, appointment-report, attribution-report, audit-report, blogs, brand-boards, calendar, call-report, campaigns, certificates, communities, contacts-conversations, countdown-timers, courses, dashboard, domains, email-marketing, email-system, fb-ads-report, form-builder, funnels, gbp-optimization, gokollab, google-ads-report, invoice, launchpad, media-storage, opportunities, payment-links, payments-core, phone-core, qr-codes, quizzes, reputation-core, review-widgets, smartlists, snippets, social-planner, survey-builder, tags, trigger-links, triggers, web-chat, websites, workflows

**0nCore Modules + AI** (55 features): the list above plus ai-studio, agent-studio, voice-ai, conversation-ai, content-ai, funnels-ai, reviews-ai, ask-ai
