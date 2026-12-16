-- Research is private to the selected store. Only the authenticated edge worker can call this RPC.
create table if not exists fulfillment_private.research_products (
 id uuid primary key default gen_random_uuid(),
 store_id uuid not null references public.stores(id),
 supplier text not null default 'Amazon',
 asin text not null check (asin ~ '^[A-Z0-9]{10}$'),
 data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text)<=250000),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(store_id,supplier,asin)
);
alter table fulfillment_private.research_products enable row level security;
revoke all on fulfillment_private.research_products from public,anon,authenticated;
create index if not exists research_products_store_updated on fulfillment_private.research_products(store_id,updated_at desc,id);

create or replace function public.research_products_worker(action text,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.profiles; target uuid; d fulfillment_private.research_products; result jsonb; n integer; skip integer; q text;
begin
 select * into p from public.profiles where user_id=(payload->>'actor')::uuid and is_active and role in ('staff','admin');
 if not found then raise exception 'Active staff access required'; end if;
 target=coalesce((payload->>'store_id')::uuid,p.store_id);
 if target is null or (p.role<>'admin' and target is distinct from p.store_id) then raise exception 'Store access required'; end if;
 if not exists(select 1 from public.stores where id=target) then raise exception 'Store not found'; end if;
 if action='context' then return jsonb_build_object('store_id',target); end if;
 if action='list' then
  skip=greatest(0,least(coalesce((payload->>'offset')::integer,0),1000000));
  q=left(coalesce(payload->>'query',''),200);
  select count(*) into n from fulfillment_private.research_products where store_id=target and (q='' or position(lower(q) in lower(coalesce(data->>'title','')||' '||asin))>0);
  select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (
   select id,asin,supplier,created_at,updated_at,data-'description'-'features'-'variants' as data
   from fulfillment_private.research_products where store_id=target and (q='' or position(lower(q) in lower(coalesce(data->>'title','')||' '||asin))>0)
   order by updated_at desc,id limit 50 offset skip
  ) x;
  return jsonb_build_object('items',result,'total',n,'offset',skip,'store_id',target);
 elsif action='get' then
  select * into d from fulfillment_private.research_products where store_id=target and id=(payload->>'id')::uuid;
  if not found then raise exception 'Research product not found'; end if;
  return to_jsonb(d);
 elsif action='save' then
  if coalesce(payload->'data'->>'title','')='' or coalesce(payload->'data'->>'asin','') !~ '^[A-Z0-9]{10}$' then raise exception 'A valid product is required'; end if;
  insert into fulfillment_private.research_products(store_id,asin,data,created_by)
  values(target,payload->'data'->>'asin',payload->'data',p.user_id)
  on conflict(store_id,supplier,asin) do update set data=excluded.data,updated_at=now()
  returning * into d;
  return to_jsonb(d);
 end if;
 raise exception 'Unsupported research operation';
end $$;
revoke all on function public.research_products_worker(text,jsonb) from public,anon,authenticated;
grant execute on function public.research_products_worker(text,jsonb) to service_role;
