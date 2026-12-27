create or replace function public.t07_observe(p_user uuid,p_action text,p_reason text default null) returns jsonb language plpgsql set search_path=pg_catalog as $$
declare o public.t07_observations%rowtype; d date := (now() at time zone 'Asia/Seoul')::date; n int; ids jsonb; planned int; entry jsonb;
begin
if p_action='start' then insert into public.t07_observations(user_id) values(p_user) on conflict do nothing; end if;
select * into o from public.t07_observations where user_id=p_user for update;
if not found then return null; end if;
n:=jsonb_array_length(o.days);
if p_action='day' then
if n>=5 or d<>o.start_date+n or (n>=2 and o.rule_change is null) then raise exception 'invalid day'; end if;
select coalesce(jsonb_agg(t.id order by t.id) filter(where t.status='completed'),'[]'::jsonb),count(*) into ids,planned from public.t07_tasks t join public.t07_plans p on p.id=t.plan_id and p.user_id=t.user_id where t.user_id=p_user and t.due_date=d and t.deleted_at is null and p.deleted_at is null;
entry:=jsonb_build_object('day',n+1,'date',d,'recorded_at',now(),'planned',planned,'completed',jsonb_array_length(ids),'task_ids',ids,'limit',case when n<2 then 5 else 3 end);
update public.t07_observations set days=days||jsonb_build_array(entry) where user_id=p_user returning * into o;
elsif p_action='change' then
if n<>2 or o.rule_change is not null or d>o.start_date+2 or length(trim(coalesce(p_reason,'')))<1 or length(p_reason)>2000 then raise exception 'invalid change'; end if;
update public.t07_observations set rule_change=jsonb_build_object('recorded_at',now(),'before',5,'after',3,'reason',p_reason,'references',o.days) where user_id=p_user returning * into o;
elsif p_action not in ('get','start') then raise exception 'invalid action'; end if;
return to_jsonb(o)-'user_id';
end $$;
revoke all on function public.t07_observe(uuid,text,text) from public,anon,authenticated;
grant execute on function public.t07_observe(uuid,text,text) to service_role;