-- Best speeds of everyone, only used to work out ranks. Nobody can read this table directly.
create table public.bests (
  user_id uuid not null references auth.users (id) on delete cascade,
  run text not null, -- topic and seconds, such as words:time:60
  speed smallint not null check (speed between 1 and 300),
  primary key (user_id, run)
);
create index bests_by_speed on public.bests (run, speed);

alter table public.bests enable row level security;
revoke all on public.bests from anon, authenticated;

-- Copies the 15 and 60 second bests out of saved progress. Values that make no sense are left out.
create function public.copy_bests() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.bests where user_id = new.user_id;
  if jsonb_typeof(new.data -> 'bests') = 'object' then
    insert into public.bests (user_id, run, speed)
    select new.user_id, entry.key, (entry.value ->> 'speed')::numeric::smallint
    from jsonb_each(new.data -> 'bests') as entry
    where entry.key ~ '^[a-z-]{2,20}:time:(15|60)$'
      and case
        when jsonb_typeof(entry.value -> 'speed') = 'number'
          and jsonb_typeof(entry.value -> 'accuracy') = 'number'
        then (entry.value ->> 'speed')::numeric between 1 and 300
          and (entry.value ->> 'accuracy')::numeric between 75 and 100
        else false
      end
    limit 60;
  end if;
  return new;
end;
$$;
revoke all on function public.copy_bests() from public, anon, authenticated;

create trigger copy_bests after insert or update of data on public.progress
  for each row execute function public.copy_bests();

-- The caller's place for each of their bests, and how many people have one.
create function public.my_ranks() returns table (run text, place bigint, players bigint)
  language sql stable security definer set search_path = ''
as $$
  select mine.run,
    (select count(*) + 1 from public.bests other
      where other.run = mine.run and other.speed > mine.speed),
    (select count(*) from public.bests other where other.run = mine.run)
  from public.bests mine
  where mine.user_id = (select auth.uid());
$$;
revoke all on function public.my_ranks() from public, anon;
grant execute on function public.my_ranks() to authenticated;
