-- Veggie Hazri database.
-- Safe to run again at any time: it only adds what is missing and updates functions.
-- It never drops a table or deletes a row, so old attendance and points stay.

-- ───────── Tables (open them in Supabase > Table Editor, they look like spreadsheets) ─────────

create table if not exists settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}',
  private jsonb not null default '{}'
);
insert into settings (id, private)
values (1, jsonb_build_object('overlay_key', replace(gen_random_uuid()::text, '-', '')))
on conflict (id) do nothing;

create table if not exists admins (user_id uuid primary key);

create table if not exists viewers (
  id bigint generated always as identity primary key,
  handle text not null unique,           -- lower case, no @
  name text not null,                    -- as shown
  channel_id text unique,                -- filled when they are seen in YouTube chat
  device text,                           -- hash of the browser that checked in
  points int not null default 0,         -- balance they can spend
  earned int not null default 0,         -- lifetime, decides the rank
  days int not null default 0,
  streak int not null default 0,
  best int not null default 0,
  correct int not null default 0,
  last_day date,
  joined_at timestamptz not null default now()
);

create table if not exists streams (
  id bigint generated always as identity primary key,
  day date not null unique,
  title text not null default 'Live stream',
  code text not null,
  video_id text,
  live boolean not null default true,
  chat_cursor timestamptz,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists attendance (
  stream_id bigint not null references streams(id) on delete cascade,
  viewer_id bigint not null references viewers(id) on delete cascade,
  pos int not null,
  how text not null,                     -- code, chat or manual
  at timestamptz not null default now(),
  primary key (stream_id, viewer_id)
);
create index if not exists attendance_viewer on attendance(viewer_id);

create table if not exists ledger (
  id bigint generated always as identity primary key,
  viewer_id bigint not null references viewers(id) on delete cascade,
  stream_id bigint references streams(id) on delete set null,
  amount int not null,
  kind text not null,                    -- present, early, streak, gift, predict, redeem, refund
  reason text not null,
  at timestamptz not null default now()
);
create index if not exists ledger_viewer on ledger(viewer_id);
create index if not exists ledger_at on ledger(at);

create table if not exists polls (
  id bigint generated always as identity primary key,
  stream_id bigint references streams(id) on delete set null,
  kind text not null default 'poll',     -- poll or predict
  question text not null,
  options jsonb not null,
  reward int not null default 0,
  open boolean not null default true,
  answer int,
  at timestamptz not null default now()
);
create table if not exists votes (
  poll_id bigint not null references polls(id) on delete cascade,
  viewer_id bigint not null references viewers(id) on delete cascade,
  choice int not null,
  primary key (poll_id, viewer_id)
);
create index if not exists votes_viewer on votes(viewer_id);

create table if not exists rewards (
  id bigint generated always as identity primary key,
  title text not null,
  note text not null default '',
  cost int not null check (cost > 0),
  active boolean not null default true
);
insert into rewards (title, note, cost)
select * from (values
  ('Shoutout on stream', 'Veggie calls out your name live', 50),
  ('Pick my agent', 'You choose who I play next match', 150),
  ('Dare for one round', 'Sheriff only, no util, you decide', 250),
  ('Play a match with me', 'One game in the squad', 600)
) r(title, note, cost)
where not exists (select 1 from rewards);

create table if not exists redemptions (
  id bigint generated always as identity primary key,
  viewer_id bigint not null references viewers(id) on delete cascade,
  title text not null,
  cost int not null,
  status text not null default 'waiting', -- waiting, done or refused
  at timestamptz not null default now()
);

-- Which veggie agent a viewer plays as.
alter table viewers add column if not exists agent text not null default 'veggie';

create table if not exists giveaways (
  id bigint generated always as identity primary key,
  stream_id bigint references streams(id) on delete set null,
  prize text not null,
  winners jsonb not null,                -- [{"id":1,"name":"...","agent":"..."}]
  at timestamptz not null default now()
);

-- Best Headhunter (aim game) score per viewer per day. For bragging only, it never gives points.
create table if not exists aim (
  viewer_id bigint not null references viewers(id) on delete cascade,
  day date not null,
  best int not null,
  primary key (viewer_id, day)
);

-- Nobody reads or writes tables directly from the website. Everything goes through the functions below.
alter table settings enable row level security;
alter table admins enable row level security;
alter table viewers enable row level security;
alter table streams enable row level security;
alter table attendance enable row level security;
alter table ledger enable row level security;
alter table polls enable row level security;
alter table votes enable row level security;
alter table rewards enable row level security;
alter table redemptions enable row level security;
alter table giveaways enable row level security;
alter table aim enable row level security;

-- ───────── Internal helpers ─────────

create or replace function _today() returns date language sql stable set search_path = public as
$$ select (now() at time zone 'Asia/Kolkata')::date $$;

create or replace function _settings() returns jsonb language sql stable security definer set search_path = public as $$
  select '{"present":10,"early":10,"early_count":3,"streak_every":5,"streak_bonus":25,"auto":"everyone"}'::jsonb
         || coalesce((select data from settings where id = 1), '{}'::jsonb)
$$;

create or replace function _norm(p text) returns text language sql immutable set search_path = public as
$$ select left(lower(regexp_replace(coalesce(p, ''), '^\s*@+|\s+', '', 'g')), 60) $$;

create or replace function _hash(p text) returns text language sql immutable set search_path = public as
$$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;

create or replace function _code() returns text language sql volatile set search_path = public as $$
  select (array['ALOO','TAMATAR','MIRCHI','GAJAR','BAINGAN','KADDU','BHINDI','GOBI','PALAK','MATAR','PYAAZ','LAUKI','KARELA','MOOLI','ADRAK'])
         [1 + floor(random() * 15)::int] || (100 + floor(random() * 900))::int
$$;

create or replace function _need_admin() returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from admins where user_id = auth.uid()) then
    raise exception 'Only the streamer can do this. Please sign in.';
  end if;
end $$;

-- Rebuilds one viewer's totals from the raw rows, so totals can never drift.
create or replace function _recount(p_viewer bigint) returns void language sql security definer set search_path = public as $$
  with s as (select id, day, row_number() over (order by day) n from streams),
  a as (select s.day, s.n - row_number() over (order by s.n) g
        from attendance t join s on s.id = t.stream_id where t.viewer_id = p_viewer),
  runs as (select count(*)::int c, max(day) last from a group by g)
  update viewers v set
    points  = coalesce((select sum(amount) from ledger where viewer_id = p_viewer), 0),
    earned  = greatest(0, coalesce((select sum(amount) from ledger where viewer_id = p_viewer and kind not in ('redeem','refund')), 0)),
    days    = coalesce((select sum(c) from runs), 0),
    best    = coalesce((select max(c) from runs), 0),
    streak  = coalesce((select c from runs order by last desc limit 1), 0),
    last_day = (select max(last) from runs),
    correct = (select count(*) from votes x join polls p on p.id = x.poll_id where x.viewer_id = p_viewer and p.answer = x.choice)
  where v.id = p_viewer
$$;

-- A streak is still alive if they came to the last finished stream.
create or replace function _alive(p_last date, p_streak int) returns int language sql stable security definer set search_path = public as $$
  select case when p_last >= coalesce((select max(day) from streams where not live), '-infinity'::date) then p_streak else 0 end
$$;

create or replace function _mark(p_stream bigint, p_viewer bigint, p_how text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s streams; cfg jsonb := _settings(); v_pos int; v_when timestamptz; v_gain int; v_streak int; n int;
begin
  select * into s from streams where id = p_stream for update;
  if not found then raise exception 'That stream day does not exist.'; end if;
  if exists (select 1 from attendance where stream_id = p_stream and viewer_id = p_viewer) then
    return jsonb_build_object('already', true, 'gained', 0);
  end if;
  select coalesce(max(pos), 0) + 1 into v_pos from attendance where stream_id = p_stream;
  v_when := case when s.live then now() else (s.day + time '12:00') at time zone 'Asia/Kolkata' end;
  insert into attendance values (p_stream, p_viewer, v_pos, p_how, v_when);
  v_gain := (cfg->>'present')::int;
  insert into ledger (viewer_id, stream_id, amount, kind, reason, at) values (p_viewer, p_stream, v_gain, 'present', 'Present', v_when);
  if s.live and p_how <> 'manual' and v_pos <= (cfg->>'early_count')::int and (cfg->>'early')::int > 0 then
    insert into ledger (viewer_id, stream_id, amount, kind, reason, at)
    values (p_viewer, p_stream, (cfg->>'early')::int, 'early', 'First blood, number ' || v_pos || ' to lock in', v_when);
    v_gain := v_gain + (cfg->>'early')::int;
  end if;
  perform _recount(p_viewer);
  select streak into v_streak from viewers where id = p_viewer;
  n := (cfg->>'streak_every')::int;
  if s.live and n > 0 and v_streak % n = 0 and (cfg->>'streak_bonus')::int > 0 then
    insert into ledger (viewer_id, stream_id, amount, kind, reason, at)
    values (p_viewer, p_stream, (cfg->>'streak_bonus')::int, 'streak', v_streak || ' streams in a row', v_when);
    v_gain := v_gain + (cfg->>'streak_bonus')::int;
    perform _recount(p_viewer);
  end if;
  return jsonb_build_object('already', false, 'gained', v_gain, 'pos', v_pos, 'streak', v_streak);
end $$;

create or replace function _vote(p_viewer bigint, p_choice int) returns void language plpgsql security definer set search_path = public as $$
declare p polls;
begin
  select * into p from polls order by id desc limit 1;
  if not found or not p.open then raise exception 'Voting is closed right now.'; end if;
  if p_choice is null or p_choice < 1 or p_choice > jsonb_array_length(p.options) then raise exception 'That option does not exist.'; end if;
  insert into votes values (p.id, p_viewer, p_choice)
  on conflict (poll_id, viewer_id) do update set choice = excluded.choice;
end $$;

create or replace function _redeem(p_viewer bigint, p_reward bigint) returns void language plpgsql security definer set search_path = public as $$
declare r rewards; v viewers;
begin
  select * into v from viewers where id = p_viewer for update;
  select * into r from rewards where id = p_reward and active;
  if r.id is null then raise exception 'That reward is not available.'; end if;
  if v.points < r.cost then raise exception 'You need % more Veggie Points for this.', r.cost - v.points; end if;
  if (select count(*) from redemptions where viewer_id = p_viewer and status = 'waiting') >= 3 then
    raise exception 'You already have 3 requests waiting for Veggie.';
  end if;
  insert into redemptions (viewer_id, title, cost) values (p_viewer, r.title, r.cost);
  insert into ledger (viewer_id, amount, kind, reason) values (p_viewer, -r.cost, 'redeem', r.title);
  perform _recount(p_viewer);
end $$;

create or replace function _poll() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', p.id, 'kind', p.kind, 'question', p.question, 'options', p.options, 'reward', p.reward,
    'open', p.open, 'answer', p.answer,
    'counts', (select jsonb_agg((select count(*) from votes where poll_id = p.id and choice = i) order by i)
               from generate_series(1, jsonb_array_length(p.options)) i))
  from polls p where p.at > now() - interval '18 hours' order by p.id desc limit 1
$$;

create or replace function _rewards() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'n', n, 'title', title, 'note', note, 'cost', cost) order by n), '[]')
  from (select *, row_number() over (order by cost, id) n from rewards where active) r
$$;

-- ───────── What the public website can call ─────────

create or replace function _aim() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'handle', handle, 'agent', agent, 'best', best) order by best desc, name), '[]')
  from (select v.name, v.handle, v.agent, max(a.best) best from aim a join viewers v on v.id = a.viewer_id
        where a.day > _today() - 7 group by v.id order by max(a.best) desc, v.name limit 5) t
$$;

create or replace function pulse() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'live', coalesce(s.live, false), 'stream', s.id, 'day', s.day, 'title', s.title, 'video', s.video_id,
    'present', (select count(*) from attendance where stream_id = s.id),
    'bench', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'handle', handle, 'earned', earned, 'agent', agent) order by pos desc)
               from (select v.name, v.handle, v.earned, v.agent, a.pos from attendance a join viewers v on v.id = a.viewer_id
                     where a.stream_id = s.id order by a.pos desc limit 6) b), '[]'),
    'giveaway', (select jsonb_build_object('id', id, 'prize', prize, 'winners', winners) from giveaways where at > now() - interval '18 hours' order by id desc limit 1),
    'poll', _poll())
  from (select 1) one left join lateral (select * from streams order by live desc, day desc limit 1) s on true
$$;

create or replace function board(p_by text default 'month') returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', name, 'handle', handle, 'agent', agent, 'earned', earned, 'days', days, 'streak', alive, 'score', score)
                  order by score desc, days desc, name), '[]')
  from (
    select v.name, v.handle, v.agent, v.earned, v.days, _alive(v.last_day, v.streak) alive,
      case p_by when 'all' then v.earned when 'streak' then _alive(v.last_day, v.streak) else coalesce(m.pts, 0) end score
    from viewers v left join (
      select viewer_id, sum(amount)::int pts from ledger
      where p_by = 'month' and kind not in ('redeem','refund')
        and at >= date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'
      group by viewer_id) m on m.viewer_id = v.id
    order by score desc, v.days desc, v.name limit 50) t
  where score > 0
$$;

create or replace function home() returns jsonb language sql stable security definer set search_path = public as $$
  select pulse() || jsonb_build_object('settings', _settings(), 'rewards', _rewards(), 'board', board('month'), 'aim', _aim(),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'video', video_id) order by day desc)
      from (select * from streams where video_id is not null order by day desc limit 6) r), '[]'),
    'streams', (select count(*) from streams), 'viewers', (select count(*) from viewers))
$$;

create or replace function card(p_handle text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v viewers; v_first date;
begin
  select * into v from viewers where handle = _norm(p_handle);
  if not found then return null; end if;
  select min(s.day) into v_first from attendance a join streams s on s.id = a.stream_id where a.viewer_id = v.id;
  return jsonb_build_object('name', v.name, 'handle', v.handle, 'agent', v.agent, 'aim', (select max(best) from aim where viewer_id = v.id), 'points', v.points, 'earned', v.earned, 'days', v.days,
    'streak', _alive(v.last_day, v.streak), 'best', v.best, 'correct', v.correct,
    'possible', (select count(*) from streams where day >= v_first),
    'firsts', (select count(*) from attendance where viewer_id = v.id and pos = 1 and how <> 'manual'),
    'vote', (select choice from votes where viewer_id = v.id and poll_id = (select max(id) from polls)),
    'history', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'title', title, 'p', p) order by day)
      from (select s.day, s.title, exists (select 1 from attendance a where a.stream_id = s.id and a.viewer_id = v.id) p
            from streams s order by s.day desc limit 30) h), '[]'),
    'log', coalesce((select jsonb_agg(jsonb_build_object('amount', amount, 'reason', reason, 'at', at) order by id desc)
      from (select * from ledger where viewer_id = v.id order by id desc limit 8) l), '[]'),
    'waiting', coalesce((select jsonb_agg(title order by id) from redemptions where viewer_id = v.id and status = 'waiting'), '[]'));
end $$;

create or replace function _who(p_handle text, p_device text) returns bigint language plpgsql stable security definer set search_path = public as $$
declare v viewers;
begin
  select * into v from viewers where handle = _norm(p_handle);
  if not found or v.device is null or v.device <> _hash(coalesce(p_device, '')) then
    raise exception 'Lock in with today''s code first.';
  end if;
  return v.id;
end $$;

create or replace function check_in(p_handle text, p_code text, p_device text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s streams; v viewers; h text := _norm(p_handle); d text; other text; m jsonb;
begin
  select * into s from streams where live order by day desc limit 1;
  if not found then raise exception 'Veggie is offline. Hazri opens when the stream starts.'; end if;
  if length(h) < 3 or h !~ '^[^<>"''&/\\]+$' then raise exception 'Type your YouTube handle, for example @yourname.'; end if;
  if length(coalesce(p_device, '')) < 16 then raise exception 'Please reload the page and try again.'; end if;
  if upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')) <> s.code then raise exception 'Wrong code. Look at the stream for today''s code.'; end if;
  d := _hash(p_device);
  select handle into other from viewers where device = d and handle <> h limit 1;
  if other is not null then raise exception 'This device already belongs to @%.', other; end if;
  insert into viewers (handle, name, device) values (h, left(regexp_replace(trim(p_handle), '^@+', ''), 40), d) on conflict (handle) do nothing;
  select * into v from viewers where handle = h for update;
  if v.device is null then update viewers set device = d where id = v.id;
  elsif v.device <> d then raise exception '@% is linked to another device. Type !unlink in the YouTube chat, then try again.', h;
  end if;
  m := _mark(s.id, v.id, 'code');   -- its own step, so card() below sees the new row
  return m || jsonb_build_object('card', card(h));
end $$;

create or replace function vote(p_handle text, p_device text, p_choice int) returns jsonb language plpgsql security definer set search_path = public as $$
begin perform _vote(_who(p_handle, p_device), p_choice); return pulse(); end $$;

create or replace function redeem(p_handle text, p_device text, p_reward bigint) returns jsonb language plpgsql security definer set search_path = public as $$
begin perform _redeem(_who(p_handle, p_device), p_reward); return card(p_handle); end $$;

create or replace function pick_agent(p_handle text, p_device text, p_agent text) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if p_agent not in ('veggie','soya','mirchi','laung','baingan','gobi') then raise exception 'Pick one of the agents.'; end if;
  update viewers set agent = p_agent where id = _who(p_handle, p_device);
  return card(p_handle);
end $$;

create or replace function headhunter(p_handle text, p_device text, p_score int) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if p_score is null or p_score < 1 or p_score > 90 then raise exception 'That score does not look right.'; end if;
  insert into aim values (_who(p_handle, p_device), _today(), p_score)
  on conflict (viewer_id, day) do update set best = greatest(aim.best, excluded.best);
  return _aim();
end $$;

-- OBS browser source. Needs the secret key from the streamer panel because it shows the code.
create or replace function stream_overlay(p_key text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if p_key is distinct from (select private->>'overlay_key' from settings where id = 1) then raise exception 'Wrong overlay link.'; end if;
  return pulse() || jsonb_build_object('code', (select code from streams where live order by day desc limit 1));
end $$;

-- ───────── What only the streamer can call ─────────

create or replace function admin_state() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s streams;
begin
  perform _need_admin();
  select * into s from streams where live order by day desc limit 1;
  return jsonb_build_object(
    'settings', _settings(),
    'private', (select private from settings where id = 1),
    'stream', case when s.id is null then null else jsonb_build_object('id', s.id, 'day', s.day, 'title', s.title, 'code', s.code, 'video', s.video_id) end,
    'present', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'handle', v.handle, 'earned', v.earned, 'agent', v.agent, 'days', v.days, 'points', v.points, 'streak', v.streak, 'how', a.how, 'pos', a.pos) order by a.pos desc)
      from attendance a join viewers v on v.id = a.viewer_id where a.stream_id = s.id), '[]'),
    'missing', coalesce((select jsonb_agg(to_jsonb(m)) from (
      select v.id, v.name, v.handle, v.agent, v.earned, v.points, _alive(v.last_day, v.streak) streak, v.days from viewers v
      where s.id is not null and not exists (select 1 from attendance a where a.stream_id = s.id and a.viewer_id = v.id)
      order by _alive(v.last_day, v.streak) desc, v.last_day desc nulls last, v.days desc limit 30) m), '[]'),
    'requests', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'cost', r.cost, 'name', v.name, 'at', r.at) order by r.id)
      from redemptions r join viewers v on v.id = r.viewer_id where r.status = 'waiting'), '[]'),
    'rewards', coalesce((select jsonb_agg(to_jsonb(r) order by r.cost, r.id) from rewards r), '[]'),
    'poll', _poll());
end $$;

create or replace function admin_start(p_title text, p_video text default null, p_day date default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id bigint; r record;
begin
  perform _need_admin();
  if p_day is not null and p_day < _today() then       -- add a past day to the register
    insert into streams (day, title, code, live, ended_at)
    values (p_day, coalesce(nullif(trim(p_title), ''), 'Live stream'), _code(), false, now()) on conflict (day) do nothing;
    for r in select id from viewers loop perform _recount(r.id); end loop;
    return admin_state();
  end if;
  update streams set live = false, ended_at = now() where live and day <> _today();
  insert into streams (day, title, code, video_id)
  values (_today(), coalesce(nullif(trim(p_title), ''), 'Live stream'), _code(), nullif(p_video, ''))
  on conflict (day) do update set live = true, ended_at = null, title = excluded.title, code = excluded.code,
    video_id = coalesce(excluded.video_id, streams.video_id);
  return admin_state();
end $$;

create or replace function admin_stop() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _need_admin();
  update streams set live = false, ended_at = now() where live;
  update polls set open = false where open;
  return admin_state();
end $$;

create or replace function admin_code() returns jsonb language plpgsql security definer set search_path = public as $$
begin perform _need_admin(); update streams set code = _code() where live; return admin_state(); end $$;

create or replace function admin_video(p_video text) returns jsonb language plpgsql security definer set search_path = public as $$
begin perform _need_admin(); update streams set video_id = nullif(p_video, ''), chat_cursor = null where live; return admin_state(); end $$;

create or replace function admin_drop_day(p_stream bigint) returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  perform _need_admin();
  delete from ledger where stream_id = p_stream and kind in ('present','early','streak');
  delete from streams where id = p_stream;
  for r in select id from viewers loop perform _recount(r.id); end loop;
end $$;

create or replace function admin_mark(p_stream bigint, p_viewer bigint, p_on boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform _need_admin();
  if p_on then perform _mark(p_stream, p_viewer, 'manual');
  else
    delete from attendance where stream_id = p_stream and viewer_id = p_viewer;
    delete from ledger where stream_id = p_stream and viewer_id = p_viewer and kind in ('present','early','streak');
    perform _recount(p_viewer);
  end if;
end $$;

create or replace function admin_add(p_handle text, p_stream bigint default null) returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint; h text := _norm(p_handle);
begin
  perform _need_admin();
  if length(h) < 2 then raise exception 'Type a name or handle first.'; end if;
  insert into viewers (handle, name) values (h, left(regexp_replace(trim(p_handle), '^@+', ''), 40)) on conflict (handle) do nothing;
  select id into v_id from viewers where handle = h;
  if p_stream is not null then perform _mark(p_stream, v_id, 'manual'); end if;
  return v_id;
end $$;

create or replace function admin_find(p_q text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform _need_admin();
  return coalesce((select jsonb_agg(to_jsonb(t)) from (
    select id, name, handle, earned, points, days, device is not null linked from viewers
    where strpos(handle, _norm(p_q)) > 0 order by days desc, handle limit 12) t), '[]');
end $$;

create or replace function admin_remove(p_viewer bigint) returns void language plpgsql security definer set search_path = public as $$
begin perform _need_admin(); delete from viewers where id = p_viewer; end $$;

create or replace function admin_unlink(p_viewer bigint) returns void language plpgsql security definer set search_path = public as $$
begin perform _need_admin(); update viewers set device = null where id = p_viewer; end $$;

create or replace function admin_points(p_viewers bigint[], p_amount int, p_reason text) returns void language plpgsql security definer set search_path = public as $$
declare v bigint;
begin
  perform _need_admin();
  if p_amount = 0 or abs(p_amount) > 100000 then raise exception 'Enter a number of points.'; end if;
  foreach v in array p_viewers loop
    insert into ledger (viewer_id, stream_id, amount, kind, reason)
    values (v, (select id from streams where live limit 1), p_amount, 'gift', coalesce(nullif(trim(p_reason), ''), 'From Veggie'));
    perform _recount(v);
  end loop;
end $$;

create or replace function admin_poll(p_question text, p_options jsonb, p_kind text, p_reward int) returns void language plpgsql security definer set search_path = public as $$
begin
  perform _need_admin();
  if length(trim(coalesce(p_question, ''))) = 0 or jsonb_array_length(p_options) not between 2 and 6 then raise exception 'Write a question and at least 2 options.'; end if;
  update polls set open = false where open;
  insert into polls (stream_id, kind, question, options, reward)
  values ((select id from streams where live limit 1), case when p_kind = 'predict' then 'predict' else 'poll' end, trim(p_question), p_options, greatest(0, coalesce(p_reward, 0)));
end $$;

create or replace function admin_poll_lock(p_open boolean) returns void language plpgsql security definer set search_path = public as $$
begin perform _need_admin(); update polls set open = p_open where id = (select max(id) from polls) and answer is null; end $$;

create or replace function admin_poll_answer(p_answer int) returns int language plpgsql security definer set search_path = public as $$
declare p polls; r record; n int := 0;
begin
  perform _need_admin();
  select * into p from polls order by id desc limit 1 for update;
  if not found or p.kind <> 'predict' or p.answer is not null then raise exception 'There is no prediction waiting for a result.'; end if;
  if p_answer < 1 or p_answer > jsonb_array_length(p.options) then raise exception 'That option does not exist.'; end if;
  update polls set open = false, answer = p_answer where id = p.id;
  for r in select viewer_id from votes where poll_id = p.id and choice = p_answer loop
    if p.reward > 0 then
      insert into ledger (viewer_id, stream_id, amount, kind, reason) values (r.viewer_id, p.stream_id, p.reward, 'predict', 'Right call: ' || p.question);
    end if;
    perform _recount(r.viewer_id); n := n + 1;
  end loop;
  return n;
end $$;

create or replace function admin_reward(p_id bigint, p_title text, p_note text, p_cost int, p_active boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform _need_admin();
  if length(trim(coalesce(p_title, ''))) = 0 or coalesce(p_cost, 0) < 1 then raise exception 'A reward needs a name and a cost.'; end if;
  if p_id is null then insert into rewards (title, note, cost, active) values (trim(p_title), coalesce(p_note, ''), p_cost, p_active);
  else update rewards set title = trim(p_title), note = coalesce(p_note, ''), cost = p_cost, active = p_active where id = p_id; end if;
end $$;

-- Picks winners from the people who are present. Nobody wins twice in the same stream.
create or replace function admin_giveaway(p_prize text, p_count int, p_min_days int default 1) returns jsonb language plpgsql security definer set search_path = public as $$
declare s bigint; w jsonb;
begin
  perform _need_admin();
  select id into s from streams where live order by day desc limit 1;
  if s is null then raise exception 'Start the stream first.'; end if;
  if length(trim(coalesce(p_prize, ''))) = 0 then raise exception 'Write what you are giving away.'; end if;
  select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'handle', handle, 'agent', agent)) into w from (
    select v.id, v.name, v.handle, v.agent from attendance a join viewers v on v.id = a.viewer_id
    where a.stream_id = s and v.days >= greatest(1, coalesce(p_min_days, 1))
      and not exists (select 1 from giveaways g, jsonb_array_elements(g.winners) x where g.stream_id = s and (x->>'id')::bigint = v.id)
    order by random() limit least(20, greatest(1, coalesce(p_count, 1)))) q;
  if w is null then raise exception 'Nobody present can win right now. Try a lower number of streams.'; end if;
  insert into giveaways (stream_id, prize, winners) values (s, trim(p_prize), w);
  return w;
end $$;

create or replace function admin_request(p_id bigint, p_ok boolean) returns void language plpgsql security definer set search_path = public as $$
declare r redemptions;
begin
  perform _need_admin();
  update redemptions set status = case when p_ok then 'done' else 'refused' end where id = p_id and status = 'waiting' returning * into r;
  if r.id is not null and not p_ok then
    insert into ledger (viewer_id, amount, kind, reason) values (r.viewer_id, r.cost, 'refund', 'Returned: ' || r.title);
    perform _recount(r.viewer_id);
  end if;
end $$;

create or replace function admin_settings(p_data jsonb, p_private jsonb default '{}') returns void language plpgsql security definer set search_path = public as $$
begin
  perform _need_admin();
  update settings set data = data || coalesce(p_data, '{}'), private = private || coalesce(p_private, '{}') where id = 1;
end $$;

create or replace function admin_register(p_month date) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a date := date_trunc('month', p_month)::date; b date := (date_trunc('month', p_month) + interval '1 month')::date;
begin
  perform _need_admin();
  return jsonb_build_object(
    'days', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'day', day, 'title', title, 'live', live) order by day) from streams where day >= a and day < b), '[]'),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'p', p) order by n desc, name) from (
      select v.id, v.name, jsonb_agg(t.stream_id) p, count(*) n from attendance t
      join streams s on s.id = t.stream_id join viewers v on v.id = t.viewer_id
      where s.day >= a and s.day < b group by v.id order by count(*) desc, v.name limit 400) r), '[]'));
end $$;

create or replace function admin_export() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform _need_admin();
  return jsonb_build_object(
    'viewers', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'handle', handle, 'points', points, 'earned', earned, 'days', days, 'best_streak', best, 'last_day', last_day) order by days desc), '[]') from viewers),
    'attendance', (select coalesce(jsonb_agg(jsonb_build_object('day', s.day, 'title', s.title, 'handle', v.handle, 'how', a.how) order by s.day, a.pos), '[]')
                   from attendance a join streams s on s.id = a.stream_id join viewers v on v.id = a.viewer_id));
end $$;

-- YouTube live chat, sent in batches by the streamer panel.
-- Each event: {"id": channel id, "name": shown name, "text": message, "at": time}
create or replace function admin_chat(p_stream bigint, p_events jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare s streams; e record; v viewers; h text; t text; cfg jsonb := _settings(); m jsonb; new_present int := 0; v_max timestamptz; fresh boolean; v_reward bigint;
begin
  perform _need_admin();
  select * into s from streams where id = p_stream and live for update;
  if not found then raise exception 'The register for this stream is closed.'; end if;
  v_max := s.chat_cursor;
  for e in select x->>'id' cid, x->>'name' nm, lower(trim(x->>'text')) txt, (x->>'at')::timestamptz ts
           from jsonb_array_elements(p_events) x order by (x->>'at')::timestamptz loop
    continue when coalesce(e.cid, '') = '' or e.nm is null;
    h := _norm(e.nm); t := coalesce(e.txt, '');
    if cfg->>'auto' <> 'everyone' and t !~ '^!(present|hazri|p|vote|v|redeem|unlink|agent)\M' then continue; end if;
    select * into v from viewers where channel_id = e.cid;
    if v.id is null then
      update viewers set channel_id = e.cid where handle = h and channel_id is null returning * into v;
      if v.id is null then
        if h = '' or exists (select 1 from viewers where handle = h) then h := left(h, 50) || '-' || lower(right(e.cid, 5)); end if;
        insert into viewers (handle, name, channel_id) values (h, left(regexp_replace(trim(e.nm), '^@+', ''), 40), e.cid) returning * into v;
      end if;
    elsif v.handle <> h and h <> '' and not exists (select 1 from viewers where handle = h) and v.handle not like '%-' || lower(right(e.cid, 5)) then
      update viewers set handle = h, name = left(regexp_replace(trim(e.nm), '^@+', ''), 40) where id = v.id;
    end if;
    m := _mark(s.id, v.id, 'chat');
    if not (m->>'already')::boolean then new_present := new_present + 1; end if;
    -- Commands run once, even if YouTube sends an old message again.
    fresh := s.chat_cursor is null or e.ts > s.chat_cursor;
    v_max := greatest(v_max, e.ts);
    if fresh then
      begin
        if t ~ '^(!v(ote)?\s*)?[1-6]$' then perform _vote(v.id, right(t, 1)::int);
        elsif t ~ '^!redeem\s*\d{1,2}$' then
          v_reward := (select (r->>'id')::bigint from jsonb_array_elements(_rewards()) r where r->>'n' = regexp_replace(t, '\D', '', 'g'));
          perform _redeem(v.id, v_reward);
        elsif t ~ '^!agent\s+(veggie|soya|mirchi|laung|baingan|gobi)$' then update viewers set agent = regexp_replace(t, '^!agent\s+', '') where id = v.id;
        elsif t ~ '^!unlink\M' then update viewers set device = null where id = v.id;
        end if;
      exception when raise_exception then null;  -- not enough points, voting closed and so on
      end;
    end if;
  end loop;
  update streams set chat_cursor = v_max where id = s.id;
  return jsonb_build_object('new', new_present);
end $$;

-- ───────── Who may call what ─────────
do $$
declare f record;
begin
  for f in select p.oid::regprocedure sig, p.proname n from pg_proc p where p.pronamespace = 'public'::regnamespace
    and (p.proname like 'admin\_%' or p.proname in ('_today','_settings','_norm','_hash','_code','_need_admin','_recount','_alive','_mark','_vote','_redeem','_poll','_rewards','_who','_aim',
      'pulse','board','home','card','check_in','vote','redeem','pick_agent','headhunter','stream_overlay')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.n like 'admin\_%' then execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.n not like '\_%' then execute format('grant execute on function %s to anon, authenticated', f.sig);
    end if;
  end loop;
end $$;
