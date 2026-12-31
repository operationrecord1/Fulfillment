-- Preserve the current function grants and seller checks.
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
