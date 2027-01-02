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
union all
select r.data->>'orderId',o.d,r.updated_at,o.status,2,
 case when nullif(r.data->>'returnId','') is null then r.data||jsonb_build_object('returnId',r.external_id) else r.data end
from fulfillment_private.ebay_records r left join orders o on o.id=r.data->>'orderId'
where r.store_id=target and r.resource='returns'
 and coalesce(r.data->>'state',r.data->>'status') not in ('CLOSED','REPLACEMENT_CLOSED')
 and coalesce(r.data->>'status',r.data->>'state') not in ('CLOSED','REPLACEMENT_CLOSED')
)
-- The dashboard and the sidebar read the same snapshot. Keep order totals
-- separate from estimates for the returned line, including partial returns.
select jsonb_build_object('stamp',(select max(stamp) from orders),'rows',
coalesce(jsonb_agg(jsonb_build_object(
 'k',j.k,'id',coalesce(ret->>'returnId',id),'order',id,
 'title',case when j.k=2 then line.item->>'title' else (select string_agg(x->>'title',' / ') from jsonb_array_elements(d->'lineItems') x) end,
 'image',coalesce(l.data#>>'{listing,sellerProduct,images,0,ebayImageUrl}',
    case when j.k=2 and jsonb_array_length(d->'lineItems')=1 then d#>>'{_orderSnapshot,image}' end),
 'price',d#>>'{pricingSummary,total,value}','currency',d#>>'{pricingSummary,total,currency}',
 'qty',case when j.k=2 then ret#>'{creationInfo,item,returnQuantity}' else (select to_jsonb(sum((x->>'quantity')::int)) from jsonb_array_elements(d->'lineItems') x) end,
 'due',(select min(x#>>'{lineItemFulfillmentInstructions,shipByDate}') from jsonb_array_elements(d->'lineItems') x where coalesce(x->>'lineItemFulfillmentStatus','')<>'FULFILLED'),
 'status',coalesce(nullif(ret->>'state',''),ret->>'status',status,d->>'orderFulfillmentStatus'),
 'item',coalesce(ret#>>'{creationInfo,item,itemId}',d#>>'{lineItems,0,legacyItemId}'),
 'buyer',coalesce(ret->>'buyerLoginName',d#>>'{buyer,username}'))
 || case when j.k=2 then jsonb_build_object('returnInfo',jsonb_strip_nulls(jsonb_build_object(
 'kind',coalesce(ret->>'currentType',ret#>>'{creationInfo,type}'),
 'status',ret->>'status','reason',ret#>>'{creationInfo,reason}',
 'comment',ret#>>'{creationInfo,comments,content}',
 'requested',ret#>>'{creationInfo,creationDate,value}',
 'purchased',d->>'creationDate','delivered',delivery.data->>'deliveredAt',
 'ordered',line.item->>'quantity','sku',line.item->>'sku',
 'sellerBy',ret#>>'{sellerResponseDue,respondByDate,value}',
 'buyerBy',ret#>>'{buyerResponseDue,respondByDate,value}',
 'buyerAmount',ret#>>'{buyerTotalRefund,estimatedRefundAmount,value}',
 'buyerCurrency',ret#>>'{buyerTotalRefund,estimatedRefundAmount,currency}',
 'sellerAmount',ret#>>'{sellerTotalRefund,estimatedRefundAmount,value}',
 'sellerCurrency',ret#>>'{sellerTotalRefund,estimatedRefundAmount,currency}',
 'labelAt',ret#>>'{_returnTracking,labelDate,value}',
 'tracking',ret#>>'{_returnTracking,trackingNumber}',
 'carrier',ret#>>'{_returnTracking,carrierName}',
 'deliveryStatus',ret#>>'{_returnTracking,deliveryStatus}',
 'shippedAt',ret#>>'{_returnTracking,shippedDate,value}',
 'receivedAt',ret#>>'{_returnTracking,deliveryDate,value}',
 'actions',(select jsonb_agg(a->>'actionType') from jsonb_array_elements(
    case when jsonb_typeof(ret->'sellerAvailableOptions')='array' then ret->'sellerAvailableOptions' else '[]'::jsonb end) a
    where a->>'actionURL'='https://www.ebay.com/rt/ReturnDetails?returnId='||(ret->>'returnId'))
 ))) else '{}'::jsonb end order by d->>'creationDate' desc),'[]'))
from jobs j
left join lateral (
 select x as item from jsonb_array_elements(j.d->'lineItems') x
 where j.k=2 and (x->>'legacyItemId'=j.ret#>>'{creationInfo,item,itemId}'
    or (j.ret#>>'{creationInfo,item,itemId}' is null and jsonb_array_length(j.d->'lineItems')=1))
 order by (x->>'legacyTransactionId'=j.ret#>>'{creationInfo,item,transactionId}') desc nulls last limit 1
) line on true
left join fulfillment_private.ebay_records l on l.store_id=target and l.resource='listings'
 and l.external_id=coalesce(j.ret#>>'{creationInfo,item,itemId}',j.d#>>'{lineItems,0,legacyItemId}')
left join fulfillment_private.ebay_records delivery on j.k=2 and delivery.store_id=target
 and delivery.resource='delivery_tracking' and delivery.external_id=j.id);
end $$;
revoke all on function public.sourcefy_attention(uuid,text[]) from public,anon;
grant execute on function public.sourcefy_attention(uuid,text[]) to authenticated;
create or replace function fulfillment_private.signal_attention_change() returns trigger language plpgsql security definer set search_path='' as $$
declare sid uuid; marker text;
begin
if tg_op='UPDATE' and old.data is not distinct from new.data then return null; end if;
sid:=case when tg_op='DELETE' then old.store_id else new.store_id end;
marker:='sourcefy.notice_'||replace(sid::text,'-','');
if current_setting(marker,true) is distinct from 'sent' then
 perform set_config(marker,'sent',true);
 perform realtime.send('{}'::jsonb,'attention','workspace:'||sid::text,true);
end if;
return null;
exception when others then raise warning 'Attention signal unavailable';return null;
end $$;
revoke all on function fulfillment_private.signal_attention_change() from public,anon,authenticated;
create trigger attention_records after insert or update on fulfillment_private.ebay_records for each row when(new.resource in ('orders','returns')) execute function fulfillment_private.signal_attention_change();
create trigger attention_deleted after delete on fulfillment_private.ebay_records for each row when(old.resource in ('orders','returns')) execute function fulfillment_private.signal_attention_change();
create trigger attention_edits after insert or update or delete on fulfillment_private.ebay_order_edits for each row execute function fulfillment_private.signal_attention_change();
