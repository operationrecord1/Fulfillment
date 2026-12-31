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

-- Store profile. The public eBay store is edited in Seller Hub on eBay.
-- Keep the public eBay image reference separate from saved Sourcefy branding.
create table fulfillment_private.seller_hub_branding (
  store_id uuid not null references public.stores(id) on delete cascade,
  seller_id text not null,
  name text,
  logo text,
  banner text,
  ebay_banner text constraint seller_hub_banner_cdn check (
    ebay_banner ~ '^https://i[.]ebayimg[.]com/images/g/[A-Za-z0-9_~-]{4,100}/s-l[0-9]{2,4}[.](webp|jpe?g|png)$'
  ),
  revision uuid not null default gen_random_uuid(),
  primary key (store_id,seller_id)
);
alter table fulfillment_private.seller_hub_branding enable row level security;
-- Only the checked owner procedure may touch rows, even if direct grants change.
create policy seller_hub_branding_rpc_only on fulfillment_private.seller_hub_branding
  as restrictive for all to public using (false) with check (false);
revoke all on fulfillment_private.seller_hub_branding from public,anon,authenticated;

-- The canvas exports one flat crop. Do not accept URLs, arbitrary markup or unbounded images.
create function fulfillment_private.seller_hub_image(src text, w int, h int) returns boolean
language plpgsql immutable strict set search_path='' as $$
declare bytes bytea; fmt text; bits bigint;
begin
  if octet_length(src)>(case when w=300 then 500000 else 2050000 end)
    or src !~ '^data:image/(webp|png);base64,' then return false; end if;
  bytes:=decode(split_part(src,',',2),'base64');
  if octet_length(bytes)<32 or src like '%,%,%' then return false; end if;
  if src like 'data:image/png;%' then
    return substring(bytes from 1 for 16)=decode('89504e470d0a1a0a0000000d49484452','hex')
      and substring(bytes from 17 for 8)=int4send(w)||int4send(h);
  end if;
  if substring(bytes from 1 for 4)<>'RIFF'::bytea or substring(bytes from 9 for 4)<>'WEBP'::bytea then return false; end if;
  fmt:=encode(substring(bytes from 13 for 4),'escape');
  if fmt='VP8 ' then
    return get_byte(bytes,26)+256*(get_byte(bytes,27)&63)=w and get_byte(bytes,28)+256*(get_byte(bytes,29)&63)=h;
  elsif fmt='VP8L' then
    bits:=get_byte(bytes,21)+256*get_byte(bytes,22)+65536*get_byte(bytes,23)+16777216::bigint*get_byte(bytes,24);
    return (bits&16383)+1=w and ((bits>>14)&16383)+1=h;
  elsif fmt='VP8X' then
    return (get_byte(bytes,20)&2)=0 and get_byte(bytes,24)+256*get_byte(bytes,25)+65536*get_byte(bytes,26)+1=w
      and get_byte(bytes,27)+256*get_byte(bytes,28)+65536*get_byte(bytes,29)+1=h;
  end if;
  return false;
exception when invalid_parameter_value or invalid_text_representation then return false;
end $$;
revoke all on function fulfillment_private.seller_hub_image(text,int,int) from public,anon,authenticated;

create or replace function fulfillment_private.seller_hub_brand(target uuid, seller text, field_name text, field_value text, expected_revision uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare sid text; saved fulfillment_private.seller_hub_branding%rowtype;
begin
  perform fulfillment_private.seller_hub_access(target);
  select c.seller_id into sid from fulfillment_private.ebay_connections c
    where c.store_id=target and c.username=seller for share;
  if sid is null then raise exception 'Check the connected seller' using errcode='42501'; end if;
  if field_name is null then
    select * into saved from fulfillment_private.seller_hub_branding b where b.store_id=target and b.seller_id=sid;
    return jsonb_build_object('name',saved.name,'logo',saved.logo,'banner',saved.banner,
      'ebay_banner',saved.ebay_banner,'revision',saved.revision);
  end if;
  if field_name not in ('name','logo','banner','ebay_banner') then raise exception 'Unknown field' using errcode='22023'; end if;
  if field_name='name' then
    field_value:=btrim(field_value);
    if field_value is not null and (length(field_value) not between 1 and 35 or field_value ~ '[[:cntrl:]]' or field_value !~ '[^[:space:]]')
      then raise exception 'Invalid store name' using errcode='22023'; end if;
  elsif field_name='ebay_banner' then
    if field_value is not null and (length(field_value)>180 or
      field_value !~ '^https://i[.]ebayimg[.]com/images/g/[A-Za-z0-9_~-]{4,100}/s-l[0-9]{2,4}[.](webp|jpe?g|png)$')
      then raise exception 'Invalid eBay banner' using errcode='22023'; end if;
  elsif field_value is not null and not fulfillment_private.seller_hub_image(field_value,
    case when field_name='logo' then 300 else 1280 end,case when field_name='logo' then 300 else 290 end)
    then raise exception 'Invalid store image' using errcode='22023';
  end if;
  if expected_revision is null then
    insert into fulfillment_private.seller_hub_branding(store_id,seller_id,name,logo,banner,ebay_banner)
    values(target,sid,case when field_name='name' then field_value end,case when field_name='logo' then field_value end,
      case when field_name='banner' then field_value end,case when field_name='ebay_banner' then field_value end)
    on conflict do nothing returning * into saved;
  else
    update fulfillment_private.seller_hub_branding b set
      name=case when field_name='name' then field_value else b.name end,
      logo=case when field_name='logo' then field_value else b.logo end,
      ebay_banner=case when field_name='ebay_banner' then field_value else b.ebay_banner end,
      banner=case when field_name='banner' then field_value when field_name='ebay_banner' then null else b.banner end,
      revision=gen_random_uuid()
    where b.store_id=target and b.seller_id=sid and b.revision=expected_revision returning * into saved;
  end if;
  if saved.revision is null then raise exception 'Store profile changed' using errcode='40001'; end if;
  begin
    perform realtime.send(jsonb_build_object('kind','branding','revision',saved.revision),'seller-hub','workspace:'||target::text,true);
  exception when others then raise warning 'Store profile notice unavailable'; end;
  return jsonb_build_object('revision',saved.revision);
end $$;
-- Pre-bind the private function without exposing the private schema via the Data API.
create function public.seller_hub_branding(target uuid, seller text, field_name text default null,
  field_value text default null, expected_revision uuid default null)
returns jsonb language sql security invoker set search_path=''
return fulfillment_private.seller_hub_brand(target,seller,field_name,field_value,expected_revision);
revoke all on function fulfillment_private.seller_hub_brand(uuid,text,text,text,uuid),
  public.seller_hub_branding(uuid,text,text,text,uuid) from public,anon;
grant execute on function fulfillment_private.seller_hub_brand(uuid,text,text,text,uuid),
  public.seller_hub_branding(uuid,text,text,text,uuid) to authenticated;

-- Count active US fixed-price listings separately. This is a volume estimate,
-- not the seller's monthly insertion fee ledger. Never return listing payloads.
create or replace function public.seller_hub_store(target uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform fulfillment_private.seller_hub_access(target);
  return (
    select jsonb_build_object(
      'store',s.name,'seller',c.username,'connected',c.seller_id is not null,
      'goal',t.goal,'revision',t.revision,'brand_revision',b.revision,
      'ebay_banner',b.ebay_banner,'has_draft',b.name is not null or b.banner is not null or b.logo is not null,
      'counts',coalesce(inv.counts,'{}'::jsonb),
      'active_fixed_us',case when j.last_success is not null and inv.unknown=0 then inv.fixed end,
      'sync',jsonb_build_object('last_success',j.last_success,'error',j.last_error is not null)
    ) from public.stores s
      left join fulfillment_private.ebay_connections c on c.store_id=s.id
      left join fulfillment_private.seller_hub_targets t on t.store_id=s.id and t.seller_id=c.seller_id
      left join fulfillment_private.seller_hub_branding b on b.store_id=s.id and b.seller_id=c.seller_id
      left join fulfillment_private.ebay_sync_jobs j on j.store_id=s.id and j.resource='listings'
      cross join lateral (
        select jsonb_object_agg(a.state,a.n) as counts,
          coalesce(sum(a.fixed) filter(where a.state='ACTIVE'),0) as fixed,
          coalesce(sum(a.unknown) filter(where a.state='ACTIVE'),0) as unknown
        from (
          select coalesce(r.data#>>'{listing,listingTerms,lifecycleTerms,listingStatus}','UNKNOWN') as state,
            count(*) as n,
            count(*) filter(where r.data#>>'{listing,marketplace}'='EBAY_US' and
              r.data#>>'{listing,listingTerms,listingFormat}' in ('FixedPriceItem','FIXED_PRICE','StoresFixedPrice')) as fixed,
            count(*) filter(where nullif(r.data#>>'{listing,marketplace}','') is null or
              (r.data#>>'{listing,marketplace}'='EBAY_US' and nullif(r.data#>>'{listing,listingTerms,listingFormat}','') is null)) as unknown
          from fulfillment_private.ebay_records r where r.store_id=s.id and r.resource='listings'
            and r.data->>'catalog_present' is distinct from 'false' group by 1
        ) a
      ) inv
    where s.id=target
  );
end $$;

-- End store profile.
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
