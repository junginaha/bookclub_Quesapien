alter table public.archive_reviews
  add column if not exists external_url text,
  add column if not exists attachment_url text;

update storage.buckets
set allowed_mime_types = array_append(allowed_mime_types, 'application/pdf')
where id = 'reviews'
  and not ('application/pdf' = any(allowed_mime_types));
