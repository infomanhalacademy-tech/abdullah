-- Manhal Academy portal security and content schema
-- Install through Supabase SQL editor or CLI. Never put a service-role key in the browser.

create table if not exists public.student_registrations (
    id uuid primary key default gen_random_uuid(),
    fullname text not null,
    phone text not null,
    email text,
    gender text check (gender in ('Lab', 'Dhedig')),
    country text,
    city text,
    department text not null check (department in ('Qur''aan', 'Shareeco')),
    education_level text check (education_level in ('Bilow', 'Dhexe', 'Sare')),
    status text not null default 'Cusub',
    created_at timestamptz not null default now()
);

alter table public.student_registrations enable row level security;
alter table public.student_registrations add column if not exists status text not null default 'Cusub';
alter table public.student_registrations add column if not exists reference text;
alter table public.student_registrations add column if not exists rules_accepted boolean not null default false;
alter table public.student_registrations add column if not exists honeypot text not null default '';
alter table public.student_registrations drop constraint if exists student_registrations_honeypot_check;
alter table public.student_registrations add constraint student_registrations_honeypot_check check (honeypot = '');
alter table public.student_registrations add column if not exists auth_user_id uuid references auth.users(id) on delete set null;

update public.student_registrations
set reference = 'MA-' || upper(replace(id::text, '-', ''))
where reference is null;
alter table public.student_registrations alter column reference set not null;
create unique index if not exists student_registrations_reference_key on public.student_registrations(reference);
create index if not exists student_registrations_created_at_idx on public.student_registrations(created_at desc);
create index if not exists student_registrations_auth_user_id_idx on public.student_registrations(auth_user_id);

alter table public.student_registrations drop constraint if exists student_registrations_status_check;
alter table public.student_registrations add constraint student_registrations_status_check
    check (status in ('Cusub', 'Dib loo eegayo', 'La aqbalay', 'La diiday'));
alter table public.student_registrations drop constraint if exists student_registrations_reference_format_check;
alter table public.student_registrations add constraint student_registrations_reference_format_check
    check (reference ~ '^MA-[A-F0-9-]{20,}$');

create table if not exists public.academy_audit_events (
    id uuid primary key default gen_random_uuid(),
    actor_id uuid references auth.users(id) on delete set null,
    action text not null,
    target_id uuid,
    reason text,
    details jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);
alter table public.academy_audit_events enable row level security;
create index if not exists academy_audit_events_created_at_idx on public.academy_audit_events(created_at desc);

create table if not exists public.academy_groups (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    department text not null check (department in ('Qur''aan', 'Shareeco')),
    teacher_user_id uuid references auth.users(id) on delete set null,
    created_at timestamptz not null default now()
);
alter table public.academy_groups enable row level security;

create table if not exists public.academy_group_members (
    id uuid primary key default gen_random_uuid(),
    group_id uuid not null references public.academy_groups(id) on delete cascade,
    registration_id uuid not null references public.student_registrations(id) on delete cascade,
    created_at timestamptz not null default now(),
    unique(group_id, registration_id)
);
alter table public.academy_group_members enable row level security;
create index if not exists academy_group_members_registration_idx on public.academy_group_members(registration_id);

create table if not exists public.academy_learning_materials (
    id uuid primary key default gen_random_uuid(),
    group_id uuid not null references public.academy_groups(id) on delete cascade,
    title text not null check (char_length(title) between 3 and 160),
    description text not null default '' check (char_length(description) <= 4000),
    resource_url text not null check (resource_url ~ '^https?://'),
    status text not null default 'draft' check (status in ('draft', 'pending', 'published', 'archived')),
    created_by uuid not null references auth.users(id) on delete restrict,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
alter table public.academy_learning_materials enable row level security;
create index if not exists academy_learning_materials_group_idx on public.academy_learning_materials(group_id, status);

grant usage on schema public to anon, authenticated;

-- Public visitors may submit a new application only. They cannot read, change status, link users, or delete rows.
revoke all on table public.student_registrations from public, anon, authenticated;
grant insert (fullname, phone, email, gender, country, city, department, education_level, reference, rules_accepted, honeypot)
    on public.student_registrations to anon, authenticated;
grant select (id, fullname, phone, department, status, created_at, reference) on public.student_registrations to authenticated;
drop policy if exists "Allow public registration submissions" on public.student_registrations;
drop policy if exists "Admins can insert registrations" on public.student_registrations;
drop policy if exists "Admins can read registrations" on public.student_registrations;
drop policy if exists "Admins can update registrations" on public.student_registrations;
drop policy if exists "Admins can delete registrations" on public.student_registrations;
drop policy if exists "Public may submit new applications" on public.student_registrations;
drop policy if exists "Students and staff read authorized applications" on public.student_registrations;
create policy "Public may submit new applications" on public.student_registrations
    for insert to anon, authenticated
    with check (status = 'Cusub' and auth_user_id is null and rules_accepted is true
        and reference ~ '^MA-[A-F0-9-]{20,}$' and honeypot = '');
create policy "Students and staff read authorized applications" on public.student_registrations
    for select to authenticated
    using (
        auth_user_id = (select auth.uid())
        or coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'manager')
    );

-- Groups and class membership are assigned by managers or administrators.
revoke all on table public.academy_groups from public, anon, authenticated;
grant select, insert, update, delete on public.academy_groups to authenticated;
drop policy if exists "Authorized users read assigned groups" on public.academy_groups;
drop policy if exists "Managers manage groups" on public.academy_groups;
create policy "Authorized users read assigned groups" on public.academy_groups for select to authenticated
    using (
        coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'manager')
        or teacher_user_id = (select auth.uid())
        or exists (
            select 1 from public.academy_group_members gm
            join public.student_registrations sr on sr.id = gm.registration_id
            where gm.group_id = academy_groups.id and sr.auth_user_id = (select auth.uid())
        )
    );
create policy "Managers manage groups" on public.academy_groups for all to authenticated
    using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'manager'))
    with check (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'manager'));

revoke all on table public.academy_group_members from public, anon, authenticated;
grant select, insert, delete on public.academy_group_members to authenticated;
drop policy if exists "Read assigned group membership" on public.academy_group_members;
drop policy if exists "Managers assign group membership" on public.academy_group_members;
create policy "Read assigned group membership" on public.academy_group_members for select to authenticated
    using (
        coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'manager')
        or exists (select 1 from public.academy_groups g where g.id = group_id and g.teacher_user_id = (select auth.uid()))
        or exists (select 1 from public.student_registrations sr where sr.id = registration_id and sr.auth_user_id = (select auth.uid()))
    );
create policy "Managers assign group membership" on public.academy_group_members for all to authenticated
    using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'manager'))
    with check (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'manager'));

revoke all on table public.academy_learning_materials from public, anon, authenticated;
grant select, insert, update on public.academy_learning_materials to authenticated;
drop policy if exists "Read role-approved learning materials" on public.academy_learning_materials;
drop policy if exists "Teachers add material drafts" on public.academy_learning_materials;
drop policy if exists "Teachers maintain own drafts" on public.academy_learning_materials;
create policy "Read role-approved learning materials" on public.academy_learning_materials for select to authenticated
    using (
        coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'manager')
        or exists (select 1 from public.academy_groups g where g.id = group_id and g.teacher_user_id = (select auth.uid()))
        or (
            status = 'published'
            and exists (
                select 1 from public.academy_group_members gm
                join public.student_registrations sr on sr.id = gm.registration_id
                where gm.group_id = academy_learning_materials.group_id and sr.auth_user_id = (select auth.uid())
            )
        )
    );
create policy "Teachers add material drafts" on public.academy_learning_materials for insert to authenticated
    with check (
        created_by = (select auth.uid()) and status = 'draft'
        and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'teacher'
        and exists (select 1 from public.academy_groups g where g.id = group_id and g.teacher_user_id = (select auth.uid()))
    );
create policy "Teachers maintain own drafts" on public.academy_learning_materials for update to authenticated
    using (
        created_by = (select auth.uid()) and status in ('draft', 'pending')
        and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'teacher'
        and exists (select 1 from public.academy_groups g where g.id = group_id and g.teacher_user_id = (select auth.uid()))
    )
    with check (
        created_by = (select auth.uid()) and status in ('draft', 'pending')
        and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'teacher'
        and exists (select 1 from public.academy_groups g where g.id = group_id and g.teacher_user_id = (select auth.uid()))
    );

revoke all on table public.academy_audit_events from public, anon, authenticated;
grant select on public.academy_audit_events to authenticated;
drop policy if exists "Staff read relevant audit history" on public.academy_audit_events;
create policy "Staff read relevant audit history" on public.academy_audit_events for select to authenticated
    using (
        coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
        or (actor_id = (select auth.uid()) and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'manager')
    );

create or replace function public.review_student_registration(p_registration_id uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
    v_old_status text;
    v_role text := coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '');
begin
    if v_role not in ('admin', 'manager') then raise exception 'Not authorized'; end if;
    if p_status not in ('Cusub', 'Dib loo eegayo', 'La aqbalay', 'La diiday') then raise exception 'Invalid status'; end if;
    if p_reason is null or char_length(trim(p_reason)) < 5 or char_length(trim(p_reason)) > 500 then raise exception 'A review reason of 5 to 500 characters is required'; end if;
    update public.student_registrations set status = p_status where id = p_registration_id returning status into v_old_status;
    if not found then raise exception 'Registration not found'; end if;
    insert into public.academy_audit_events(actor_id, action, target_id, reason, details)
    values (auth.uid(), 'registration_status_changed', p_registration_id, trim(p_reason), jsonb_build_object('new_status', p_status));
end;
$$;

create or replace function public.delete_student_registration(p_registration_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
    v_status text;
begin
    if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then raise exception 'Not authorized'; end if;
    if p_reason is null or char_length(trim(p_reason)) < 5 or char_length(trim(p_reason)) > 500 then raise exception 'A deletion reason of 5 to 500 characters is required'; end if;
    select status into v_status from public.student_registrations where id = p_registration_id;
    if not found then raise exception 'Registration not found'; end if;
    delete from public.student_registrations where id = p_registration_id;
    insert into public.academy_audit_events(actor_id, action, target_id, reason, details)
    values (auth.uid(), 'registration_deleted', p_registration_id, trim(p_reason), jsonb_build_object('previous_status', v_status));
end;
$$;

create or replace function public.assign_student_registration(p_registration_id uuid, p_student_user_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
    v_role text;
begin
    if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'admin' then raise exception 'Not authorized'; end if;
    if p_reason is null or char_length(trim(p_reason)) < 5 or char_length(trim(p_reason)) > 500 then raise exception 'A linking reason of 5 to 500 characters is required'; end if;
    select coalesce(raw_app_meta_data ->> 'role', '') into v_role from auth.users where id = p_student_user_id;
    if v_role <> 'student' then raise exception 'Target account must have the student role'; end if;
    update public.student_registrations set auth_user_id = p_student_user_id where id = p_registration_id;
    if not found then raise exception 'Registration not found'; end if;
    insert into public.academy_audit_events(actor_id, action, target_id, reason, details)
    values (auth.uid(), 'student_account_linked', p_registration_id, trim(p_reason), jsonb_build_object('student_user_id', p_student_user_id));
end;
$$;

create or replace function public.review_learning_material(p_material_id uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
    v_old_status text;
begin
    if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') not in ('admin', 'manager') then raise exception 'Not authorized'; end if;
    if p_status not in ('published', 'draft', 'archived') then raise exception 'Invalid material status'; end if;
    if p_reason is null or char_length(trim(p_reason)) < 5 or char_length(trim(p_reason)) > 500 then raise exception 'A review reason of 5 to 500 characters is required'; end if;
    update public.academy_learning_materials set status = p_status, updated_at = now() where id = p_material_id returning status into v_old_status;
    if not found then raise exception 'Material not found'; end if;
    insert into public.academy_audit_events(actor_id, action, target_id, reason, details)
    values (auth.uid(), 'learning_material_reviewed', p_material_id, trim(p_reason), jsonb_build_object('new_status', p_status));
end;
$$;

revoke all on function public.review_student_registration(uuid, text, text) from public;
revoke all on function public.delete_student_registration(uuid, text) from public;
revoke all on function public.assign_student_registration(uuid, uuid, text) from public;
revoke all on function public.review_learning_material(uuid, text, text) from public;
grant execute on function public.review_student_registration(uuid, text, text) to authenticated;
grant execute on function public.delete_student_registration(uuid, text) to authenticated;
grant execute on function public.assign_student_registration(uuid, uuid, text) to authenticated;
grant execute on function public.review_learning_material(uuid, text, text) to authenticated;
-- Ensure the status/activity audit records both sides of each reviewed change.
create or replace function public.review_student_registration(p_registration_id uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
    v_old_status text;
    v_role text := coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '');
begin
    if v_role not in ('admin', 'manager') then raise exception 'Not authorized'; end if;
    if p_status not in ('Cusub', 'Dib loo eegayo', 'La aqbalay', 'La diiday') then raise exception 'Invalid status'; end if;
    if p_reason is null or char_length(trim(p_reason)) < 5 or char_length(trim(p_reason)) > 500 then raise exception 'A review reason of 5 to 500 characters is required'; end if;
    select status into v_old_status from public.student_registrations where id = p_registration_id;
    if not found then raise exception 'Registration not found'; end if;
    update public.student_registrations set status = p_status where id = p_registration_id;
    insert into public.academy_audit_events(actor_id, action, target_id, reason, details)
    values (auth.uid(), 'registration_status_changed', p_registration_id, trim(p_reason), jsonb_build_object('old_status', v_old_status, 'new_status', p_status));
end;
$$;

create or replace function public.review_learning_material(p_material_id uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
    v_old_status text;
begin
    if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') not in ('admin', 'manager') then raise exception 'Not authorized'; end if;
    if p_status not in ('published', 'draft', 'archived') then raise exception 'Invalid material status'; end if;
    if p_reason is null or char_length(trim(p_reason)) < 5 or char_length(trim(p_reason)) > 500 then raise exception 'A review reason of 5 to 500 characters is required'; end if;
    select status into v_old_status from public.academy_learning_materials where id = p_material_id;
    if not found then raise exception 'Material not found'; end if;
    update public.academy_learning_materials set status = p_status, updated_at = now() where id = p_material_id;
    insert into public.academy_audit_events(actor_id, action, target_id, reason, details)
    values (auth.uid(), 'learning_material_reviewed', p_material_id, trim(p_reason), jsonb_build_object('old_status', v_old_status, 'new_status', p_status));
end;
$$;
-- Role-safe class policies use narrow security-definer predicates to avoid recursive RLS joins.
create or replace function public.current_student_registration_id()
returns uuid language sql stable security definer set search_path = ''
as $$
    select id from public.student_registrations where auth_user_id = auth.uid() limit 1
$$;
create or replace function public.is_teacher_for_group(p_group_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
    select exists(select 1 from public.academy_groups where id = p_group_id and teacher_user_id = auth.uid())
$$;
create or replace function public.is_student_in_group(p_group_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
    select exists(
        select 1 from public.academy_group_members gm
        join public.student_registrations sr on sr.id = gm.registration_id
        where gm.group_id = p_group_id and sr.auth_user_id = auth.uid()
    )
$$;
revoke all on function public.current_student_registration_id() from public;
revoke all on function public.is_teacher_for_group(uuid) from public;
revoke all on function public.is_student_in_group(uuid) from public;
grant execute on function public.current_student_registration_id() to authenticated;
grant execute on function public.is_teacher_for_group(uuid) to authenticated;
grant execute on function public.is_student_in_group(uuid) to authenticated;

drop policy if exists "Authorized users read assigned groups" on public.academy_groups;
create policy "Authorized users read assigned groups" on public.academy_groups for select to authenticated
    using (
        coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'manager')
        or public.is_teacher_for_group(id)
        or public.is_student_in_group(id)
    );
drop policy if exists "Read assigned group membership" on public.academy_group_members;
create policy "Read assigned group membership" on public.academy_group_members for select to authenticated
    using (
        coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'manager')
        or public.is_teacher_for_group(group_id)
        or registration_id = public.current_student_registration_id()
    );
drop policy if exists "Read role-approved learning materials" on public.academy_learning_materials;
create policy "Read role-approved learning materials" on public.academy_learning_materials for select to authenticated
    using (
        coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('admin', 'manager')
        or public.is_teacher_for_group(group_id)
        or (status = 'published' and public.is_student_in_group(group_id))
    );

-- Managers get only fields needed for review and contact.
revoke select (email, gender, country, city, education_level, rules_accepted)
    on public.student_registrations from authenticated;
grant select (id, fullname, phone, department, status, created_at, reference, auth_user_id)
    on public.student_registrations to authenticated;

-- The admin-only RPC supplies extra applicant fields without granting them to manager or student sessions.
create or replace function public.get_admin_registrations()
returns table (
    id uuid, fullname text, phone text, email text, gender text, country text, city text,
    department text, education_level text, status text, created_at timestamptz, reference text
)
language sql stable security definer set search_path = ''
as $$
    select sr.id, sr.fullname, sr.phone, sr.email, sr.gender, sr.country, sr.city,
        sr.department, sr.education_level, sr.status, sr.created_at, sr.reference
    from public.student_registrations sr
    where coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
    order by sr.created_at desc
$$;
revoke all on function public.get_admin_registrations() from public;
grant execute on function public.get_admin_registrations() to authenticated;

-- Return the current student's own record and allow only limited contact-field changes.
create or replace function public.get_my_registration()
returns table (
    id uuid, reference text, fullname text, phone text, email text, country text, city text,
    department text, status text, created_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
    select sr.id, sr.reference, sr.fullname, sr.phone, sr.email, sr.country, sr.city,
        sr.department, sr.status, sr.created_at
    from public.student_registrations sr
    where sr.auth_user_id = auth.uid()
      and coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'student'
    limit 1
$$;
create or replace function public.update_my_student_contact(p_phone text, p_email text, p_country text, p_city text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
    v_registration_id uuid;
begin
    if coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') <> 'student' then raise exception 'Not authorized'; end if;
    if p_phone is null or p_phone !~ '^\+[1-9][0-9]{6,14}$' then raise exception 'Invalid phone number'; end if;
    if p_email is not null and p_email !~* '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then raise exception 'Invalid email'; end if;
    if char_length(coalesce(p_country, '')) > 100 or char_length(coalesce(p_city, '')) > 100 then raise exception 'Location is too long'; end if;
    update public.student_registrations
       set phone = p_phone, email = nullif(trim(p_email), ''),
           country = nullif(trim(p_country), ''), city = nullif(trim(p_city), '')
     where auth_user_id = auth.uid()
     returning id into v_registration_id;
    if not found then raise exception 'No linked registration'; end if;
    insert into public.academy_audit_events(actor_id, action, target_id, reason)
    values (auth.uid(), 'student_contact_updated', v_registration_id, 'Ardaygu wuxuu cusboonaysiiyey xogtiisa xiriirka');
end;
$$;

create or replace function public.get_teacher_group_students(p_group_id uuid)
returns table (registration_id uuid, fullname text, department text, status text)
language plpgsql stable security definer set search_path = ''
as $$
declare
    v_role text := coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '');
begin
    if v_role = 'teacher' and not public.is_teacher_for_group(p_group_id) then raise exception 'Not authorized'; end if;
    if v_role not in ('teacher', 'manager', 'admin') then raise exception 'Not authorized'; end if;
    return query
    select sr.id, sr.fullname, sr.department, sr.status
    from public.academy_group_members gm
    join public.student_registrations sr on sr.id = gm.registration_id
    where gm.group_id = p_group_id
    order by sr.fullname;
end;
$$;

revoke all on function public.get_my_registration() from public;
revoke all on function public.update_my_student_contact(text, text, text, text) from public;
revoke all on function public.get_teacher_group_students(uuid) from public;
grant execute on function public.get_my_registration() to authenticated;
grant execute on function public.update_my_student_contact(text, text, text, text) to authenticated;
grant execute on function public.get_teacher_group_students(uuid) to authenticated;

revoke select (auth_user_id, email, gender, country, city, education_level, rules_accepted)
    on public.student_registrations from authenticated;
revoke select on public.student_registrations from authenticated;
grant select (id, fullname, phone, department, status, created_at, reference)
    on public.student_registrations to authenticated;


