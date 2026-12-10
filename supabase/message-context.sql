-- Metadata only. The Edge Function supplies the verified actor; no client can call this worker.
create or replace function public.ebay_message_context(actor uuid, target uuid, refs jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.profiles; result jsonb; store_logo text;
begin
 select * into p from public.profiles where user_id=actor and is_active and role in ('staff','admin');
 if not found or target is null or (p.role<>'admin' and p.store_id is distinct from target) then raise exception 'Store access required'; end if;
 if jsonb_typeof(refs)<>'array' or jsonb_array_length(refs)>50 then raise exception 'Invalid references'; end if;
 select logo into store_logo from fulfillment_private.store_options where store_id=target;
 select coalesce(jsonb_object_agg(x.key,jsonb_build_object(
  'title',coalesce(l.data#>>'{listing,sellerProduct,title}',o.title),
  'image',l.data#>>'{listing,sellerProduct,images,0,ebayImageUrl}',
  'orders',coalesce(o.orders,'[]'::jsonb))), '{}'::jsonb) into result
 from (select distinct r->>'key' as key,r->>'id' as id,r->>'buyer' as buyer from jsonb_array_elements(refs) r where coalesce(r->>'id','')<>'') x
 left join fulfillment_private.ebay_records l on l.store_id=target and l.resource='listings' and l.external_id=x.id
 left join lateral (
  select max(li->>'title') as title,jsonb_agg(distinct jsonb_build_object('id',e.external_id,'createdDate',e.data->>'creationDate')) as orders
  from fulfillment_private.ebay_records e cross join lateral jsonb_array_elements(coalesce(e.data->'lineItems','[]'::jsonb)) li
  where e.store_id=target and e.resource='orders' and li->>'legacyItemId'=x.id
   and coalesce(x.buyer,'')<>'' and lower(e.data#>>'{buyer,username}')=lower(x.buyer)
 ) o on true;
 return jsonb_build_object('references',result,'storeLogo',store_logo);
end $$;
revoke all on function public.ebay_message_context(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.ebay_message_context(uuid,uuid,jsonb) to service_role;
