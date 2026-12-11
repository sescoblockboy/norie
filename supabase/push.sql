-- Norie push notifications (Web Push / VAPID)
-- Run this ONCE in Supabase → SQL Editor → New query → paste → Run.
-- Before running, replace YOUR_CRON_SECRET at the very bottom with the CRON_SECRET you put in Vercel.
-- Safe to run again: everything is "create or replace" / "if not exists".

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ---------- tables (no direct access; only the functions below touch them) ----------
create table if not exists public.push_subs (
  endpoint   text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  ua         text default '',
  created_at timestamptz default now()
);
create index if not exists push_subs_user on public.push_subs(user_id);

create table if not exists public.push_jobs (
  user_id    uuid not null references auth.users(id) on delete cascade,
  task_id    text not null,
  stamp      bigint not null default 0,          -- the due / snooze time (ms) this reminder is for
  fire_at    timestamptz not null,
  nag_min    int not null default 0,             -- repeat the push every N minutes until Done (0 = once)
  sends      int not null default 0,
  title      text not null default '',
  body       text not null default '',
  rep        jsonb,                              -- repeating task rule, so "Done" can schedule the next one
  tz         int not null default 0,             -- phone's getTimezoneOffset()
  primary key (user_id, task_id)
);
create index if not exists push_jobs_fire on public.push_jobs(fire_at);

create table if not exists public.push_acts (
  id       text primary key,
  user_id  uuid not null references auth.users(id) on delete cascade,
  task_id  text not null,
  stamp    bigint not null default 0,
  act      text not null,                        -- done | snooze
  mins     int not null default 0,
  at       bigint not null                       -- ms
);
create index if not exists push_acts_user on public.push_acts(user_id);

alter table public.push_subs enable row level security;
alter table public.push_jobs enable row level security;
alter table public.push_acts enable row level security;

-- ---------- next occurrence of a repeating task (same rules as the app) ----------
create or replace function public.norie_next(p_due bigint, p_rep jsonb, p_tz int)
returns bigint language plpgsql immutable as $$
declare
  r text := coalesce(p_rep->>'r','');
  wk int := greatest(1, coalesce((p_rep->>'w')::int,1));
  ds int[];
  t timestamp := (to_timestamp(p_due/1000.0) at time zone 'UTC') - make_interval(mins => p_tz);
  nowl timestamp := (now() at time zone 'UTC') - make_interval(mins => p_tz);
  pd int; n int := 0;
begin
  if r = '' or r = 'none' then return null; end if;
  select coalesce(array_agg(x::int), array[0,1,2,3,4,5,6]) into ds from jsonb_array_elements_text(coalesce(p_rep->'d','[]'::jsonb)) x;
  if array_length(ds,1) is null then ds := array[0,1,2,3,4,5,6]; end if;
  loop
    n := n + 1; exit when n > 2000;
    if r = 'daily' then t := t + interval '1 day';
    elsif r = 'weekly' then t := t + interval '7 days';
    elsif r = 'yearly' then t := t + interval '1 year';
    elsif r = 'days' then
      loop
        pd := extract(dow from t)::int;
        t := t + interval '1 day';
        if wk > 1 and extract(dow from t)::int < pd then t := t + make_interval(days => (wk-1)*7); end if;
        exit when extract(dow from t)::int = any(ds);
      end loop;
    else t := t + interval '1 month';
    end if;
    exit when t > nowl;
  end loop;
  return (extract(epoch from (t + make_interval(mins => p_tz))) * 1000)::bigint;
end $$;

-- ---------- called by the app (signed-in user) ----------
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_ua text default '')
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into push_subs(endpoint,user_id,p256dh,auth,ua) values (p_endpoint,auth.uid(),p_p256dh,p_auth,left(coalesce(p_ua,''),200))
  on conflict (endpoint) do update set user_id=excluded.user_id, p256dh=excluded.p256dh, auth=excluded.auth, ua=excluded.ua;
  return 'ok';
end $$;

create or replace function public.push_unsubscribe(p_endpoint text)
returns text language sql security definer set search_path = public as $$
  delete from push_subs where endpoint = p_endpoint and user_id = auth.uid();
  select 'ok';
$$;

-- the app sends ALL its upcoming reminders; anything missing from the list is removed
create or replace function public.push_sync(p_jobs jsonb)
returns int language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare uid uuid := auth.uid(); n int;
begin
  if uid is null then raise exception 'not signed in'; end if;
  delete from push_jobs j where j.user_id = uid and j.task_id <> '__test'
    and not exists (select 1 from jsonb_array_elements(coalesce(p_jobs,'[]'::jsonb)) x where x->>'id' = j.task_id);
  insert into push_jobs(user_id,task_id,stamp,fire_at,nag_min,title,body,rep,tz,sends)
  select uid, x->>'id', (x->>'stamp')::bigint, to_timestamp((x->>'at')::double precision/1000),
         greatest(0,coalesce((x->>'nag')::int,0)), left(coalesce(x->>'title',''),200), left(coalesce(x->>'body',''),300),
         x->'rep', coalesce((x->>'tz')::int,0), 0
  from jsonb_array_elements(coalesce(p_jobs,'[]'::jsonb)) x
  where x->>'id' is not null and x->>'at' is not null
  on conflict (user_id,task_id) do update set
    title = excluded.title, body = excluded.body, nag_min = excluded.nag_min, rep = excluded.rep, tz = excluded.tz,
    fire_at = case when push_jobs.stamp = excluded.stamp then push_jobs.fire_at else excluded.fire_at end,
    sends   = case when push_jobs.stamp = excluded.stamp then push_jobs.sends   else 0 end,
    stamp   = excluded.stamp;
  get diagnostics n = row_count;
  return n;
end $$;

-- actions tapped on a notification (Done / +1 hour / +1 day) waiting to be applied by the app
create or replace function public.push_acts_take()
returns setof public.push_acts language sql security definer set search_path = public as $$
  delete from push_acts where user_id = auth.uid() returning *;
$$;

create or replace function public.push_test()
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into push_jobs(user_id,task_id,stamp,fire_at,nag_min,title,body,sends)
  values (auth.uid(),'__test',0,now(),0,'Norie here 🔔','Push notifications work — even with the app closed.',0)
  on conflict (user_id,task_id) do update set fire_at=now(), sends=0;
  return 'ok';
end $$;

-- ---------- called only by the server (Vercel, with the service key) ----------
create or replace function public.push_due(p_limit int default 200)
returns table(user_id uuid, task_id text, stamp bigint, title text, body text, sends int, subs jsonb)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  delete from push_jobs where task_id = '__test' and fire_at = 'infinity';
  return query
  with due as (
    select j.user_id, j.task_id from push_jobs j
    where j.fire_at <= now() and j.sends < 12
      and exists (select 1 from push_subs s where s.user_id = j.user_id)
    order by j.fire_at limit p_limit
    for update skip locked
  ), upd as (
    update push_jobs j set sends = j.sends + 1,
      fire_at = case when j.nag_min > 0 then now() + make_interval(mins => j.nag_min) else 'infinity'::timestamptz end
    from due where j.user_id = due.user_id and j.task_id = due.task_id
    returning j.user_id, j.task_id, j.stamp, j.title, j.body, j.sends
  )
  select u.user_id, u.task_id, u.stamp, u.title, u.body, u.sends,
    (select jsonb_agg(jsonb_build_object('endpoint',s.endpoint,'p256dh',s.p256dh,'auth',s.auth)) from push_subs s where s.user_id = u.user_id)
  from upd u;
end $$;

create or replace function public.push_gone(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from push_subs where endpoint = p_endpoint;
$$;

create or replace function public.push_act(p_id text, p_user uuid, p_task text, p_stamp bigint, p_act text, p_mins int)
returns text language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare j push_jobs; nx bigint;
begin
  insert into push_acts(id,user_id,task_id,stamp,act,mins,at)
  values (p_id,p_user,p_task,p_stamp,p_act,coalesce(p_mins,0),(extract(epoch from now())*1000)::bigint)
  on conflict (id) do nothing;
  if not found then return 'dup'; end if;
  select * into j from push_jobs where user_id = p_user and task_id = p_task;
  if not found then return 'ok'; end if;
  if p_act = 'done' then
    nx := case when j.rep is null then null else norie_next(j.stamp, j.rep, j.tz) end;
    if nx is null then delete from push_jobs where user_id = p_user and task_id = p_task;
    else update push_jobs set stamp = nx, fire_at = to_timestamp(nx/1000.0), sends = 0 where user_id = p_user and task_id = p_task;
    end if;
  else
    update push_jobs set fire_at = now() + make_interval(mins => greatest(1,coalesce(p_mins,60))), sends = 0
    where user_id = p_user and task_id = p_task;
  end if;
  return 'ok';
end $$;

-- who may call what
revoke all on function public.push_due(int), public.push_gone(text), public.push_act(text,uuid,text,bigint,text,int) from public, anon, authenticated;
grant execute on function public.push_due(int), public.push_gone(text), public.push_act(text,uuid,text,bigint,text,int) to service_role;
revoke all on function public.push_subscribe(text,text,text,text), public.push_unsubscribe(text), public.push_sync(jsonb), public.push_acts_take(), public.push_test() from public, anon;
grant execute on function public.push_subscribe(text,text,text,text), public.push_unsubscribe(text), public.push_sync(jsonb), public.push_acts_take(), public.push_test() to authenticated;

-- ---------- every minute: ask Vercel to send whatever is due ----------
select cron.unschedule('norie-push') where exists (select 1 from cron.job where jobname = 'norie-push');
select cron.schedule('norie-push', '* * * * *', $cron$
  select net.http_post(
    url := 'https://norie-bliq.vercel.app/api/push?op=cron',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret','YOUR_CRON_SECRET'),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000
  );
$cron$);
