-- Signed upload URLs are issued by the authenticated review attachment endpoint.
-- Keep the bucket's existing Storage policies and expose only supported media.
UPDATE storage.buckets
SET file_size_limit = 52428800,
    allowed_mime_types = ARRAY[
      'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif',
      'video/mp4', 'video/webm', 'video/quicktime'
    ]
WHERE id = 'reviews';
