-- Enforce at most 100 distinct participants for one game day and round.
-- Existing historical rows are not changed. The event-row lock serializes concurrent writes.
begin;

create or replace function public.enforce_bingo_participant_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_count integer := 0;
  v_existing_result uuid;
begin
  perform 1 from public.events where id = new.event_id for update;
  if not found then
    raise exception 'Event not found';
  end if;

  -- An upsert first fires INSERT, then UPDATE. Let the UPDATE trigger evaluate
  -- the final row so replacing an existing source_result_id is not double-counted.
  if tg_op = 'INSERT' and new.source_result_id is not null then
    select id into v_existing_result
      from public.bingo_results
     where event_id = new.event_id and source_result_id = new.source_result_id;
    if v_existing_result is not null then
      return new;
    end if;
  end if;

  if tg_op = 'UPDATE' then
    select count(distinct participant_id) into v_count
      from public.bingo_results
     where event_id = new.event_id
       and session_key = new.session_key
       and round_id = new.round_id
       and id <> old.id
       and participant_id <> new.participant_id;
  else
    select count(distinct participant_id) into v_count
      from public.bingo_results
     where event_id = new.event_id
       and session_key = new.session_key
       and round_id = new.round_id
       and participant_id <> new.participant_id;
  end if;

  if v_count >= 100 then
    raise exception using
      errcode = '23514',
      message = 'MAX_100_PARTICIPANTS_PER_ROUND: a round and game day may contain at most 100 distinct participants';
  end if;
  return new;
end;
$$;

drop trigger if exists bingo_results_limit_participants_per_round on public.bingo_results;
create trigger bingo_results_limit_participants_per_round
before insert or update on public.bingo_results
for each row execute function public.enforce_bingo_participant_limit();

commit;
