do $patch$
declare f text; old_block text; new_block text; start_at integer; end_at integer;
begin
f:=pg_get_functiondef('public.ebay_order_edit_save(uuid,text,jsonb,integer)'::regprocedure);
start_at:=position(' if changes ? ''platform'' or changes ? ''buyer_account'' or changes ? ''account_id'' then' in f);
end_at:=position(' if changes ? ''supplier'' and' in f);
if start_at=0 or end_at<=start_at then raise exception 'Account block not found'; end if;
old_block:=substring(f from start_at for end_at-start_at);
new_block:=$body$
 if changes ? 'platform' or changes ? 'buyer_account' or changes ? 'account_id' then
  account_item:=null;
  if changes ? 'platform' and changes ? 'buyer_account' and changes->>'platform' is distinct from changes->>'buyer_account' then raise exception 'Account selections must match'; end if;
  if changes ? 'platform' or changes ? 'buyer_account' then
   account_value:=btrim(coalesce(changes->>'platform',changes->>'buyer_account',''));
   if length(account_value)>60 then raise exception 'Maximum 60 characters for account labels'; end if;
   -- An explicit label (including empty) wins over stale identities and rename aliases.
   if account_value<>'' then
    select a into account_item from fulfillment_private.store_options s cross join lateral jsonb_array_elements(s.platform_accounts) a
    where s.store_id=target and a->>'label'=account_value and coalesce((a->>'active')::boolean,true);
   end if;
  elsif coalesce(changes->>'account_id','')<>'' then
   select a into account_item from fulfillment_private.store_options s cross join lateral jsonb_array_elements(s.platform_accounts) a
   where s.store_id=target and a->>'id'=changes->>'account_id' and coalesce((a->>'active')::boolean,true);
   if account_item is null then raise exception 'Account option changed. Reopen the order and select again.'; end if;
   account_value:=account_item->>'label';
  else account_value:='';
  end if;
  changes:=changes||jsonb_build_object('platform',account_value,'buyer_account',account_value,'account_id',coalesce(account_item->>'id',''));
 end if;
$body$;
execute replace(f,old_block,new_block);
end $patch$;
