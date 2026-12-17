-- Run once if you set up Supabase before background songs existed:
-- Dashboard -> SQL Editor -> New query -> paste -> Run.
-- Lets the gift-photos bucket hold song files (up to 15 MB) as well as photos,
-- and adds the storage-space check used before every upload. Safe to run more than once.
update storage.buckets
set file_size_limit = 15728640,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','audio/x-m4a','audio/aac','audio/ogg','audio/webm']
where id = 'gift-photos';

-- Lets the server check how much storage is used before accepting an upload.
create or replace function public.gift_storage_used(p_bucket text default 'gift-photos')
returns bigint
language sql
security definer
set search_path = ''
as $$
  select coalesce(sum((metadata->>'size')::bigint), 0)::bigint
  from storage.objects
  where bucket_id = p_bucket;
$$;
revoke all on function public.gift_storage_used(text) from public, anon, authenticated;
grant execute on function public.gift_storage_used(text) to service_role;
