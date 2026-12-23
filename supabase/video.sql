-- Run once to let the gift-photos bucket hold videos for the opening glimpse.
-- Dashboard -> SQL Editor -> New query -> paste -> Run. Safe to run more than once.
-- Raises the per-file limit to 60 MB and allows MP4/WebM/MOV alongside photos and songs.
update storage.buckets
set file_size_limit = 62914560,
    allowed_mime_types = array[
      'image/jpeg','image/png','image/webp',
      'audio/mpeg','audio/mp4','audio/x-m4a','audio/aac','audio/ogg','audio/webm',
      'video/mp4','video/webm','video/quicktime'
    ]
where id = 'gift-photos';
