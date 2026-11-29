do $patch$
declare f text; old_anchor text; new_anchor text;
begin
f:=pg_get_functiondef('fulfillment_private.order_workspace(text,jsonb)'::regprocedure);
old_anchor:='      select a into prior_account from fulfillment_private.store_options s cross join lateral jsonb_array_elements(s.platform_accounts) a where s.store_id=p.store_id and a->>''id''=account_item->>''id'';';
new_anchor:=old_anchor||$body$
      -- Stable identity owns the rename; never search or update another store.
      if prior_account is not null and prior_account->>'label'<>btrim(account_item->>'label') then
        if exists (
          select 1 from fulfillment_private.store_options so
          cross join lateral jsonb_array_elements(so.platform_accounts) other
          where so.store_id=p.store_id and other->>'id'<>account_item->>'id'
            and (lower(other->>'label')=lower(btrim(account_item->>'label'))
              or exists(select 1 from jsonb_array_elements_text(coalesce(other->'aliases','[]'::jsonb)) alias where lower(alias)=lower(btrim(account_item->>'label'))))
        ) then raise exception 'This label belongs to another account or its rename history'; end if;
        update fulfillment_private.order_rows rr
          set data=jsonb_set(rr.data,'{platform}',to_jsonb(btrim(account_item->>'label'))),
              revision=rr.revision+1,updated_at=now()
          where rr.store_id=p.store_id and rr.data->>'platform'=prior_account->>'label';
        update fulfillment_private.ebay_order_edits ee
          set data=ee.data||jsonb_build_object('platform',btrim(account_item->>'label'),'buyer_account',btrim(account_item->>'label'),'account_id',account_item->>'id'),
              revision=ee.revision+1,updated_at=now(),updated_by=auth.uid()
          where ee.store_id=p.store_id and
            (ee.data->>'account_id'=account_item->>'id' or
             (coalesce(ee.data->>'account_id','')='' and
              coalesce(ee.data->>'platform',ee.data->>'buyer_account')=prior_account->>'label'));
        update fulfillment_private.order_formats ff
          set cells=(select coalesce(jsonb_object_agg(rowkey,
            case when jsonb_typeof(rowvalue#>'{platform,options}')='array'
              then jsonb_set(rowvalue,'{platform,options}',
                (select coalesce(jsonb_agg(case when opt=prior_account->>'label' then btrim(account_item->>'label') else opt end order by seq),'[]'::jsonb)
                 from jsonb_array_elements_text(rowvalue#>'{platform,options}') with ordinality a(opt,seq)))
              else rowvalue end),'{}'::jsonb)
            from jsonb_each(ff.cells) a(rowkey,rowvalue))
          where ff.store_id=p.store_id and exists (
            select 1 from jsonb_each(ff.cells) a(rowkey,rowvalue)
            where jsonb_typeof(rowvalue#>'{platform,options}')='array' and (rowvalue#>'{platform,options}') ? (prior_account->>'label'));
      end if;
$body$;
if position('-- Stable identity owns the rename' in f)=0 then
 if position(old_anchor in f)=0 then raise exception 'Rename anchor missing';end if;
 execute replace(f,old_anchor,new_anchor);
end if;
f:=pg_get_functiondef('public.ebay_order_edit_save(uuid,text,jsonb,integer)'::regprocedure);
old_anchor:='lower(a->>''label'')=lower(account_value) and';
new_anchor:='(lower(a->>''label'')=lower(account_value) or exists(select 1 from jsonb_array_elements_text(coalesce(a->''aliases'',''[]''::jsonb)) old_label where lower(old_label)=lower(account_value))) and';
if position(old_anchor in f)>0 then execute replace(f,old_anchor,new_anchor);end if;
end $patch$;