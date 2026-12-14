-- Blog banner (Mike's look, 2026-12-13): the words drawn over the photo, and a flag
-- for a picture that already carries its words. Applied to pwujhhmlrtxjmjzyttwn 2026-12-13.
alter table public.blog_posts
  add column if not exists banner_headline text,
  add column if not exists banner_has_text boolean not null default false;
comment on column public.blog_posts.banner_headline is 'Banner words, one line per |; last line drawn green (2026-12-13)';
comment on column public.blog_posts.banner_has_text is 'image is a finished banner with its words baked in; served as is';
