CREATE OR REPLACE FUNCTION research_internal.row_data(c research_internal.cards, d jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 select jsonb_build_object('id',c.id,'a',c.asin,'t',c.title,'supplier',c.supplier,
  'link','https://www.amazon.com/dp/'||c.asin,'p',c.price,'r',c.rating,'c',c.reviews,
  'cat',c.category,'pr',c.prime,'ret',c.returns,'warning',coalesce(c.warning,''),'bits',c.flags,
  'priceSource',d->>'priceSource','priceCheckedAt',d->>'priceCheckedAt',
  'firstImage',coalesce(nullif(d->>'image',''),nullif(d#>>'{images,0}',''),d#>>'{sheet,image}'),
  'sheet',d#>>'{sheet,name}','rowNo',d#>'{sheet,rowNo}','duplicates',d#>'{sheet,duplicates}',
  'rawPr',d#>>'{sheet,rawPr}','rawRet',d#>>'{sheet,rawRet}','photoIssue',d#>>'{sheet,photoIssue}')
$function$;
