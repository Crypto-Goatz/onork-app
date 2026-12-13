-- One blog post per cron topic (2026-12-12).
--
-- The blog cron (app/api/cron/blog/route.ts) decided a topic was unused by
-- comparing a slug made from the TOPIC with stored slugs made from generated
-- TITLES. They never matched, so the first five topics were rewritten 39 times.
-- The cron now stores blogTopicKey(topic) (lib/blog-dedupe.ts) in topic_key and
-- skips any topic whose key is already present. The partial unique index makes
-- a second post on the same topic impossible even if two runs overlap.
--
-- Backfill stamps the key on the rows that already answer a cron topic: the
-- keeper of each duplicate group in lib/blog-dedupe.json, plus three
-- hand-written posts that cover a cron topic. Duplicates stay NULL (they 308 to
-- their keeper). Nothing else on any row changes; blog_posts has no
-- updated_at trigger, so sitemap dates are untouched.

alter table public.blog_posts add column if not exists topic_key text;

comment on column public.blog_posts.topic_key is
  'Normalised cron topic (lib/blog-dedupe.ts blogTopicKey). Unique when set: one post per topic.';

create unique index if not exists blog_posts_topic_key_key
  on public.blog_posts (topic_key)
  where topic_key is not null;

update public.blog_posts as b
set topic_key = v.topic_key
from (values
  ('why-multi-model-ai-councils-outperform-single-llms-in-decision-making', 'how-multi-model-ai-councils-make-better-decisions-than-single-llms'),
  ('how-to-build-ai-agents-that-actually-execute-not-just-chat',           'building-ai-agents-that-actually-execute-not-just-chat'),
  ('master-the-k-layer-system-teach-ai-your-brand-voice-in-minutes',       'the-k-layer-system-teaching-ai-your-brand-voice'),
  ('why-groq-is-overtaking-openai-for-real-time-ai',                       'why-groq-is-replacing-openai-for-real-time-ai-applications'),
  ('boost-your-sales-with-pipeline-velocity-the-crm-metric-that-matters',  'pipeline-velocity-the-metric-your-crm-should-optimize-for'),
  ('what-is-mcp-model-context-protocol-explained',                         'what-is-mcp-and-why-every-ai-tool-will-support-it-by-2027'),
  ('on-file-format-portable-ai-workflows',                                 'the-0n-file-standard-portable-ai-workflow-configuration'),
  ('hipaa-2026-nprm-17-new-requirements-healthcare-websites',              'the-2026-hipaa-nprm-what-changes-and-when')
) as v(slug, topic_key)
where b.slug = v.slug
  and b.topic_key is null;
