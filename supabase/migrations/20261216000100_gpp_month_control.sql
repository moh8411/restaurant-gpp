-- GPP V4, run once on a staging copy first. No historic rows are rewritten.
-- Lock service dates for attendance, supplier bills and food consumption.
create table public.gpp_month_control (
  month_start date primary key check (extract(day from month_start)=1),
  locked boolean not null,
  reason text not null,
  actor uuid not null,
  changed_at timestamptz not null default now()
);
create table public.gpp_change_history (
  id bigint generated always as identity primary key,
  actor uuid,
  staff text,
  changed_at timestamptz not null default clock_timestamp(),
  service_date date not null,
  entity text not null,
  operation text not null,
  before_data jsonb,
  after_data jsonb
);
create index gpp_change_dates on public.gpp_change_history(service_date,changed_at desc);
create index gpp_change_recent on public.gpp_change_history(changed_at desc);
alter table public.gpp_month_control enable row level security;
alter table public.gpp_change_history enable row level security;
revoke all on public.gpp_month_control, public.gpp_change_history from public, anon, authenticated;
grant select on public.gpp_month_control, public.gpp_change_history to authenticated;
create policy gpp_control_read on public.gpp_month_control for select to authenticated
  using (exists(select 1 from public.profiles where id=auth.uid() and is_active and role='super_admin'));
create policy gpp_history_read on public.gpp_change_history for select to authenticated
  using (exists(select 1 from public.profiles where id=auth.uid() and is_active and role='super_admin'));

create function public.gpp_change_month(p_month date, p_locked boolean, p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  uid uuid := auth.uid();
  staff_name text;
  prior public.gpp_month_control;
  updated public.gpp_month_control;
begin
  select username into staff_name from public.profiles where id=uid and is_active and role='super_admin';
  if not found then raise exception 'Super Admin access required'; end if;
  if p_month is null or p_month<date '2000-01-01' or p_month>=date '2101-01-01'
    or extract(day from p_month)<>1 or p_locked is null then raise exception 'Invalid month'; end if;
  if nullif(btrim(p_reason),'') is null or length(p_reason)>300 then raise exception 'Enter a reason (1–300 characters)'; end if;
  perform pg_advisory_xact_lock(47004, p_month-date '2000-01-01');
  select * into prior from public.gpp_month_control where month_start=p_month;
  if coalesce(prior.locked,false)=p_locked then raise exception 'Month status changed. Refresh the page.'; end if;
  insert into public.gpp_month_control (month_start,locked,reason,actor)
    values(p_month,p_locked,btrim(p_reason),uid)
    on conflict (month_start) do update set locked=p_locked,reason=btrim(p_reason),actor=uid,changed_at=clock_timestamp()
    returning * into updated;
  insert into public.gpp_change_history (actor,staff,service_date,entity,operation,before_data,after_data)
    values(uid,staff_name,p_month,'month',case when p_locked then 'CLOSE' else 'REOPEN' end,
      case when prior.month_start is not null then to_jsonb(prior) end,to_jsonb(updated));
  return true;
end;
$$;
revoke all on function public.gpp_change_month(date,boolean,text) from public,anon,authenticated;
grant execute on function public.gpp_change_month(date,boolean,text) to authenticated;

-- Check both dates when moving an entry. Child rows use the parent service date.
create function public.gpp_track_entry() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  old_json jsonb;
  new_json jsonb;
  doc jsonb;
  d date;
  service_day date;
  first_day date;
  uid uuid := auth.uid();
begin
  if tg_op <> 'INSERT' then old_json:=to_jsonb(old); end if;
  if tg_op <> 'DELETE' then new_json:=to_jsonb(new); end if;
  foreach doc in array array[old_json,new_json] loop
    if doc is null then continue; end if;
    case tg_table_name
      when 'gpp_attendance_group_counts' then d:=(doc->>'attendance_date')::date;
      when 'purchase_bills' then d:=(doc->>'bill_date')::date;
      when 'consumption_records' then d:=(doc->>'consumption_date')::date;
      when 'purchase_items' then
        select bill_date into d from public.purchase_bills where id=(doc->>'bill_id')::uuid for share;
      when 'consumption_items' then
        select consumption_date into d from public.consumption_records where id=(doc->>'consumption_id')::uuid for share;
      else raise exception 'Unsupported GPP table';
    end case;
    -- A cascaded delete is guarded and recorded by its own parent trigger.
    if d is null and tg_op='DELETE' and pg_trigger_depth()>1 then return old; end if;
    if d is null then raise exception 'No service date for record'; end if;
    service_day:=d;
    first_day:=date_trunc('month',d)::date;
    perform pg_advisory_xact_lock_shared(47004, first_day-date '2000-01-01');
    if exists(select 1 from public.gpp_month_control where month_start=first_day and locked) then
      raise exception 'Month % is closed. A Super Admin must reopen it first.',to_char(first_day,'YYYY-MM');
    end if;
  end loop;
  if old_json is distinct from new_json then
    insert into public.gpp_change_history(actor,staff,service_date,entity,operation,before_data,after_data)
      values(uid,(select username from public.profiles where id=uid),service_day,tg_table_name,tg_op,old_json,new_json);
  end if;
  return null;
end;
$$;
revoke all on function public.gpp_track_entry() from public,anon,authenticated;
create trigger gpp_v4_counts after insert or update or delete on public.gpp_attendance_group_counts
  for each row execute function public.gpp_track_entry();
create trigger gpp_v4_bills after insert or update or delete on public.purchase_bills
  for each row execute function public.gpp_track_entry();
create trigger gpp_v4_lines after insert or update or delete on public.purchase_items
  for each row execute function public.gpp_track_entry();
create trigger gpp_v4_meals after insert or update or delete on public.consumption_records
  for each row execute function public.gpp_track_entry();
create trigger gpp_v4_usage after insert or update or delete on public.consumption_items
  for each row execute function public.gpp_track_entry();
