create or replace function fulfillment_private.track_listing_fields() returns trigger
language plpgsql set search_path='' as $$
declare prev jsonb:=old.data; cur jsonb:=new.data;
begin
 if prev->'listing' is null or cur->'listing' is null then return new; end if;
 if (prev#>>'{listing,listingTerms,totalQuantityAvailable}') is distinct from (cur#>>'{listing,listingTerms,totalQuantityAvailable}')
 and prev#>>'{listing,listingTerms,totalQuantityAvailable}' is not null and cur#>>'{listing,listingTerms,totalQuantityAvailable}' is not null then
  new.data:=new.data||jsonb_build_object('stockChangedAt',now());
 elsif prev ? 'stockChangedAt' then
  new.data:=new.data||jsonb_build_object('stockChangedAt',prev->'stockChangedAt');
 end if;
 if (prev#>'{listing,sellerProduct,title}',prev#>'{listing,items,0,sku}',prev#>'{listing,items,0,itemTerms,pricingTerms}')
 is distinct from (cur#>'{listing,sellerProduct,title}',cur#>'{listing,items,0,sku}',cur#>'{listing,items,0,itemTerms,pricingTerms}') then
  new.data:=new.data||jsonb_build_object('revisionDetectedAt',now());
 elsif prev ? 'revisionDetectedAt' then
  new.data:=new.data||jsonb_build_object('revisionDetectedAt',prev->'revisionDetectedAt');
 end if;
 return new;
end $$;
revoke all on function fulfillment_private.track_listing_fields() from public,anon,authenticated;
create or replace trigger track_listing_fields before update of data on fulfillment_private.ebay_records
for each row when (new.resource='listings') execute function fulfillment_private.track_listing_fields();
