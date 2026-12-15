begin;
create table public.coding_locks (
  user_id text primary key,
  expires_at timestamptz not null
);
alter table public.coding_locks enable row level security;
revoke all on public.coding_locks from anon, authenticated;
grant select, insert, update on public.coding_locks to service_role;

-- Firebase third-party auth must be enabled in Supabase. Never cast Firebase IDs to UUID.
do $$
declare t text; p record; owner_expr text;
begin
  foreach t in array array['coding_attempts','coding_submissions','study_sessions','habits','profiles','ai_credits',
    'community_experiences','community_experience_comments','community_questions','community_answers',
    'community_vlogs','community_vlog_comments','community_eligibilities'] loop
    execute format('alter table public.%I enable row level security', t);
    for p in select policyname from pg_policies where schemaname='public' and tablename=t loop
      execute format('drop policy %I on public.%I',p.policyname,t);
    end loop;
    owner_expr := case when t='ai_credits' then 'firebase_uid' else 'user_id::text' end
      || ' = nullif(auth.jwt()->>''sub'', '''')';
    if t like 'community_%' then
      execute format('create policy members on public.%I for select to authenticated using (auth.jwt()->>''sub'' is not null)',t);
    end if;
    if t in ('coding_submissions','ai_credits') then
      execute format('create policy own_read on public.%I for select to authenticated using (%s)',t,owner_expr);
    else
      execute format('create policy own_records on public.%I for all to authenticated using (%s) with check (%s)',t,owner_expr,owner_expr);
    end if;
  end loop;
end $$;
commit;

-- A second, shorter assessment cannot release an existing restriction.
create function public.keep_later_lock() returns trigger language plpgsql set search_path = '' as $$
begin
  new.expires_at := greatest(old.expires_at, new.expires_at);
  return new;
end $$;
create trigger keep_later_lock before update on public.coding_locks
for each row execute function public.keep_later_lock();
