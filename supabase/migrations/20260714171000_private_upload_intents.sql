begin;

update storage.buckets
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = array[
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/png',
      'image/jpeg'
    ]
where id = 'user-documents-quarantine';

create table public.document_upload_intents (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null default 'user-documents-quarantine'
    check (bucket = 'user-documents-quarantine'),
  storage_path text not null unique check (char_length(storage_path) between 40 and 180),
  content_type text not null check (content_type in (
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/png',
    'image/jpeg'
  )),
  byte_length bigint not null check (byte_length between 1 and 10485760),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (expires_at > created_at and expires_at <= created_at + interval '2 hours')
);

create index document_upload_intents_user_created_idx
  on public.document_upload_intents (user_id, created_at desc);

alter table public.document_upload_intents enable row level security;
revoke all on public.document_upload_intents from public, anon, authenticated;
grant select on public.document_upload_intents to authenticated;

create policy document_upload_intents_own_read
on public.document_upload_intents
for select
to authenticated
using (user_id = (select auth.uid()));

create or replace function public.reserve_document_upload_intent(
  p_intent_id uuid,
  p_storage_path text,
  p_content_type text,
  p_byte_length bigint
)
returns void
language plpgsql
security definer
set search_path = ''
set row_security = 'off'
as $$
declare
  v_user_id uuid := auth.uid();
  v_extension text;
  v_now timestamptz := clock_timestamp();
  v_recent_count integer;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'authentication required';
  end if;

  if p_byte_length is null or p_byte_length < 1 or p_byte_length > 10485760 then
    raise exception using errcode = '22023', message = 'invalid upload size';
  end if;

  v_extension := case p_content_type
    when 'application/pdf' then 'pdf'
    when 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' then 'docx'
    when 'image/png' then 'png'
    when 'image/jpeg' then 'jpg'
    else null
  end;
  if v_extension is null then
    raise exception using errcode = '22023', message = 'invalid upload content type';
  end if;

  if p_storage_path is distinct from
    format('%s/%s.%s', v_user_id::text, p_intent_id::text, v_extension) then
    raise exception using errcode = '22023', message = 'invalid upload path';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('document-upload-intent:' || v_user_id::text, 0)
  );

  select count(*)
  into v_recent_count
  from public.document_upload_intents
  where user_id = v_user_id
    and created_at > v_now - interval '1 hour';

  if v_recent_count >= 10 then
    raise exception using errcode = 'P0001', message = 'upload intent rate limit exceeded';
  end if;

  insert into public.document_upload_intents (
    id,
    user_id,
    storage_path,
    content_type,
    byte_length,
    created_at,
    expires_at
  ) values (
    p_intent_id,
    v_user_id,
    p_storage_path,
    p_content_type,
    p_byte_length,
    v_now,
    v_now + interval '2 hours'
  );
end;
$$;

revoke execute on function public.reserve_document_upload_intent(uuid, text, text, bigint)
  from public, anon;
grant execute on function public.reserve_document_upload_intent(uuid, text, text, bigint)
  to authenticated;

drop policy if exists quarantine_owner_insert on storage.objects;
create policy quarantine_owner_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'user-documents-quarantine'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.document_upload_intents intent
    where intent.user_id = (select auth.uid())
      and intent.bucket = bucket_id
      and intent.storage_path = name
      and intent.expires_at > now()
  )
);

commit;
