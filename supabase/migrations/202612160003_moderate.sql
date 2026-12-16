-- Operator-only, invoked from an authenticated SQL console. No Data API grants.
create function git404.moderate(report_id int, decision text)
returns void language plpgsql security invoker set search_path=pg_catalog,git404 as $$
declare
 item reports%rowtype;
begin
 select * into strict item from reports where id=report_id and not resolved for update;
 if decision not in ('hide','remove','resolve') or decision is null then
  raise exception 'Invalid decision';
 end if;
 if decision<>'resolve' then
  if item.kind in ('repository','file') then
   -- Immutable history cannot be selectively redacted. Quarantine the full repository.
   if decision='hide' then update repositories set hidden=true where id=item.repo;
   else delete from repositories where id=item.repo;
   end if;
  elsif item.kind='discussion' then
   if decision='hide' then update discussions set hidden=true where id=item.target::int and repo=item.repo;
   else delete from discussions where id=item.target::int and repo=item.repo;
   end if;
  else
   if decision='hide' then update comments set hidden=true where id=item.target::int;
   else delete from comments where id=item.target::int;
   end if;
  end if;
 end if;
 update reports set resolved=true where id=item.id;
 insert into moderation_actions(report,action) values(item.id,decision);
end $$;
revoke all on function git404.moderate(int,text) from public,anon,authenticated;
