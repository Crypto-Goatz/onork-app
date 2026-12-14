-- One sign_up conversion per account (2026-12-12).
--
-- lib/analytics/sign-up-conversion.ts claims the conversion by inserting an
-- onboarding_events row with step 'sign_up_conversion' BEFORE it sends
-- anything to cro9.com or GA4. This index is what makes that claim atomic: a
-- second insert for the same user (a second confirmation link, a callback
-- re-run, two lambdas racing) fails with 23505 and nothing is sent twice.
--
-- Partial, so it constrains only that one step and none of the onboarding
-- funnel rows (welcome, profile, tools, ...) that legitimately repeat.
create unique index if not exists onboarding_events_sign_up_once
  on public.onboarding_events (user_id)
  where step = 'sign_up_conversion';
