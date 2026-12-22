create table fulfillment_private.offer_destinations(store_id uuid not null,item_id text not null,offer_id text not null,city text not null,state_code text not null,zip text not null check(zip ~ '^[0-9]{5}$'),expires_at timestamptz not null,primary key(store_id,item_id,offer_id));
alter table fulfillment_private.offer_destinations enable row level security;
revoke all on fulfillment_private.offer_destinations from public,anon,authenticated;
create function public.verified_offer_locations(target uuid,items text[]) returns table(item_id text,offer_id text,city text,state_code text,zip text) language plpgsql security definer set search_path='' as $$
begin
delete from fulfillment_private.offer_destinations d where d.expires_at<=now();
return query select d.item_id,d.offer_id,d.city,d.state_code,d.zip from fulfillment_private.offer_destinations d where d.store_id=target and d.offer_id=any(items) and d.expires_at>now();
end $$;
revoke all on function public.verified_offer_locations(uuid,text[]) from public,anon,authenticated;
grant execute on function public.verified_offer_locations(uuid,text[]) to service_role;