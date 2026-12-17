-- Storage buckets and their access rules.
-- Every file lives under a folder named after the uploader's user id:
--   avatars/{user_id}/...            cook-photos/{cook_id}/...
--   dish-photos/{cook_id}/{dish_id}/...   review-photos/{user_id}/{review_id}/...
--   cook-documents/{cook_id}/...   (private)
-- Public buckets are readable by URL; only the owner can write their folder.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars',        'avatars',        true,  5242880,  array['image/jpeg', 'image/png', 'image/webp']),
  ('cook-photos',    'cook-photos',    true,  5242880,  array['image/jpeg', 'image/png', 'image/webp']),
  ('dish-photos',    'dish-photos',    true,  5242880,  array['image/jpeg', 'image/png', 'image/webp']),
  ('review-photos',  'review-photos',  true,  5242880,  array['image/jpeg', 'image/png', 'image/webp']),
  ('cook-documents', 'cook-documents', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Public buckets: owner manages files in their own folder.
create policy "public buckets: owner reads own folder" on storage.objects
  for select to authenticated
  using (bucket_id in ('avatars', 'cook-photos', 'dish-photos', 'review-photos')
         and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "public buckets: owner uploads to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('avatars', 'cook-photos', 'dish-photos', 'review-photos')
              and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "public buckets: owner replaces own files" on storage.objects
  for update to authenticated
  using (bucket_id in ('avatars', 'cook-photos', 'dish-photos', 'review-photos')
         and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('avatars', 'cook-photos', 'dish-photos', 'review-photos')
              and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "public buckets: owner deletes own files" on storage.objects
  for delete to authenticated
  using (bucket_id in ('avatars', 'cook-photos', 'dish-photos', 'review-photos')
         and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ID documents: the cook uploads, the cook and admins read. No overwrite, no delete
-- from the app (so a document can't be swapped after an admin approved it).
create policy "cook-documents: owner uploads" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'cook-documents'
              and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "cook-documents: owner or admin reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'cook-documents'
         and ((storage.foldername(name))[1] = (select auth.uid())::text
              or (select private.is_admin())));
