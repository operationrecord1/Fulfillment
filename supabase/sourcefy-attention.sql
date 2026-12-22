create or replace function public.sourcefy_attention(target uuid, items text[] default '{}') returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
if not exists(select 1 from public.profiles where user_id=auth.uid() and is_active and (role='admin' or (role='staff' and store_id=target))) then raise exception 'Store access required';end if;
if cardinality(items)>0 then
return (select coalesce(jsonb_object_agg(external_id,jsonb_build_object('title',data#>>'{listing,sellerProduct,title}','image',data#>>'{listing,sellerProduct,images,0,ebayImageUrl}')),'{}') from fulfillment_private.ebay_records where store_id=target and resource='listings' and external_id=any(items[1:500]));
end if;
return (with orders as (
select r.external_id id,r.data d,r.updated_at stamp,e.data->>'status' status from fulfillment_private.ebay_records r left join fulfillment_private.ebay_order_edits e on e.store_id=target and e.order_id=r.external_id where r.store_id=target and r.resource='orders'
), jobs as (
select o.*,t.k,null::jsonb ret from orders o cross join lateral (values
(0,o.d->>'orderFulfillmentStatus' in ('NOT_STARTED','IN_PROGRESS') and o.d->>'orderPaymentStatus' in ('PAID','PARTIALLY_REFUNDED') and coalesce(o.d#>>'{cancelStatus,cancelState}','NONE_REQUESTED')='NONE_REQUESTED'),
(3,o.d#>>'{cancelStatus,cancelState}' in ('CANCEL_REQUESTED','CANCEL_PENDING')),
(4,o.status='Due Refund' and o.d->>'orderPaymentStatus'<>'FULLY_REFUNDED')) t(k,ok) where t.ok
union all select r.data->>'orderId',o.d,r.updated_at,o.status,2,r.data from fulfillment_private.ebay_records r left join orders o on o.id=r.data->>'orderId' where r.store_id=target and r.resource='returns' and r.data->>'state'<>'CLOSED' and r.data->>'status'<>'CLOSED'
)
select jsonb_build_object('stamp',(select max(stamp) from orders),'rows',coalesce(jsonb_agg(jsonb_build_object('k',j.k,'id',coalesce(ret->>'returnId',id),'order',id,'title',(select string_agg(x->>'title',' / ') from jsonb_array_elements(d->'lineItems') x),'image',l.data#>>'{listing,sellerProduct,images,0,ebayImageUrl}','price',d#>>'{pricingSummary,total,value}','currency',d#>>'{pricingSummary,total,currency}','qty',(select sum((x->>'quantity')::int) from jsonb_array_elements(d->'lineItems') x),'due',(select min(x#>>'{lineItemFulfillmentInstructions,shipByDate}') from jsonb_array_elements(d->'lineItems') x where coalesce(x->>'lineItemFulfillmentStatus','')<>'FULFILLED'),'status',coalesce(ret->>'state',status,d->>'orderFulfillmentStatus'),'item',d#>>'{lineItems,0,legacyItemId}','buyer',d#>>'{buyer,username}') order by d->>'creationDate' desc),'[]')) from jobs j left join fulfillment_private.ebay_records l on l.store_id=target and l.resource='listings' and l.external_id=j.d#>>'{lineItems,0,legacyItemId}');
end $$;
revoke all on function public.sourcefy_attention(uuid,text[]) from public,anon;
grant execute on function public.sourcefy_attention(uuid,text[]) to authenticated;