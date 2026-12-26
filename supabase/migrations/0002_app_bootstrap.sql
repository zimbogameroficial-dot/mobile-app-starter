-- VEKI app bootstrap: initialize each account and award XP safely.
-- Run after 0001_initial_schema.sql in Supabase SQL Editor.

create or replace function public.handle_new_veki_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;

  insert into public.user_progress (user_id, xp, level)
  values (new.id, 0, 1)
  on conflict (user_id) do nothing;

  insert into public.subscriptions (user_id, plan, status)
  values (new.id, 'free', 'inactive')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_veki on auth.users;
create trigger on_auth_user_created_veki
after insert on auth.users
for each row execute procedure public.handle_new_veki_user();

create or replace function public.complete_veki_habit(
  p_habit_id uuid,
  p_completed_on date default current_date
)
returns table (xp integer, level integer, awarded boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_category text;
  v_award integer;
  v_inserted integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select h.category into v_category
  from public.habits h
  where h.id = p_habit_id and h.user_id = v_user_id and h.is_active = true;

  if v_category is null then
    raise exception 'Habit not found';
  end if;

  v_award := case v_category
    when 'appearance' then 20
    when 'body' then 30
    else 20
  end;

  insert into public.habit_logs (user_id, habit_id, completed_on)
  values (v_user_id, p_habit_id, coalesce(p_completed_on, current_date))
  on conflict (habit_id, completed_on) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    insert into public.user_progress (user_id, xp, level, updated_at)
    values (v_user_id, v_award, 1, now())
    on conflict (user_id) do update
      set xp = public.user_progress.xp + excluded.xp,
          level = greatest(1, floor((public.user_progress.xp + excluded.xp)::numeric / 300)::integer + 1),
          updated_at = now();
  end if;

  return query
  select p.xp, p.level, (v_inserted > 0)
  from public.user_progress p
  where p.user_id = v_user_id;
end;
$$;

revoke all on function public.handle_new_veki_user() from public, anon, authenticated;
revoke all on function public.complete_veki_habit(uuid, date) from public, anon;
grant execute on function public.complete_veki_habit(uuid, date) to authenticated;
