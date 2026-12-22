create type public.app_role as enum ('admin');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users can read their own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  )
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.grant_owner_admin_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if lower(new.email) = 'owenscgtx@gmail.com' then
    insert into public.user_roles (user_id, role)
    values (new.id, 'admin')
    on conflict (user_id, role) do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.grant_owner_admin_role() from public, anon, authenticated;

create trigger on_auth_user_created_grant_owner_admin
  after insert on auth.users
  for each row execute function public.grant_owner_admin_role();

create table public.registration_forms (
  kind text primary key check (kind in ('online', 'in_person')),
  file_path text not null,
  file_name text not null,
  updated_at timestamptz not null default now()
);
grant select on public.registration_forms to anon;
grant select, insert, update, delete on public.registration_forms to authenticated;
grant all on public.registration_forms to service_role;
alter table public.registration_forms enable row level security;

create policy "Visitors can read registration forms" on public.registration_forms
  for select to anon using (true);
create policy "Signed-in users can read registration forms" on public.registration_forms
  for select to authenticated using (true);
create policy "Admins can add registration forms" on public.registration_forms
  for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can update registration forms" on public.registration_forms
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can remove registration forms" on public.registration_forms
  for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Visitors can read registration form files" on storage.objects
  for select to anon using (bucket_id = 'registration-forms');
create policy "Signed-in users can read registration form files" on storage.objects
  for select to authenticated using (bucket_id = 'registration-forms');
create policy "Admins can upload registration form files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'registration-forms' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can replace registration form files" on storage.objects
  for update to authenticated
  using (bucket_id = 'registration-forms' and (select public.has_role((select auth.uid()), 'admin')))
  with check (bucket_id = 'registration-forms' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can delete registration form files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'registration-forms' and (select public.has_role((select auth.uid()), 'admin')));

insert into public.registration_forms (kind, file_path, file_name) values
  ('online', 'online/1-27_Registration_Form.pdf', '1-27_Registration_Form.pdf'),
  ('in_person', 'in_person/2027_In-person_registration_form.pdf', '2027_In-person_registration_form.pdf');