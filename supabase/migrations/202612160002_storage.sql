insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('git404','git404',false,2097152,array['application/octet-stream']);
create policy git404_private on storage.objects as restrictive for all to anon, authenticated
using(bucket_id<>'git404') with check(bucket_id<>'git404');
