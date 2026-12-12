-- Run after documind_schema.sql. Backend-only helpers (service role).

-- Atomically claim the oldest uploaded document (safe with several workers).
create or replace function public.claim_next_document()
returns setof public.documents language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from public.documents
   where status = 'uploaded' order by created_at
   for update skip locked limit 1;
  if v_id is null then return; end if;
  return query update public.documents
     set status = 'processing', error_message = null
   where id = v_id returning *;
end $$;

-- Put documents stuck in "processing" (crashed worker) back in the queue.
create or replace function public.requeue_stale_documents(p_minutes int default 15)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.documents set status = 'uploaded'
   where status = 'processing' and updated_at < now() - make_interval(mins => p_minutes);
  get diagnostics n = row_count;
  return n;
end $$;

-- Read an organization's AI key from Vault.
create or replace function public.get_ai_api_key(p_org uuid)
returns text language sql security definer set search_path = public, vault as $$
  select ds.decrypted_secret
  from public.ai_settings s join vault.decrypted_secrets ds on ds.id = s.api_key_secret_id
  where s.org_id = p_org;
$$;

revoke all on function public.claim_next_document()          from public, anon, authenticated;
revoke all on function public.requeue_stale_documents(int)   from public, anon, authenticated;
revoke all on function public.get_ai_api_key(uuid)           from public, anon, authenticated;
grant execute on function public.claim_next_document()        to service_role;
grant execute on function public.requeue_stale_documents(int) to service_role;
grant execute on function public.get_ai_api_key(uuid)         to service_role;
