-- Rows of an explicitly ordered sheet may be verified in several batches.
-- Keep the source order for that sheet and All Products. Other destinations
-- retain their own selection order, including Ready to List.
alter table research_internal.cards
  add column source_row integer check (source_row > 0),
  add column source_page uuid;

CREATE OR REPLACE FUNCTION research_internal.find_rows(s uuid, pgid uuid, f jsonb, q text, sorting integer)
 RETURNS TABLE(pid uuid, bits integer, ord bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select c.id,c.flags,row_number() over(order by
  case when sorting=1 then c.amount end asc nulls last,
  case when sorting=2 then c.amount end desc nulls last,
  case when sorting=3 then c.review_floor end desc nulls last,
  case when sorting=4 then c.rating end desc nulls last,
  case when sorting=0 and (pgid is null or pgid=c.source_page) then c.source_row end asc nulls last,
  coalesce(m.seq,c.seq), c.id)
 from research_internal.cards c
 left join research_internal.members m on m.page_id=pgid and m.store_id=s and m.product_id=c.id
 where c.store_id=s and (pgid is null or m.product_id is not null)
 and (q='' or position(lower(q) in lower(c.title||' '||c.asin))>0)
 and (f->>'cat' is null or c.category=f->>'cat')
 and (f->>'supplier' is null or c.supplier=f->>'supplier')
 and (f->>'pr' is null or c.prime=f->>'pr')
 and (f->>'ret' is null or c.returns=f->>'ret')
 and (f->>'band' is null or c.price=f->>'band')
 and (f->>'reviews' is null or c.reviews=f->>'reviews')
 and (f->>'min' is null or c.amount >= (f->>'min')::numeric)
 and (f->>'max' is null or c.amount <= (f->>'max')::numeric)
 and (f->>'r' is null or c.rating >= (f->>'r')::numeric)
 and (f->>'count' is null or c.review_floor >= (f->>'count')::numeric)
 and (f->>'warning' is null or case (f->>'warning')
   when 'No warning' then (c.flags & 23)=0
   when 'Any warning' then (c.flags & 23)<>0
   when 'Missing info' then (c.flags & 8)<>0
   when 'Below 4' then (c.flags & 2)<>0
   when 'Frequently returned' then (c.flags & 4)<>0
   when 'Variant changed' then (c.flags & 16)<>0
   when 'Image unavailable' then (c.flags & 32)<>0
   else lower(c.warning)=lower(f->>'warning') end)
$function$
;
