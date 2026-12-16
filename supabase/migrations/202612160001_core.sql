create schema git404;
revoke all on schema git404 from public, anon, authenticated;

create table git404.repositories (
 id serial primary key,
 owner_id uuid not null references auth.users(id) on delete restrict,
 name text not null check(length(name) between 1 and 80),
 author text not null check(length(author) between 1 and 32),
 description text not null,
 language text not null,
 license text not null,
 origin int references git404.repositories on delete set null,
 created timestamptz not null default now(),
 updated timestamptz not null default now(),
 hidden boolean not null default false
);
create index repo_owner on git404.repositories(owner_id);
create index repo_origin on git404.repositories(origin);
create index repo_updated on git404.repositories(updated desc);
create index repo_language on git404.repositories(language);
create index repo_search on git404.repositories using gin(to_tsvector('simple',name||' '||description||' '||author||' '||language));
create table git404.repository_tags(
 repo int references git404.repositories on delete cascade,
 tag text check(tag ~ '^[a-z0-9][a-z0-9_.-]{0,29}$'),
 primary key(repo,tag)
);
create index tags_by_name on git404.repository_tags(tag);
create table git404.recovery_keys(
 repo int primary key references git404.repositories on delete cascade,
 digest text not null check(length(digest)=64),
 updated timestamptz not null default now()
);
create table git404.objects(
 hash text primary key check(hash ~ '^[0-9a-f]{64}$'),
 bytes int not null check(bytes>=0),
 created timestamptz not null default now()
);
create table git404.staging(
 actor uuid references auth.users on delete cascade,
 hash text references git404.objects on delete cascade,
 expires timestamptz not null default now()+interval '2 hours',
 path text not null, primary key(actor,hash,path)
);
create table git404.commits(
 id uuid primary key default gen_random_uuid(),
 parent uuid references git404.commits on delete restrict,
 message text not null check(length(message) between 1 and 150),
 details text not null,
 author text not null check(length(author) between 1 and 32),
 created timestamptz not null default now()
);
create index commits_parent on git404.commits(parent);
create table git404.files(
 snapshot uuid references git404.commits on delete cascade,
 path text check(length(path) between 1 and 240),
 hash text not null references git404.objects on delete restrict,
 changed uuid not null references git404.commits on delete no action deferrable initially deferred,
 primary key(snapshot,path)
);
create index files_by_hash on git404.files(hash);
create index files_changed on git404.files(changed);
create table git404.branches(
 repo int references git404.repositories on delete cascade,
 name text check(length(name) between 1 and 64),
 head uuid not null references git404.commits on delete restrict,
 created timestamptz not null default now(),
 primary key(repo,name)
);
create index branches_head on git404.branches(head);
create table git404.stars(
 repo int references git404.repositories on delete cascade,
 actor uuid references auth.users on delete cascade,
 created timestamptz not null default now(),
 primary key(repo,actor)
);
create index stars_actor on git404.stars(actor);
create table git404.discussions(
 id serial primary key,
 repo int not null references git404.repositories on delete cascade,
 title text not null check(length(title) between 1 and 150),
 hidden boolean not null default false,
 created timestamptz not null default now(),
 updated timestamptz not null default now()
);
create index threads_repo on git404.discussions(repo,updated desc);
create table git404.comments(
 id serial primary key,
 thread int not null references git404.discussions on delete cascade,
 actor uuid references auth.users on delete set null,
 author text not null check(length(author) between 1 and 32),
 body text not null check(length(body)>0),
 hidden boolean not null default false,
 created timestamptz not null default now()
);
create index replies on git404.comments(thread,id);
create index comment_actor on git404.comments(actor);
create index comment_search on git404.comments using gin(to_tsvector('simple',body));
create table git404.limits(
 bucket text primary key,
 hits int not null,
 expires timestamptz not null
);
create table git404.reports(
 id serial primary key,
 actor uuid references auth.users on delete set null,
 repo int references git404.repositories on delete set null,
 kind text not null check(kind in ('repository','file','discussion','comment')),
 target text not null,
 category text not null,
 reason text not null,
 created timestamptz not null default now(),
 resolved boolean not null default false
);
create unique index duplicate_report on git404.reports(actor,repo,kind,target) where not resolved;
create table git404.moderation_actions(
 id serial primary key, report int not null references git404.reports,
 admin_name text not null default session_user, action text not null,
 created timestamptz not null default now()
);
-- Only the trusted server database role can access these tables.
do $$
declare t text;
begin
 for t in select tablename from pg_tables where schemaname='git404' loop
  execute format('alter table git404.%I enable row level security',t);
  execute format('create policy deny_clients on git404.%I as restrictive for all to anon,authenticated using(false) with check(false)',t);
 end loop;
end $$;
revoke all on all tables in schema git404 from anon,authenticated,public;
revoke all on all sequences in schema git404 from anon,authenticated,public;
