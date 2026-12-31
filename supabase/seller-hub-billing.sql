-- Read previously synced, seller-scoped Store fees only when Billing details is opened.
-- A dated OTHER_FEES transaction can be reviewed but is never relabelled as a Store fee.
create function public.seller_hub_billing(target uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  perform fulfillment_private.seller_hub_access(target);
  with fees as (
    select r.data->>'transactionDate' as at,
      r.data->>'feeType' as kind, r.data->>'bookingEntry' as entry,
      r.data#>>'{amount,currency}' as currency, r.data#>>'{amount,value}' as value,
      case when r.data->>'transactionMemo' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} - [0-9]{4}-[0-9]{2}-[0-9]{2}$'
        then r.data->>'transactionMemo' end as period
    from fulfillment_private.ebay_records r
    where r.store_id=target and r.resource='transactions'
      and r.data->>'transactionType' in ('NON_SALE_CHARGE','CREDIT','ADJUSTMENT')
      and r.data->>'feeType' in ('EBAY_STORE_SUBSCRIPTION_FEE','STORE_SUBSCRIPTION_EARLY_TERMINATION_FEE','OTHER_FEES')
  ), recent as (
    select * from fees where kind<>'OTHER_FEES' or period is not null
    order by at desc limit 12
  )
  select jsonb_build_object(
    'rows',coalesce((select jsonb_agg(to_jsonb(f) order by f.at desc) from recent f),'[]'::jsonb),
    'sync',(select jsonb_build_object('asOf',j.last_success,'delayed',j.last_error is not null)
      from fulfillment_private.ebay_sync_jobs j where j.store_id=target and j.resource='transactions')
  ) into result;
  return result;
end $$;
revoke all on function public.seller_hub_billing(uuid) from public,anon;
grant execute on function public.seller_hub_billing(uuid) to authenticated;
