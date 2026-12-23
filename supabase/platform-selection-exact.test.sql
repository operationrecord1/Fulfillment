begin;
do $test$
declare st uuid:='f1831611-cd7d-4f3c-9097-a609cdccbb7a'; usr uuid; oid text; label text; rev integer; result jsonb; n integer:=0;
begin
select user_id into usr from public.profiles where store_id=st and role='staff' and is_active limit 1;
if usr is null then raise exception 'No authorized test identity'; end if;
perform set_config('request.jwt.claim.sub',usr::text,true);
for oid in select external_id from fulfillment_private.ebay_records where store_id=st and resource='orders' order by external_id limit 3 loop
 foreach label in array array['Amazon','Amazon - TM','Amazon - SD','AutoDS','','Amazon Ⅲ','Anonymous'] loop
 select coalesce((select revision from fulfillment_private.ebay_order_edits where store_id=st and ebay_order_edits.order_id=oid),0) into rev;
 result:=public.ebay_order_edit_save(st,oid,jsonb_build_object('platform',label,'buyer_account',label,'account_id','ea4e0fe7-1960-4fe5-8b37-6a2cb9fb1e61'),rev);
 if result#>>'{data,platform}' is distinct from label or result#>>'{data,buyer_account}' is distinct from label then raise exception 'Selection mismatch %: %',label,result; end if;
 if label='' and result#>>'{data,account_id}'<>'' then raise exception 'Blank retained identity'; end if;
 n:=n+1;
 end loop;
end loop;
if n<>21 then raise exception 'Expected 21 cases, ran %',n; end if;
end $test$;
select 'PASS: 21 real save-function cases across 3 orders; all writes rolled back' as result;
rollback;
