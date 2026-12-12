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

Everything together: $119/mo.

## How a pick becomes billing and access

1. **Stripe (0nCore's account).** One subscription per CRM account, one line per module, metadata
   `app=0ncore_modules`, `location_id`, `company_id`. Prices are found by lookup key `0ncore_module_<key>_v<cents>` and
   created on first sale; a price change makes a new key, so existing subscribers keep their price. First purchase goes
   through Checkout (opened in a new tab, since Checkout cannot run inside the CRM's frame). Later changes edit the
   subscription's lines in place, prorated.
2. **CRM.** After Stripe accepts the change, `PUT /locations/{id}/permissions` with the agency token replaces the
   account's product list with exactly the picked products, then reads it back and reports anything the CRM refused.
3. **Record.** `location_modules` keeps the pick, the subscription and its status.
4. **Webhook.** `/api/crm/modules/webhook` follows renewals, failed payments and cancellations: a cancelled
   subscription drops the account to Core.

AI tools (Voice AI, Conversation AI, Agent Studio, Content AI) are plan features, not products, and the CRM has no
per-account switch for them. They are enforced by moving the account between two SaaS plans (with and without AI),
which today is done in the SaaS Configurator.

## Safety switch

`CRM_MODULES_LIVE=1` turns on charging and CRM writes. Without it every apply is a dry run that returns the Stripe
lines and product changes it would make. Only an account admin (or agency user) can apply a change.

## To go live

1. Move `supabase/pending/20261212150000_location_modules.sql` into `supabase/migrations/` (the next deploy applies it).
2. Create the Stripe webhook to `/api/crm/modules/webhook` and set `STRIPE_CRM_MODULES_WEBHOOK_SECRET`.
3. Set `CRM_MODULES_LIVE=1` in production.
4. Make a ceiling SaaS plan (every product on, AI off) and one with AI on; put module customers on it.
5. Add the Custom Menu Link "CRM modules" → `https://app.0ncore.com/crm/modules` (iframe) for the accounts that sell it.
