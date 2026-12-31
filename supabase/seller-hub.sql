-- The listing goal belongs to the Sourcefy workspace and the connected eBay seller.
-- Neither a saved goal nor a plan comparison changes an eBay subscription.
create table fulfillment_private.seller_hub_targets (
  store_id uuid not null references public.stores(id) on delete cascade,
  seller_id text not null,
  goal integer check (goal between 1 and 10000000),
  revision uuid not null default gen_random_uuid(),
  primary key (store_id,seller_id)
);
alter table fulfillment_private.seller_hub_targets enable row level security;
revoke all on fulfillment_private.seller_hub_targets from public,anon,authenticated;

create function fulfillment_private.seller_hub_access(target uuid) returns void
language plpgsql stable security definer set search_path='' as $$
begin
  if target is null or not exists (
    select 1 from public.profiles p where p.user_id=auth.uid() and p.is_active
      and (p.role='admin' or (p.role='staff' and p.store_id=target))
  ) then raise exception 'Store access required' using errcode='42501'; end if;
end $$;
revoke all on function fulfillment_private.seller_hub_access(uuid) from public,anon,authenticated;

create function public.seller_hub_store(target uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform fulfillment_private.seller_hub_access(target);
  return (
    select jsonb_build_object(
      'store',s.name,'seller',c.username,'connected',c.seller_id is not null,
      'goal',t.goal,'revision',t.revision,
      'counts',coalesce((select jsonb_object_agg(state,n) from (
        select coalesce(r.data#>>'{listing,listingTerms,lifecycleTerms,listingStatus}','UNKNOWN') state,count(*) n
        from fulfillment_private.ebay_records r where r.store_id=s.id and r.resource='listings'
          and r.data->>'catalog_present' is distinct from 'false' group by 1
      ) a),'{}'::jsonb),
      'sync',jsonb_build_object('last_success',j.last_success,'error',j.last_error is not null)
    ) from public.stores s
      left join fulfillment_private.ebay_connections c on c.store_id=s.id
      left join fulfillment_private.seller_hub_targets t on t.store_id=s.id and t.seller_id=c.seller_id
      left join fulfillment_private.ebay_sync_jobs j on j.store_id=s.id and j.resource='listings'
    where s.id=target
  );
end $$;

create function public.seller_hub_set_target(target uuid, seller text, goal_value integer, expected_revision uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare sid text; saved fulfillment_private.seller_hub_targets%rowtype;
begin
  perform fulfillment_private.seller_hub_access(target);
  if goal_value is not null and (goal_value<1 or goal_value>10000000) then
    raise exception 'Invalid listing goal' using errcode='22023';
  end if;
  select c.seller_id into sid from fulfillment_private.ebay_connections c
    where c.store_id=target and c.username=seller for share;
  if sid is null then raise exception 'Check the connected seller' using errcode='42501'; end if;
  if expected_revision is null then
    insert into fulfillment_private.seller_hub_targets(store_id,seller_id,goal)
    values(target,sid,goal_value) on conflict do nothing returning * into saved;
  else
    update fulfillment_private.seller_hub_targets t set goal=goal_value,revision=gen_random_uuid()
      where t.store_id=target and t.seller_id=sid and t.revision=expected_revision returning * into saved;
  end if;
  if saved.revision is null then raise exception 'Listing target changed' using errcode='40001'; end if;
  begin
    perform realtime.send(jsonb_build_object('kind','target','revision',saved.revision),'seller-hub','workspace:'||target::text,true);
  exception when others then raise warning 'Seller Hub notice unavailable'; end;
  return jsonb_build_object('goal',saved.goal,'revision',saved.revision);
end $$;

-- Reuse daily eBay data already collected by the workspace. The report field order can change.
create function public.seller_hub_traffic(target uuid, first_day date, last_day date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform fulfillment_private.seller_hub_access(target);
  if first_day is null or last_day is null or last_day<first_day or last_day-first_day>=90
    or first_day<current_date-730 or last_day>current_date then raise exception 'Invalid dates' using errcode='22023'; end if;
  return (
    with days as (
      select r.external_id, r.data, r.updated_at
      from fulfillment_private.ebay_records r where r.store_id=target and r.resource='traffic'
      and r.external_id between 'EBAY_US:'||to_char(first_day,'YYYYMMDD') and 'EBAY_US:'||to_char(last_day,'YYYYMMDD')
      and r.external_id ~ '^EBAY_US:[0-9]{8}$'
    ), daily as (
      select to_date(right(d.external_id,8),'YYYYMMDD') as dt, d.updated_at,
        (select jsonb_object_agg(m.metric->>'key',case when v.val->>'applicable' is distinct from 'false'
                    and v.val->>'value' ~ '^[0-9]{1,15}$' then (v.val->>'value')::bigint end)
          from jsonb_array_elements(d.data#>'{header,metrics}') with ordinality as m(metric,idx)
          cross join lateral (select d.data->'metricValues'->(m.idx::integer-1) val) v
          where m.metric->>'key' in ('LISTING_VIEWS_TOTAL','TOTAL_IMPRESSION_TOTAL','TRANSACTION')) metrics
      from days d
    )
    select jsonb_build_object(
      'rows', coalesce(jsonb_agg(jsonb_build_object('date',dt,'views',metrics->'LISTING_VIEWS_TOTAL',
        'impressions',metrics->'TOTAL_IMPRESSION_TOTAL','transactions',metrics->'TRANSACTION') order by dt desc),'[]'::jsonb),
      'asOf',max(updated_at),'synced',true
    ) from daily
  );
end $$;

-- Page only the requested columns. No buyer, supplier or payment instrument fields.
create function public.seller_hub_report_page(target uuid, kind text, first_day date, last_day date,
  page_number integer, page_size integer, query_text text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare term text:=lower(btrim(coalesce(query_text,''))); payload jsonb;
begin
  perform fulfillment_private.seller_hub_access(target);
  if kind is null or kind not in ('listings','orders') or page_number is null or page_number not between 1 and 1000000
    or page_size is null or page_size not between 1 and 200 or length(term)>100 then
    raise exception 'Invalid report' using errcode='22023';
  end if;
  if kind='orders' and (first_day is null or last_day is null or last_day<first_day or last_day-first_day>=90
    or first_day<current_date-730 or last_day>current_date) then raise exception 'Invalid dates' using errcode='22023'; end if;
  with matches as materialized (
    select r.external_id as id,
      case when kind='orders' then r.data->>'creationDate' else r.data#>>'{listing,listingTerms,lifecycleTerms,startAt}' end created
    from fulfillment_private.ebay_records r where r.store_id=target and r.resource=kind
      and (case when kind='orders' then left(r.data->>'creationDate',10) between to_char(first_day,'YYYY-MM-DD') and to_char(last_day,'YYYY-MM-DD')
          else r.data->>'catalog_present' is distinct from 'false' and r.data#>>'{listing,listingTerms,lifecycleTerms,listingStatus}'='ACTIVE' end)
      and (term='' or strpos(lower(r.external_id),term)>0
        or (kind='listings' and (strpos(lower(r.data#>>'{listing,sellerProduct,title}'),term)>0
          or exists(select 1 from jsonb_array_elements(r.data#>'{listing,items}') it where strpos(lower(it->>'sku'),term)>0))))
  ), chosen as (
    select * from matches order by created desc nulls last,id desc limit page_size offset ((page_number-1)*page_size)
  ), projected as (
    select c.id,c.created,
      case when kind='orders' then jsonb_build_object(
        'creationDate',c.created,'orderPaymentStatus',r.data->>'orderPaymentStatus','orderFulfillmentStatus',r.data->>'orderFulfillmentStatus',
        'cancelStatus',jsonb_build_object('cancelState',r.data#>>'{cancelStatus,cancelState}'),
        'pricingSummary',jsonb_build_object('total',r.data#>'{pricingSummary,total}'),
        'lineItems',(select jsonb_agg(jsonb_build_object('quantity',li->'quantity')) from jsonb_array_elements(r.data->'lineItems') li)
      ) else jsonb_build_object('listing',jsonb_build_object(
        'sellerProduct',jsonb_build_object('title',r.data#>>'{listing,sellerProduct,title}'),
        'listingTerms',jsonb_build_object('totalQuantityAvailable',r.data#>'{listing,listingTerms,totalQuantityAvailable}'),
        'items',(select jsonb_agg(jsonb_build_object('sku',it->>'sku','itemTerms',jsonb_build_object(
          'availability',jsonb_build_object('quantityAvailable',it#>'{itemTerms,availability,quantityAvailable}',
            'quantitySold',it#>'{itemTerms,availability,quantitySold}'),
          'pricingTerms',jsonb_build_object('fixedPrice',jsonb_build_object('original',it#>'{itemTerms,pricingTerms,fixedPrice,original}'))
        ))) from jsonb_array_elements(r.data#>'{listing,items}') it)
      )) end as item
    from chosen c join fulfillment_private.ebay_records r on r.store_id=target and r.resource=kind and r.external_id=c.id
  )
  select jsonb_build_object(
    'total',(select count(*) from matches),
    'rows',coalesce((select jsonb_agg(jsonb_build_object('id',id,'data',item) order by created desc nulls last,id desc) from projected),'[]'::jsonb),
    'sync',(select jsonb_build_object('last_success',j.last_success,'error',j.last_error is not null)
       from fulfillment_private.ebay_sync_jobs j where j.store_id=target and j.resource=kind)
  ) into payload;
  return payload;
end $$;

-- Send one invalidation per affected workspace per transaction after real inventory changes.
create function fulfillment_private.seller_hub_notify() returns trigger
language plpgsql security definer set search_path='' as $$
declare sid uuid; marker text;
begin
  sid:=case when tg_op='DELETE' then old.store_id else new.store_id end;
  marker:='sourcefy.hub_'||replace(sid::text,'-','');
  if current_setting(marker,true) is distinct from 'sent' then
    perform set_config(marker,'sent',true);
    perform realtime.send('{"kind":"inventory"}'::jsonb,'seller-hub','workspace:'||sid::text,true);
  end if;
  return null;
exception when others then raise warning 'Seller Hub inventory notice unavailable'; return null;
end $$;
revoke all on function fulfillment_private.seller_hub_notify() from public,anon,authenticated;
create trigger seller_hub_listing_add after insert on fulfillment_private.ebay_records
  for each row when (new.resource='listings') execute function fulfillment_private.seller_hub_notify();
create trigger seller_hub_listing_remove after delete on fulfillment_private.ebay_records
  for each row when (old.resource='listings') execute function fulfillment_private.seller_hub_notify();
create trigger seller_hub_listing_status after update of data on fulfillment_private.ebay_records
  for each row when (new.resource='listings' and (
    old.data->>'catalog_present' is distinct from new.data->>'catalog_present'
    or old.data#>>'{listing,listingTerms,lifecycleTerms,listingStatus}' is distinct from new.data#>>'{listing,listingTerms,lifecycleTerms,listingStatus}'
  )) execute function fulfillment_private.seller_hub_notify();

revoke all on function public.seller_hub_store(uuid),public.seller_hub_set_target(uuid,text,integer,uuid),
  public.seller_hub_traffic(uuid,date,date),public.seller_hub_report_page(uuid,text,date,date,integer,integer,text) from public,anon;
grant execute on function public.seller_hub_store(uuid),public.seller_hub_set_target(uuid,text,integer,uuid),
  public.seller_hub_traffic(uuid,date,date),public.seller_hub_report_page(uuid,text,date,date,integer,integer,text) to authenticated;
