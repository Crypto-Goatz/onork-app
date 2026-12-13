-- Applied to pwujhhmlrtxjmjzyttwn on 2026-12-13 00:09 UTC (version 20261213000957).
--
-- CRM webhooks (app/api/webhooks/crm):
-- 1. Record WHICH published signing key verified each event, so the retiring
--    key (rotation 2026-12-21 07:30 UTC) is removed on evidence, not a date.
--    Proof query: see lib/crm/webhook-signature.ts.
-- 2. A second delivery of the same event (CRM retry, or a captured body
--    replayed later) fails the insert with 23505 and the receiver runs nothing.
--    Keyed on (appId, webhookId): both are inside the signed body. Safe to
--    create on 2026-12-12: all 174 crm rows carrying a webhookId were distinct.
alter table public.webhook_events_queue
  add column if not exists signature_key_id text;

comment on column public.webhook_events_queue.signature_key_id is
  'Id of the CRM webhook signing key that verified this event (lib/crm/webhook-signature.ts). NULL = recorded before 2026-12-12 or not a CRM event.';

create unique index if not exists webhook_events_queue_crm_app_webhook_id
  on public.webhook_events_queue ((payload->>'appId'), (payload->>'webhookId'))
  where source = 'crm' and payload ? 'webhookId';

notify pgrst, 'reload schema';
