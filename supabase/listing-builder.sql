-- Listing editor records are private; only the authenticated edge handler calls this worker.
create table if not exists fulfillment_private.listing_drafts (
 id uuid primary key, store_id uuid not null references public.stores(id),
 data jsonb not null default '{}'::jsonb, revision integer not null default 1,
 state text not null default 'draft', remote jsonb not null default '{}'::jsonb,
 locked_until timestamptz, updated_at timestamptz not null default now(),
 updated_by uuid not null references public.profiles(user_id)
);
alter table fulfillment_private.listing_drafts enable row level security;
revoke all on fulfillment_private.listing_drafts from public,anon,authenticated;
create index if not exists listing_drafts_store_updated on fulfillment_private.listing_drafts(store_id,updated_at desc);
alter table fulfillment_private.listing_drafts add column if not exists operation_id uuid;
create or replace function public.listing_builder_worker(action text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.profiles; target uuid; c fulfillment_private.ebay_connections;
 d fulfillment_private.listing_drafts; t jsonb; result jsonb;
begin
 select * into p from public.profiles where user_id=(payload->>'actor')::uuid and is_active and role in ('staff','admin');
 if not found then raise exception 'Active staff access required'; end if;
 target=coalesce((payload->>'store_id')::uuid,p.store_id);
 if target is null or (p.role<>'admin' and target is distinct from p.store_id) then raise exception 'Store access required'; end if;
 if action in ('context','token') then
   select * into c from fulfillment_private.ebay_connections where store_id=target;
   if not found then raise exception 'Connect this store to eBay first'; end if;
   select decrypted_secret::jsonb into t from vault.decrypted_secrets where id=c.token_secret_id;
   if action='context' then return jsonb_build_object('store_id',target,'username',c.username,'scopes',c.scopes,'tokens',t,'access_expires_at',c.access_expires_at); end if;
   perform vault.update_secret(c.token_secret_id,(t||(payload->'tokens'))::text);
   update fulfillment_private.ebay_connections set access_expires_at=now()+make_interval(secs=>(payload->'tokens'->>'expires_in')::integer) where store_id=target;
   return '{}';
 elsif action='list' then
   select coalesce(jsonb_agg(to_jsonb(x)),'[]') into result from (select id,data->>'title' as title,state,revision,updated_at,remote from fulfillment_private.listing_drafts where store_id=target order by updated_at desc limit 200) x;
   return jsonb_build_object('drafts',result,'store_id',target);
 elsif action='save' then
   if octet_length((payload->'data')::text)>500000 then raise exception 'Draft is too large'; end if;
   if coalesce((payload->>'revision')::integer,0)=0 then
     insert into fulfillment_private.listing_drafts(id,store_id,data,updated_by) values((payload->>'id')::uuid,target,payload->'data',p.user_id) returning * into d;
   else
     update fulfillment_private.listing_drafts set data=payload->'data',revision=revision+1,updated_at=now(),updated_by=p.user_id
     where id=(payload->>'id')::uuid and store_id=target and revision=(payload->>'revision')::integer and state<>'published' and (locked_until is null or locked_until<now()) returning * into d;
     if not found then raise exception 'Draft changed or publishing is in progress. Reload before saving'; end if;
   end if;
   return to_jsonb(d);
 end if;
 select * into d from fulfillment_private.listing_drafts where id=(payload->>'id')::uuid and store_id=target for update;
 if not found then raise exception 'Draft not found'; end if;
 if action='get' then return to_jsonb(d);
 elsif action='claim' then
   if d.state='published' then return to_jsonb(d); end if;
   if d.locked_until>now() then raise exception 'Publishing is already in progress'; end if;
   if d.revision<>(payload->>'revision')::integer then raise exception 'Draft changed. Reload before publishing'; end if;
   update fulfillment_private.listing_drafts set locked_until=now()+interval '5 minutes',operation_id=gen_random_uuid(),state='publishing' where id=d.id returning * into d;
 elsif action='finish' then
   if d.operation_id is distinct from (payload->>'operation_id')::uuid then raise exception 'A newer publish operation owns this draft'; end if;
   update fulfillment_private.listing_drafts set remote=payload->'remote',state=payload->>'state',locked_until=null,updated_at=now() where id=d.id returning * into d;
 else raise exception 'Unsupported listing operation'; end if;
 return to_jsonb(d);
end $$;
revoke all on function public.listing_builder_worker(text,jsonb) from public,anon,authenticated;
grant execute on function public.listing_builder_worker(text,jsonb) to service_role;
