-- Optional local seed. Run once after migrations in a disposable development project
-- with at least one existing anonymous test identity. No fabricated metrics.
do $$
declare uid uuid; rid int; version uuid;
begin
 select id into uid from auth.users where is_anonymous order by created_at desc limit 1;
 if uid is null then raise exception 'Create a local test identity first'; end if;
 insert into git404.repositories(owner_id,name,author,description,language,license)
 values(uid,'playground','Anonymous','An empty development sandbox.','TypeScript','None') returning id into rid;
 insert into git404.commits(message,details,author) values('Initial commit','','Anonymous') returning id into version;
 insert into git404.branches(repo,name,head) values(rid,'main',version);
end $$;
