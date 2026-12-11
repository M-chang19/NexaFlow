create table if not exists public.nexaflow_workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb,
  revision bigint not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now(),
  normalized_at timestamptz
);

alter table public.nexaflow_workspaces alter column state drop not null;
alter table public.nexaflow_workspaces
  add column if not exists normalized_at timestamptz;

create table if not exists public.nexaflow_projects (
  user_id uuid not null references public.nexaflow_workspaces (user_id) on delete cascade,
  id text not null,
  position integer not null,
  name text,
  folder text,
  data jsonb not null,
  primary key (user_id, id)
);

create table if not exists public.nexaflow_tasks (
  user_id uuid not null references public.nexaflow_workspaces (user_id) on delete cascade,
  id text not null,
  position integer not null,
  project_id text,
  title text,
  status text,
  due_date text,
  priority text,
  data jsonb not null,
  primary key (user_id, id)
);

create table if not exists public.nexaflow_notes (
  user_id uuid not null references public.nexaflow_workspaces (user_id) on delete cascade,
  id text not null,
  position integer not null,
  project_id text,
  title text,
  data jsonb not null,
  primary key (user_id, id)
);

create table if not exists public.nexaflow_messages (
  user_id uuid not null references public.nexaflow_workspaces (user_id) on delete cascade,
  id text not null,
  position integer not null,
  role text,
  created_at text,
  data jsonb not null,
  primary key (user_id, id)
);

create table if not exists public.nexaflow_activity (
  user_id uuid not null references public.nexaflow_workspaces (user_id) on delete cascade,
  id text not null,
  position integer not null,
  project_id text,
  created_at text,
  data jsonb not null,
  primary key (user_id, id)
);

create table if not exists public.nexaflow_goals (
  user_id uuid not null references public.nexaflow_workspaces (user_id) on delete cascade,
  id text not null,
  position integer not null,
  project_id text,
  title text,
  data jsonb not null,
  primary key (user_id, id)
);

create table if not exists public.nexaflow_templates (
  user_id uuid not null references public.nexaflow_workspaces (user_id) on delete cascade,
  id text not null,
  position integer not null,
  name text,
  data jsonb not null,
  primary key (user_id, id)
);

create index if not exists nexaflow_tasks_due_date_idx
  on public.nexaflow_tasks (user_id, due_date);
create index if not exists nexaflow_tasks_project_status_idx
  on public.nexaflow_tasks (user_id, project_id, status);
create index if not exists nexaflow_projects_folder_idx
  on public.nexaflow_projects (user_id, folder);
create index if not exists nexaflow_notes_project_idx
  on public.nexaflow_notes (user_id, project_id);
create index if not exists nexaflow_activity_created_at_idx
  on public.nexaflow_activity (user_id, created_at);

alter table public.nexaflow_workspaces enable row level security;
revoke all on public.nexaflow_workspaces from anon;
grant select, insert, update, delete on public.nexaflow_workspaces to authenticated;

drop policy if exists "Users can read their own NexaFlow workspace" on public.nexaflow_workspaces;
drop policy if exists "Users can create their own NexaFlow workspace" on public.nexaflow_workspaces;
drop policy if exists "Users can update their own NexaFlow workspace" on public.nexaflow_workspaces;
drop policy if exists "Users can delete their own NexaFlow workspace" on public.nexaflow_workspaces;
create policy "Users can access their own NexaFlow workspace"
  on public.nexaflow_workspaces for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'nexaflow_projects',
    'nexaflow_tasks',
    'nexaflow_notes',
    'nexaflow_messages',
    'nexaflow_activity',
    'nexaflow_goals',
    'nexaflow_templates'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from anon', table_name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', table_name);
    execute format('drop policy if exists "Users can access their own NexaFlow records" on public.%I', table_name);
    execute format(
      'create policy "Users can access their own NexaFlow records" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      table_name
    );
  end loop;
end
$$;

do $$
declare
  workspace_row record;
  collection_name text;
  item jsonb;
begin
  for workspace_row in
    select user_id, state
    from public.nexaflow_workspaces
    where state is not null and normalized_at is null
  loop
    if jsonb_typeof(workspace_row.state) <> 'object' then
      raise exception 'Cannot migrate workspace for user %: workspace state must be an object.', workspace_row.user_id;
    end if;

    foreach collection_name in array array[
      'projects', 'tasks', 'notes', 'messages', 'activity', 'goals', 'templates'
    ] loop
      if collection_name in ('projects', 'tasks', 'notes', 'messages')
        and (not (workspace_row.state ? collection_name)
          or jsonb_typeof(workspace_row.state -> collection_name) <> 'array') then
        raise exception 'Cannot migrate workspace for user %: % must be an array.', workspace_row.user_id, collection_name;
      end if;
      if workspace_row.state ? collection_name
        and jsonb_typeof(workspace_row.state -> collection_name) <> 'array' then
        raise exception 'Cannot migrate workspace for user %: % must be an array.', workspace_row.user_id, collection_name;
      end if;
      for item in
        select value
        from jsonb_array_elements(coalesce(workspace_row.state -> collection_name, '[]'::jsonb))
      loop
        if jsonb_typeof(item) <> 'object' or nullif(item ->> 'id', '') is null then
          raise exception 'Cannot migrate workspace for user %: every % record must be an object with an id.', workspace_row.user_id, collection_name;
        end if;
      end loop;
      if exists (
        select 1
        from jsonb_array_elements(coalesce(workspace_row.state -> collection_name, '[]'::jsonb)) as entries(value)
        group by value ->> 'id'
        having count(*) > 1
      ) then
        raise exception 'Cannot migrate workspace for user %: % contains duplicate record IDs.', workspace_row.user_id, collection_name;
      end if;
    end loop;
  end loop;
end
$$;

insert into public.nexaflow_projects (user_id, id, position, name, folder, data)
select w.user_id, item ->> 'id', (record.ordinality - 1)::integer,
  item ->> 'name', item ->> 'folder', item
from public.nexaflow_workspaces w
cross join lateral jsonb_array_elements(coalesce(w.state -> 'projects', '[]'::jsonb)) with ordinality as record(item, ordinality)
where w.state is not null and w.normalized_at is null
on conflict (user_id, id) do nothing;

insert into public.nexaflow_tasks (user_id, id, position, project_id, title, status, due_date, priority, data)
select w.user_id, item ->> 'id', (record.ordinality - 1)::integer,
  nullif(item ->> 'projectId', ''), item ->> 'title', item ->> 'status',
  item ->> 'dueDate', item ->> 'priority', item
from public.nexaflow_workspaces w
cross join lateral jsonb_array_elements(coalesce(w.state -> 'tasks', '[]'::jsonb)) with ordinality as record(item, ordinality)
where w.state is not null and w.normalized_at is null
on conflict (user_id, id) do nothing;

insert into public.nexaflow_notes (user_id, id, position, project_id, title, data)
select w.user_id, item ->> 'id', (record.ordinality - 1)::integer,
  nullif(item ->> 'projectId', ''), item ->> 'title', item
from public.nexaflow_workspaces w
cross join lateral jsonb_array_elements(coalesce(w.state -> 'notes', '[]'::jsonb)) with ordinality as record(item, ordinality)
where w.state is not null and w.normalized_at is null
on conflict (user_id, id) do nothing;

insert into public.nexaflow_messages (user_id, id, position, role, created_at, data)
select w.user_id, item ->> 'id', (record.ordinality - 1)::integer,
  item ->> 'role', item ->> 'createdAt', item
from public.nexaflow_workspaces w
cross join lateral jsonb_array_elements(coalesce(w.state -> 'messages', '[]'::jsonb)) with ordinality as record(item, ordinality)
where w.state is not null and w.normalized_at is null
on conflict (user_id, id) do nothing;

insert into public.nexaflow_activity (user_id, id, position, project_id, created_at, data)
select w.user_id, item ->> 'id', (record.ordinality - 1)::integer,
  nullif(item ->> 'projectId', ''), item ->> 'createdAt', item
from public.nexaflow_workspaces w
cross join lateral jsonb_array_elements(coalesce(w.state -> 'activity', '[]'::jsonb)) with ordinality as record(item, ordinality)
where w.state is not null and w.normalized_at is null
on conflict (user_id, id) do nothing;

insert into public.nexaflow_goals (user_id, id, position, project_id, title, data)
select w.user_id, item ->> 'id', (record.ordinality - 1)::integer,
  nullif(item ->> 'projectId', ''), item ->> 'title', item
from public.nexaflow_workspaces w
cross join lateral jsonb_array_elements(coalesce(w.state -> 'goals', '[]'::jsonb)) with ordinality as record(item, ordinality)
where w.state is not null and w.normalized_at is null
on conflict (user_id, id) do nothing;

insert into public.nexaflow_templates (user_id, id, position, name, data)
select w.user_id, item ->> 'id', (record.ordinality - 1)::integer,
  item ->> 'name', item
from public.nexaflow_workspaces w
cross join lateral jsonb_array_elements(coalesce(w.state -> 'templates', '[]'::jsonb)) with ordinality as record(item, ordinality)
where w.state is not null and w.normalized_at is null
on conflict (user_id, id) do nothing;

update public.nexaflow_workspaces
set normalized_at = now()
where state is not null and normalized_at is null;

create or replace function public.nexaflow_read_workspace()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_revision bigint;
begin
  if current_user_id is null then
    raise exception 'Sign in to Supabase before syncing this workspace.' using errcode = '42501';
  end if;

  select revision into current_revision
  from public.nexaflow_workspaces
  where user_id = current_user_id;

  if not found then
    return jsonb_build_object('state', null, 'revision', 0, 'exists', false);
  end if;

  return jsonb_build_object(
    'state', jsonb_build_object(
      'projects', coalesce((select jsonb_agg(data order by position) from public.nexaflow_projects where user_id = current_user_id), '[]'::jsonb),
      'tasks', coalesce((select jsonb_agg(data order by position) from public.nexaflow_tasks where user_id = current_user_id), '[]'::jsonb),
      'notes', coalesce((select jsonb_agg(data order by position) from public.nexaflow_notes where user_id = current_user_id), '[]'::jsonb),
      'messages', coalesce((select jsonb_agg(data order by position) from public.nexaflow_messages where user_id = current_user_id), '[]'::jsonb),
      'activity', coalesce((select jsonb_agg(data order by position) from public.nexaflow_activity where user_id = current_user_id), '[]'::jsonb),
      'goals', coalesce((select jsonb_agg(data order by position) from public.nexaflow_goals where user_id = current_user_id), '[]'::jsonb),
      'templates', coalesce((select jsonb_agg(data order by position) from public.nexaflow_templates where user_id = current_user_id), '[]'::jsonb)
    ),
    'revision', current_revision,
    'exists', true
  );
end
$$;

create or replace function public.nexaflow_write_workspace(
  p_state jsonb,
  p_revision bigint,
  p_exists boolean
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_revision bigint;
  next_revision bigint;
  collection_name text;
  item jsonb;
begin
  if current_user_id is null then
    raise exception 'Sign in to Supabase before syncing this workspace.' using errcode = '42501';
  end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' then
    raise exception 'The workspace is not valid and cannot be synced.';
  end if;
  foreach collection_name in array array[
    'projects', 'tasks', 'notes', 'messages', 'activity', 'goals', 'templates'
  ] loop
    if collection_name in ('projects', 'tasks', 'notes', 'messages')
      and (not (p_state ? collection_name)
        or jsonb_typeof(p_state -> collection_name) <> 'array') then
      raise exception 'The workspace is not valid: % must be an array.', collection_name;
    end if;
    if p_state ? collection_name
      and jsonb_typeof(p_state -> collection_name) <> 'array' then
      raise exception 'The workspace is not valid: % must be an array.', collection_name;
    end if;
    for item in
      select value
      from jsonb_array_elements(coalesce(p_state -> collection_name, '[]'::jsonb))
    loop
      if jsonb_typeof(item) <> 'object' or nullif(item ->> 'id', '') is null then
        raise exception 'The workspace is not valid: every % record must be an object with an id.', collection_name;
      end if;
    end loop;
  end loop;

  select revision into current_revision
  from public.nexaflow_workspaces
  where user_id = current_user_id
  for update;

  if p_exists then
    if not found or current_revision is distinct from p_revision then
      raise exception 'This workspace changed on another device. Reload the cloud copy before editing further.'
        using errcode = '40001';
    end if;
    next_revision := current_revision + 1;
    update public.nexaflow_workspaces
    set revision = next_revision, updated_at = now()
    where user_id = current_user_id;
  else
    if found then
      raise exception 'This workspace changed on another device. Reload the cloud copy before editing further.'
        using errcode = '40001';
    end if;
    next_revision := 1;
    insert into public.nexaflow_workspaces (user_id, state, revision, updated_at, normalized_at)
    values (current_user_id, null, next_revision, now(), now());
  end if;

  delete from public.nexaflow_projects where user_id = current_user_id;
  delete from public.nexaflow_tasks where user_id = current_user_id;
  delete from public.nexaflow_notes where user_id = current_user_id;
  delete from public.nexaflow_messages where user_id = current_user_id;
  delete from public.nexaflow_activity where user_id = current_user_id;
  delete from public.nexaflow_goals where user_id = current_user_id;
  delete from public.nexaflow_templates where user_id = current_user_id;

  insert into public.nexaflow_projects (user_id, id, position, name, folder, data)
  select current_user_id, item ->> 'id', (record.ordinality - 1)::integer,
    item ->> 'name', item ->> 'folder', item
  from jsonb_array_elements(coalesce(p_state -> 'projects', '[]'::jsonb)) with ordinality as record(item, ordinality);

  insert into public.nexaflow_tasks (user_id, id, position, project_id, title, status, due_date, priority, data)
  select current_user_id, item ->> 'id', (record.ordinality - 1)::integer,
    nullif(item ->> 'projectId', ''), item ->> 'title', item ->> 'status',
    item ->> 'dueDate', item ->> 'priority', item
  from jsonb_array_elements(coalesce(p_state -> 'tasks', '[]'::jsonb)) with ordinality as record(item, ordinality);

  insert into public.nexaflow_notes (user_id, id, position, project_id, title, data)
  select current_user_id, item ->> 'id', (record.ordinality - 1)::integer,
    nullif(item ->> 'projectId', ''), item ->> 'title', item
  from jsonb_array_elements(coalesce(p_state -> 'notes', '[]'::jsonb)) with ordinality as record(item, ordinality);

  insert into public.nexaflow_messages (user_id, id, position, role, created_at, data)
  select current_user_id, item ->> 'id', (record.ordinality - 1)::integer,
    item ->> 'role', item ->> 'createdAt', item
  from jsonb_array_elements(coalesce(p_state -> 'messages', '[]'::jsonb)) with ordinality as record(item, ordinality);

  insert into public.nexaflow_activity (user_id, id, position, project_id, created_at, data)
  select current_user_id, item ->> 'id', (record.ordinality - 1)::integer,
    nullif(item ->> 'projectId', ''), item ->> 'createdAt', item
  from jsonb_array_elements(coalesce(p_state -> 'activity', '[]'::jsonb)) with ordinality as record(item, ordinality);

  insert into public.nexaflow_goals (user_id, id, position, project_id, title, data)
  select current_user_id, item ->> 'id', (record.ordinality - 1)::integer,
    nullif(item ->> 'projectId', ''), item ->> 'title', item
  from jsonb_array_elements(coalesce(p_state -> 'goals', '[]'::jsonb)) with ordinality as record(item, ordinality);

  insert into public.nexaflow_templates (user_id, id, position, name, data)
  select current_user_id, item ->> 'id', (record.ordinality - 1)::integer,
    item ->> 'name', item
  from jsonb_array_elements(coalesce(p_state -> 'templates', '[]'::jsonb)) with ordinality as record(item, ordinality);

  return next_revision;
end
$$;

revoke all on function public.nexaflow_read_workspace() from public, anon;
revoke all on function public.nexaflow_write_workspace(jsonb, bigint, boolean) from public, anon;
grant execute on function public.nexaflow_read_workspace() to authenticated;
grant execute on function public.nexaflow_write_workspace(jsonb, bigint, boolean) to authenticated;
