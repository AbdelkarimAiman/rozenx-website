-- sections_visibility: replace the USING (true) read rule
DROP POLICY IF EXISTS "Anyone reads section visibility" ON public.sections_visibility;

CREATE POLICY "Public reads visible sections"
ON public.sections_visibility FOR SELECT TO anon
USING (is_visible = true);

CREATE POLICY "Staff read section visibility"
ON public.sections_visibility FOR SELECT TO authenticated
USING (
  is_visible = true
  OR (select public.has_any_role(array['super_admin','content_editor']::public.role[]))
);

-- storage: media and avatars are no longer listable/readable by everyone
DROP POLICY IF EXISTS "media: anyone reads" ON storage.objects;
DROP POLICY IF EXISTS "avatars: anyone reads" ON storage.objects;

CREATE POLICY "media: staff read"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'media'
  AND (select public.has_any_role(array['super_admin','content_editor','lead_manager','viewer']::public.role[]))
);

CREATE POLICY "avatars: staff read"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'avatars'
  AND (
    (storage.foldername(name))[1] = ((select auth.uid()))::text
    OR (select public.has_any_role(array['super_admin','content_editor','lead_manager','viewer']::public.role[]))
  )
);