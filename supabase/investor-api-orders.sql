-- Allow an active investor to read only API orders for their assigned store.
do $migration$
declare
  order_guard constant text := '(role=''staff'' and store_id=target)';
  fn regprocedure;
  definition text;
  replacement text;
begin
  foreach fn in array array[
    'public.ebay_orders_period_page(uuid,text,text,text,integer,integer,integer,integer)'::regprocedure,
    'public.ebay_supplier_products_get(uuid,text[])'::regprocedure
  ] loop
    definition := pg_get_functiondef(fn);
    if strpos(definition, order_guard) = 0 then
      raise exception 'Expected store guard missing in %', fn;
    end if;
    replacement := case
      when fn = 'public.ebay_orders_period_page(uuid,text,text,text,integer,integer,integer,integer)'::regprocedure
        then '(store_id=target and (role=''staff'' or (role=''investor'' and kind=''orders'')))'
      else '(role in (''staff'',''investor'') and store_id=target)'
    end;
    execute replace(definition, order_guard, replacement);
  end loop;
end
$migration$;
