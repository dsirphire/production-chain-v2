begin;
alter table public.batches add column if not exists finished_at timestamptz;
alter table public.batches add column if not exists finished_by int references public.app_users(id);

create or replace function public.active_batches_admin(p_token uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform _require(p_token, array['admin']);
  return coalesce((select json_agg(x order by x.id desc) from (
    select b.id, b.code, b.created_at, count(bo.order_id) as total,
      count(bo.order_id) filter (where not o.done) as pending
    from batches b left join batch_orders bo on bo.batch_id=b.id
    left join orders o on o.id=bo.order_id
    where b.finished_at is null group by b.id) x), '[]'::json);
end $$;

create or replace function public.finish_batch(p_token uuid, p_code text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u app_users; b batches; n int;
begin
  u := _require(p_token, array['admin']);
  select * into b from batches where code=upper(trim(p_code)) for update;
  if b.id is null then raise exception 'Batch nahi mila'; end if;
  if b.finished_at is not null then return json_build_object('finished',true); end if;
  select count(*) into n from batch_orders bo join orders o on o.id=bo.order_id where bo.batch_id=b.id and not o.done;
  update batches set finished_at=now(), finished_by=u.id where id=b.id;
  insert into remarks(batch_id,user_id,stage_id,text) values(b.id,u.id,u.stage_id,'Admin ne batch finish kiya. Unfinished orders: '||n||'. Orders ka stage nahi badla.');
  return json_build_object('finished',true,'pending',n);
end $$;

-- Preserve the installed RPC implementations (including any newer live version).
do $$ begin
  if to_regprocedure('public._pre_finish_batch_open(uuid,text)') is null then
    alter function public.batch_open(uuid,text) rename to _pre_finish_batch_open;
    alter function public.batch_scan(uuid,text,text) rename to _pre_finish_batch_scan;
    alter function public.batch_receive_all(uuid,text) rename to _pre_finish_batch_receive_all;
  end if;
end $$;
create or replace function public._assert_batch_active(p_code text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare b batches;
begin
  select * into b from batches where code=upper(trim(p_code)) for update;
  if b.id is null then raise exception 'Batch nahi mila'; end if;
  if b.finished_at is not null then raise exception 'Ye batch finish ho chuka hai'; end if;
end $$;
create or replace function public.batch_open(p_token uuid,p_code text) returns json
language plpgsql security definer set search_path = public, extensions as $$
begin perform _auth(p_token); perform _assert_batch_active(p_code); return _pre_finish_batch_open(p_token,p_code); end $$;
create or replace function public.batch_scan(p_token uuid,p_batch_code text,p_code text) returns json
language plpgsql security definer set search_path = public, extensions as $$
begin perform _auth(p_token); perform _assert_batch_active(p_batch_code); return _pre_finish_batch_scan(p_token,p_batch_code,p_code); end $$;
create or replace function public.batch_receive_all(p_token uuid,p_batch_code text) returns json
language plpgsql security definer set search_path = public, extensions as $$
begin perform _auth(p_token); perform _assert_batch_active(p_batch_code); return _pre_finish_batch_receive_all(p_token,p_batch_code); end $$;

create or replace function public.complete_tracker_reset(p_token uuid,p_confirm text) returns json
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform _require(p_token,array['admin']);
  if p_confirm is distinct from 'RESET ALL' then raise exception 'Confirmation incorrect'; end if;
  -- No CASCADE: unexpected dependent tables cause a safe rollback.
  truncate table public.remarks,public.flags,public.events,public.batch_orders,public.batches,public.orders,public.sessions;
  return json_build_object('reset',true);
end $$;
revoke execute on function public._assert_batch_active(text),public._pre_finish_batch_open(uuid,text),public._pre_finish_batch_scan(uuid,text,text),public._pre_finish_batch_receive_all(uuid,text) from public,anon,authenticated;
revoke execute on function public.active_batches_admin(uuid),public.finish_batch(uuid,text),public.complete_tracker_reset(uuid,text),public.batch_open(uuid,text),public.batch_scan(uuid,text,text),public.batch_receive_all(uuid,text) from public,anon,authenticated;
grant execute on function public.active_batches_admin(uuid),public.finish_batch(uuid,text),public.complete_tracker_reset(uuid,text),public.batch_open(uuid,text),public.batch_scan(uuid,text,text),public.batch_receive_all(uuid,text) to anon,authenticated;
commit;
