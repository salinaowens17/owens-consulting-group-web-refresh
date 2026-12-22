drop policy "Visitors can read registration forms" on public.registration_forms;
drop policy "Signed-in users can read registration forms" on public.registration_forms;
revoke select on public.registration_forms from anon;
create policy "Admins can read registration forms" on public.registration_forms
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

drop policy "Visitors can read registration form files" on storage.objects;
drop policy "Signed-in users can read registration form files" on storage.objects;
create policy "Admins can read registration form files" on storage.objects
  for select to authenticated
  using (bucket_id = 'registration-forms' and (select public.has_role((select auth.uid()), 'admin')));