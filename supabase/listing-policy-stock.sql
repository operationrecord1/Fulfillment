-- Active Listings and stock buckets. Apply after listing-event-reconciliation.sql.
-- Keep enforcement separate from stock, marketplace lifecycle and supplier links.
create table if not exists fulfillment_private.ebay_listing_holds (
  store_id uuid not null references public.stores(id) on delete cascade,
  item_id text not null check (item_id ~ '^[0-9]{1,24}$'),
  disposition text check (disposition in ('Removed','Hidden')),
  reason text check (length(reason) between 1 and 180),
  source text not null check (source in ('seller_hub','get_item','selling_feed','seller_events')),
  confirmed_at timestamptz not null,
  checked_at timestamptz,
  last_check text check (last_check in ('active','get_item','seller_events','unknown','selling_feed')),
  primary key(store_id,item_id)
);
alter table fulfillment_private.ebay_listing_holds enable row level security;
revoke all on fulfillment_private.ebay_listing_holds from public,anon,authenticated;

-- Count products once, even for a mix of available and sold-out variations.
-- Leave unknown inventory out of Out of Stock. A hold always takes precedence.
create or replace function fulfillment_private.listing_stock_group(item jsonb,held boolean)
returns text language plpgsql immutable set search_path='' as $$
declare
  qty text := item#>>'{listing,listingTerms,totalQuantityAvailable}';
  v jsonb;
  units text;
  complete boolean:=true;
  by_variant boolean:=jsonb_typeof(item->'variants')='array' and item->'variants' <> '[]'::jsonb;
begin
  if held then return 'ON_HOLD'; end if;
  if by_variant then
    for v in select value from jsonb_array_elements(item->'variants') loop
      units:=v->>'available';
      if coalesce(units,'') !~ '^[0-9]+$' then complete:=false;
      elsif units::numeric > 0 then return 'IN_STOCK'; end if;
    end loop;
    if complete then return 'OUT_OF_STOCK'; end if;
  end if;
  if qty ~ '^[0-9]+$' then return case when qty::numeric > 0 then 'IN_STOCK' else 'OUT_OF_STOCK' end; end if;
  if not coalesce(by_variant,false) and jsonb_typeof(item#>'{listing,items}')='array' and item#>'{listing,items}' <> '[]'::jsonb then
    for v in select value from jsonb_array_elements(item#>'{listing,items}') loop
      units:=v#>>'{itemTerms,availability,quantityAvailable}';
      if coalesce(units,'') !~ '^[0-9]+$' then complete:=false;
      elsif units::numeric > 0 then return 'IN_STOCK'; end if;
    end loop;
    if complete then return 'OUT_OF_STOCK'; end if;
  end if;
  return 'UNKNOWN';
end $$;
revoke all on function fulfillment_private.listing_stock_group(jsonb,boolean) from public,anon,authenticated;

-- Called exclusively from the existing, authorized workspace RPC. Perform the
-- search and the counts against the same snapshot, before paging and enrichment.
create or replace function fulfillment_private.active_listing_page(
  target uuid, search_text text, bucket text, page_no int, per_page int
) returns jsonb language sql stable set search_path='' as $$
with matched as materialized (
  select r.external_id, r.data#>>'{listing,listingTerms,lifecycleTerms,startAt}' as created,
    fulfillment_private.listing_stock_group(r.data,h.item_id is not null) as availability,
    nullif(btrim(sp.asin),'') is null as untracked
  from fulfillment_private.ebay_records r
  left join fulfillment_private.ebay_listing_holds h on h.store_id=r.store_id and h.item_id=r.external_id
  left join fulfillment_private.ebay_supplier_products sp on sp.store_id=r.store_id and sp.item_id=r.external_id
  where r.store_id=target and r.resource='listings'
    and r.data->>'catalog_present' is distinct from 'false'
    and r.data#>>'{listing,listingTerms,lifecycleTerms,listingStatus}'='ACTIVE'
    and (search_text='' or r.external_id ilike '%'||search_text||'%'
      or r.data#>>'{listing,sellerProduct,title}' ilike '%'||search_text||'%'
      or r.data#>>'{listing,items,0,sku}' ilike '%'||search_text||'%'
      or sp.asin ilike '%'||search_text||'%'
      or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(r.data->'variants')='array' then r.data->'variants' else '[]'::jsonb end) v where v->>'sku' ilike '%'||search_text||'%'))
), filtered as materialized (
  select * from matched where bucket='STOCK_ALL' or bucket=availability or (bucket='UNTRACKED' and untracked)
), paged as (
  select * from filtered order by created desc nulls last,external_id desc
  limit per_page offset (page_no::bigint-1)*per_page
), sales as (
  select li->>'legacyItemId' item_id,max(o.data->>'creationDate') last_sold_at
  from fulfillment_private.ebay_records o cross join lateral jsonb_array_elements(o.data->'lineItems') li
  where o.store_id=target and o.resource='orders' and li->>'legacyItemId' in (select external_id from paged)
  group by 1
)
select jsonb_build_object(
  'total',(select count(*) from filtered),
  'counts',(select jsonb_build_object(
    'ACTIVE',count(*),'IN_STOCK',count(*) filter(where availability='IN_STOCK'),
    'OUT_OF_STOCK',count(*) filter(where availability='OUT_OF_STOCK'),
    'ON_HOLD',count(*) filter(where availability='ON_HOLD'),
    'UNKNOWN',count(*) filter(where availability='UNKNOWN'),
    'UNTRACKED',count(*) filter(where untracked)) from matched),
  'rows',coalesce((select jsonb_agg(jsonb_build_object(
     'id',p.external_id,'data',r.data,'updated_at',r.updated_at,'workspace_rows','[]'::jsonb,
     'image',r.data#>>'{listing,sellerProduct,images,0,ebayImageUrl}',
     'availability',p.availability,
     'policy_hold',case when h.item_id is not null then jsonb_build_object(
       'disposition',h.disposition,'reason',h.reason,'confirmed_at',h.confirmed_at,'source',h.source,'checked_at',h.checked_at,'last_check',h.last_check) end,
     'supplier',case when sp.item_id is not null then jsonb_build_object('asin',sp.asin,'buy_price',sp.buy_price,'updated_at',sp.updated_at) end,
     'last_sold_at',s.last_sold_at,'traffic',t.data
   ) order by p.created desc nulls last,p.external_id desc)
   from paged p join fulfillment_private.ebay_records r on r.store_id=target and r.resource='listings' and r.external_id=p.external_id
   left join fulfillment_private.ebay_listing_holds h on h.store_id=target and h.item_id=p.external_id
   left join fulfillment_private.ebay_supplier_products sp on sp.store_id=target and sp.item_id=p.external_id
   left join fulfillment_private.ebay_records t on t.store_id=target and t.resource='listing_traffic' and t.external_id=p.external_id
   left join sales s on s.item_id=p.external_id),'[]'::jsonb),
  'sync',(select jsonb_build_object('last_success',last_success,'error',last_error,'running',coalesce(lease_until>now(),false) or reset_requested or cursor<>'{}'::jsonb,'requested_at',requested_at) from fulfillment_private.ebay_sync_jobs where store_id=target and resource='listings'),
 'analytics_sync',(select jsonb_build_object('last_success',last_success,'error',last_error) from fulfillment_private.ebay_sync_jobs where store_id=target and resource='listing_traffic'),
 'events',jsonb_build_object('enabled',(select count(*)=4 from fulfillment_private.ebay_notification_subscriptions where store_id=target and status='ENABLED' and topic in ('LISTING','ORDER_CONFIRMATION','ITEM_MARKED_SHIPPED','ORDER_CANCELLATION_ACTIVITY')),'pending',(select count(*) from fulfillment_private.ebay_notification_inbox where store_id=target and disposition='pending'),'last_received',(select max(received_at) from fulfillment_private.ebay_notification_inbox where store_id=target),'last_processed',(select max(processed_at) from fulfillment_private.ebay_notification_inbox where store_id=target)),
 'seller',(select username from fulfillment_private.ebay_connections where store_id=target),'store',(select name from public.stores where id=target))
$$;
revoke all on function fulfillment_private.active_listing_page(uuid,text,text,int,int) from public,anon,authenticated;

-- Only a complete, count-validated scan may publish policy changes. A missing
-- title, no stock, a generic error and the disappearance of an item are not
-- policy evidence. Absent catalog items fall outside active_listing_page.
create or replace function fulfillment_private.apply_listing_policy(
  target_store uuid, scan_key text, probes jsonb
) returns void language plpgsql set search_path='' as $$
declare scan_time timestamptz:=scan_key::timestamptz;
begin
  -- Avoid replacing a useful title with the item ID returned for a held item.
  update fulfillment_private.ebay_listing_stage s
    set data=jsonb_set(s.data,'{listing,sellerProduct,title}',r.data#>'{listing,sellerProduct,title}')
    from fulfillment_private.ebay_records r
    where s.store_id=target_store and s.scan_id=scan_key
      and s.data#>>'{listing,sellerProduct,title}'=s.external_id
      and s.data->>'policySignal'='selling_feed'
      and r.store_id=s.store_id and r.external_id=s.external_id and r.resource='listings'
      and nullif(r.data#>>'{listing,sellerProduct,title}','') is not null;

  -- A corroborating policy signal in the same catalog takes precedence.
  -- Never clear a manually verified Seller Hub hold solely from a normal
  -- title in the bulk feed. Some stores receive normal titles while held.
  delete from fulfillment_private.ebay_listing_holds h
    using fulfillment_private.ebay_listing_stage s
    where h.store_id=target_store and s.store_id=target_store and s.scan_id=scan_key
      and s.external_id=h.item_id and s.data->>'policySignal' is null
      and h.confirmed_at<=scan_time
      and (probes->>h.item_id='explicit_clear'
        or (probes->>h.item_id='active' and h.source<>'seller_hub'));

  update fulfillment_private.ebay_listing_holds h set checked_at=scan_time,
    last_check=case when probes->>h.item_id in ('active','get_item','seller_events') then probes->>h.item_id else 'unknown' end
    where h.store_id=target_store and probes ? h.item_id and h.confirmed_at<=scan_time;

  insert into fulfillment_private.ebay_listing_holds as old_hold
    (store_id,item_id,source,confirmed_at,checked_at)
    select target_store,s.external_id,
      case when probes->>s.external_id='get_item' then 'get_item'
           when s.data->>'policySignal'='selling_feed' then 'selling_feed'
           else 'seller_events' end,scan_time,scan_time
    from fulfillment_private.ebay_listing_stage s
    where s.store_id=target_store and s.scan_id=scan_key
      and (s.data->>'policySignal'='selling_feed' or probes->>s.external_id in ('get_item','seller_events'))
    on conflict(store_id,item_id) do update
      set source=excluded.source,confirmed_at=excluded.confirmed_at,checked_at=excluded.checked_at,last_check=excluded.source
      where old_hold.confirmed_at<=excluded.confirmed_at;
end $$;
revoke all on function fulfillment_private.apply_listing_policy(uuid,text,jsonb) from public,anon,authenticated;

-- Keep all other workspace and worker branches byte-for-byte, including the
-- existing store guard, lease check and grants. Fail closed on source drift.
do $patch$
declare
  page_src text:=pg_get_functiondef('public.ebay_workspace_page(uuid,text,text,text,integer,integer)'::regprocedure);
  worker_src text:=pg_get_functiondef('public.ebay_sync_worker(text,jsonb)'::regprocedure);
  page_anchor text:=$a$ if kind not in ('orders','listings') then raise exception 'Unsupported page'; end if;$a$;
  policy_anchor text:=$a$   'image_ids',case when j.resource='orders'$a$;
  completion_anchor text:=$a$   insert into fulfillment_private.ebay_records(store_id,resource,external_id,data) select store_id,'listings',external_id,data from fulfillment_private.ebay_listing_stage$a$;
begin
  if strpos(page_src,'fulfillment_private.active_listing_page(')=0 then
    if md5(page_src)<>'41f2de095a1a4d0b41e67a0fda1632c5' or strpos(page_src,page_anchor)=0 then
      raise exception 'Workspace RPC changed. Review the listing hook before applying.';
    end if;
    execute replace(page_src,page_anchor,page_anchor||$added$
 if kind='listings' and status_filter in ('STOCK_ALL','IN_STOCK','OUT_OF_STOCK','ON_HOLD','UNTRACKED') then
   return fulfillment_private.active_listing_page(target,left(trim(coalesce(query_text,'')),160),status_filter,n,size);
 end if;$added$);
  end if;
  if strpos(worker_src,'fulfillment_private.apply_listing_policy(')=0 then
    if md5(worker_src)<>'ecc3cf89591df61bd08c9c7432901109' or strpos(worker_src,policy_anchor)=0 or strpos(worker_src,completion_anchor)=0 then
      raise exception 'Sync worker changed. Review the listing hooks before applying.';
    end if;
    worker_src:=replace(worker_src,policy_anchor,$added$   'policy_checks',case when j.resource='listings' and (j.cursor->>'page') is null then
     coalesce((select jsonb_agg(item_id order by checked_at nulls first,item_id) from (
       select h.item_id,h.checked_at from fulfillment_private.ebay_listing_holds h
       join fulfillment_private.ebay_records r on r.store_id=h.store_id and r.resource='listings' and r.external_id=h.item_id
       where h.store_id=j.store_id and r.data->>'catalog_present' is distinct from 'false'
         and r.data#>>'{listing,listingTerms,lifecycleTerms,listingStatus}'='ACTIVE'
         and (h.checked_at is null or h.checked_at<now()-interval '25 minutes')
       order by h.checked_at nulls first,h.item_id limit 12
     ) due),'[]'::jsonb) end,
$added$||policy_anchor);
    execute replace(worker_src,completion_anchor,$added$   perform fulfillment_private.apply_listing_policy(target,payload#>>'{snapshot,id}',coalesce(payload->'policy_probes','{}'::jsonb));
$added$||completion_anchor);
  end if;
end $patch$;
