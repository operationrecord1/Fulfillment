-- The store owns product categories. Keep the existing Category column and
-- workbook format, using " | " between labels. A single label still works.
-- No product data, store IDs, new grants or public endpoints are installed here.
create index if not exists research_category_membership_idx
 on research_internal.cards using gin (string_to_array(category, ' | '));

CREATE OR REPLACE FUNCTION research_internal.keep_origin()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if old.data ? 'sheet' and not (new.data ? 'sheet') then new.data:=new.data||jsonb_build_object('sheet',old.data->'sheet');end if;
 -- Rechecking the supplier replaces its payload. Keep the store's own classification.
 if old.asin=new.asin and old.store_id=new.store_id and old.supplier=new.supplier
    and old.data ? 'category' and not (new.data ? 'category') then
  new.data:=new.data||jsonb_build_object('category',old.data->'category');
 end if;
 return new;
end
$function$
;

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
 -- A row is selected once, even if several labels qualify. Groups intersect.
 and (f->>'cat' is null or c.category=f->>'cat' or f->>'cat'=any(string_to_array(c.category,' | ')))
 and (not (f ? 'categories') or
   case when f->>'match'='all' then string_to_array(c.category,' | ') @> array(select jsonb_array_elements_text(f->'categories'))
   else string_to_array(c.category,' | ') && array(select jsonb_array_elements_text(f->'categories')) end)
 and (not (f ? 'seasons') or string_to_array(c.category,' | ') && array(select jsonb_array_elements_text(f->'seasons')))
 and (not (f ? 'occasions') or string_to_array(c.category,' | ') && array(select jsonb_array_elements_text(f->'occasions')))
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

-- Retain the existing command's authentication and selected-store checks.
CREATE OR REPLACE FUNCTION research_internal.command(operation text, request jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 uid uuid:=(select auth.uid()); sid uuid; pid uuid; destination uuid;
 input_name text; active_rev bigint; rev bigint; ids jsonb; page_data jsonb; choices jsonb;
 f jsonb:=coalesce(request->'filters','{}'); q text:=left(btrim(coalesce(request->>'q','')),200);
 g integer:=coalesce((request->>'group')::integer,0); ordering integer:=coalesce((request->>'sort')::integer,0);
 start_at integer:=greatest(0,coalesce((request->>'offset')::integer,0)); n integer:=coalesce((request->>'size')::integer,50);
 result jsonb; job_id uuid; batch jsonb; part_no integer; affected integer; origin_count integer;
begin
 if uid is null then raise exception 'Sign in required'; end if;
 if jsonb_typeof(request) is distinct from 'object' or octet_length(request::text)>3000000 then raise exception 'Invalid request size'; end if;
 sid:=(public.research_products_worker('context',jsonb_build_object('actor',uid,'store_id',request->>'store_id'))->>'store_id')::uuid;
 if sid is null then raise exception 'Store access required'; end if;
 pid:=nullif(request->>'page','')::uuid;
 if pid is not null and not exists(select 1 from research_internal.pages where store_id=sid and id=pid)
 then raise exception 'Page is not available in this store';end if;
 if operation in ('init','newPage','transfer','stage','finish','abort','setCategories') then
  perform pg_advisory_xact_lock(hashtextextended('sourcefy/research/'||sid::text,0));
 end if;
 if operation='init' and (select count(*) from research_internal.pages where store_id=sid and lower(name) in ('ready to list','needs review'))<2 then
  insert into research_internal.pages(store_id,name,created_by) values(sid,'Ready to List',uid),(sid,'Needs Review',uid) on conflict do nothing;
  if found then perform research_internal.bump(sid);end if;
 end if;
 select revision into active_rev from public.research_library_changes where store_id=sid;
 active_rev:=coalesce(active_rev,0);
 rev:=(request->>'revision')::bigint;
 if operation='revision' then return jsonb_build_object('revision',active_rev);end if;
 if operation in ('range','export') and rev is distinct from active_rev then
  raise exception 'These products changed. Refresh and try again.';
 end if;
 -- Changes apply to one product in the authorized store. A stale editor cannot overwrite another edit.
 if operation='setCategories' then
  batch:=request->'categories';
  if jsonb_typeof(batch) is distinct from 'array' then raise exception 'Select product categories.'; end if;
  if jsonb_array_length(batch) not between 1 and 40 or
     exists(select 1 from jsonb_array_elements(batch) v(value)
            where jsonb_typeof(value)<>'string' or (value#>>'{}') ~ '[|[:cntrl:]]'
              or btrim(value#>>'{}')='' or btrim(value#>>'{}')<>value#>>'{}')
     or jsonb_array_length(batch)<>(select count(distinct lower(value)) from jsonb_array_elements_text(batch))
  then raise exception 'Check the selected categories.'; end if;
  input_name:=array_to_string(array(select jsonb_array_elements_text(batch)),' | ');
  if char_length(input_name)>256 then raise exception 'Select fewer categories.'; end if;
  update fulfillment_private.research_products p
   set data=jsonb_set(p.data,'{category}',to_jsonb(input_name))
   where p.store_id=sid and p.id=(request->>'id')::uuid and p.asin=request->>'asin'
    and coalesce(p.data->>'category',p.data#>>'{sheet,category}','')=request->>'previous';
  if not found then raise exception 'This product changed. Refresh and try again.'; end if;
  return jsonb_build_object('cat',input_name);
 end if;
 if operation in ('init','list','export','range','count') then
  if octet_length(f::text)>65536 or exists(
   select 1 from unnest(array['categories','seasons','occasions']) k
   where f ? k and jsonb_typeof(f->k)<>'array'
  ) then raise exception 'Invalid category filters'; end if;
  if g not between 0 and 4 or ordering not between 0 and 4 or jsonb_typeof(f) is distinct from 'object' then raise exception 'Invalid filters';end if;
  if operation='range' then
   if n not between 1 and 50000 then raise exception 'Select 1 to 50,000 products at a time'; end if;
   select coalesce(jsonb_agg(z.pid order by z.ord),'[]') into ids from (
    select * from research_internal.find_rows(sid,pid,f,q,ordering) a where research_internal.matches_flag(a.bits,g) order by a.ord limit n offset start_at
   ) z;
   if jsonb_array_length(ids)<>n then raise exception 'Selection outside this page'; end if;
   return jsonb_build_object('ids',ids);
  elsif operation='count' then
   return jsonb_build_object('count',(select count(*) from research_internal.find_rows(sid,pid,f,q,0) a where research_internal.matches_flag(a.bits,g)));
  end if;
  n:=greatest(1,least(n,case when operation='export' then 1000 else 200 end));
  with filtered as materialized (select * from research_internal.find_rows(sid,pid,f,q,ordering)),
  visible as (select * from filtered a where research_internal.matches_flag(a.bits,g) order by a.ord limit n offset start_at)
  select jsonb_build_object('counts',(select jsonb_build_array(count(*),count(*) filter(where (bits & 23)<>0),
     count(*) filter(where (bits & 2)<>0),count(*) filter(where (bits & 4)<>0),count(*) filter(where (bits & 8)<>0)) from filtered),
    'items',coalesce((select jsonb_agg(research_internal.row_data(c,r.data) order by v.ord)
      from visible v join research_internal.cards c on c.id=v.pid and c.store_id=sid
      join fulfillment_private.research_products r on r.id=c.id and r.store_id=sid),'[]'),
    'revision',active_rev) into result;
  if operation='export' then return result; end if;
  select coalesce(jsonb_agg(to_jsonb(z) order by z.rank,z.created,z.id),'[]') into page_data from (
   select p.id,p.name,count(m.product_id) as count,p.created_at as created,
    case lower(p.name) when 'ready to list' then 0 when 'needs review' then 1 else 2 end as rank
   from research_internal.pages p left join research_internal.members m on p.id=m.page_id and m.store_id=sid
   where p.store_id=sid group by p.id
  ) z;
  if rev is distinct from active_rev or operation='init' then
   -- Options are shared by the store and cached by the client for this revision.
   select coalesce(jsonb_object_agg(category_totals.label,category_totals.n),'{}'::jsonb) into batch from (
    select part.label,count(*) as n from research_internal.cards c
    cross join lateral (select distinct v as label from unnest(string_to_array(c.category,' | ')) v where v<>'') part
    where c.store_id=sid group by part.label
   ) category_totals;
   select jsonb_build_object(
    'cat',array(select k from jsonb_object_keys(batch) k order by k),
    'categoryCounts',batch,
    'supplier',array_remove(array_agg(distinct supplier),null),
    'ret',array_remove(array_agg(distinct returns),null),
    'band',array_remove(array_agg(distinct price) filter(where price !~ '^[0-9,.]+$'),null),
    'reviews',array_remove(array_agg(distinct reviews) filter(where reviews !~ '^[0-9,.]+$'),null),
    'warning',array_remove(array_agg(distinct warning) filter(where warning is not null),null)
   ) into choices from research_internal.cards where store_id=sid;
  end if;
  return result||jsonb_build_object('pages',page_data,'allCount',(select count(*) from research_internal.cards where store_id=sid),'options',choices);
 end if;
 if operation='get' then
  return public.research_products_worker('get',jsonb_build_object('actor',uid,'store_id',sid,'id',request->>'id'));
 end if;
 if operation in ('newPage','transfer') then
  destination:=nullif(request->>'dest','')::uuid;
  if destination is null then
   input_name:=btrim(request->>'name');
   if coalesce(char_length(input_name),0) not between 1 and 80 or lower(input_name)='all products' or
   exists(select 1 from research_internal.pages where store_id=sid and lower(name)=lower(input_name)) then raise exception 'Enter a new page name.'; end if;
   insert into research_internal.pages(store_id,name,created_by) values(sid,input_name,uid) returning id into destination;
  elsif not exists(select 1 from research_internal.pages where store_id=sid and id=destination) or destination=pid then
   raise exception 'Select another page in this store';
  end if;
  affected:=0;
  if operation='transfer' then
   ids:=request->'ids';
   if jsonb_typeof(ids) is distinct from 'array' or jsonb_array_length(ids) not between 1 and 50000 or
    (pid is null and request->>'move'='true') then raise exception 'Invalid selection';end if;
   select count(distinct c.id) into origin_count from jsonb_array_elements_text(ids) x(v)
    join research_internal.cards c on c.store_id=sid and c.id=x.v::uuid
    left join research_internal.members m on m.page_id=pid and m.product_id=c.id and m.store_id=sid
    where pid is null or m.product_id is not null;
   if origin_count<>jsonb_array_length(ids) then raise exception 'Selection changed. Refresh this page.';end if;
   with added as (
    insert into research_internal.members(store_id,page_id,product_id)
    select sid,destination,x.v::uuid from jsonb_array_elements_text(ids) with ordinality x(v,pos)
    order by x.pos on conflict do nothing returning product_id
   ), moved as (
    delete from research_internal.members m using added a where m.page_id=pid and m.store_id=sid
    and m.product_id=a.product_id and request->>'move'='true'
   ) select count(*) into affected from added;
  end if;
  if affected>0 or operation='newPage' then perform research_internal.bump(sid);end if;
  return jsonb_build_object('id',destination,'added',affected);
 end if;
 if operation in ('stage','finish','abort') then
  job_id:=(request->>'job')::uuid;
  if job_id is null then raise exception 'Missing import ID';end if;
  if operation='abort' then
   delete from research_internal.parts where store_id=sid and actor=uid and job=job_id;
   return jsonb_build_object('ok',true);
  elsif operation='finish' then
   return research_internal.finish_import(sid,uid,job_id,(request->>'parts')::integer);
  end if;
  batch:=request->'rows';part_no:=(request->>'part')::integer;
  if part_no is null or part_no not between 0 and 499 or jsonb_typeof(batch) is distinct from 'array' or jsonb_array_length(batch) not between 1 and 500
   or octet_length(batch::text)>1000000 then raise exception 'Invalid import batch'; end if;
  input_name:=batch->0->>'page';
  if coalesce(char_length(input_name),0) not between 1 and 80 or btrim(input_name)<>input_name or lower(input_name)='all products'
  then raise exception 'Invalid page name';end if;
  if exists(select 1 from jsonb_array_elements(batch) x(v)
    where x.v->>'page' is distinct from input_name or coalesce(x.v->>'a','') !~ '^[A-Z0-9]{10}$'
    or coalesce(x.v->>'pr','') not in ('Prime','Non-Prime','Unknown','')
    or coalesce(x.v->>'ret','') not in ('Returnable','Non-Returnable','Paid Returns','Paid Returnable','Unknown','')
    or coalesce(x.v->>'rowNo','') !~ '^[1-9][0-9]{0,7}$' or jsonb_typeof(x.v->'rowNo') is distinct from 'number'
    or char_length(x.v->>'t')>4096 or char_length(x.v->>'p')>120 or char_length(x.v->>'c')>120
    or char_length(x.v->>'warning')>512 or char_length(x.v->>'cat')>256
    or (coalesce(x.v->>'image','')<>'' and x.v->>'image' !~ '^https://(m[.]media-amazon[.]com|images-na[.]ssl-images-amazon[.]com)/images/[IP]/[-_.%+a-zA-Z0-9,]+[.](jpg|jpeg|png|webp|avif)$')
    or octet_length(x.v::text)>16000)
  then raise exception 'Check ASINs, images and source columns before importing.';end if;
  if part_no=0 then
   delete from research_internal.parts where received_at<now()-interval '24 hours';
   delete from research_internal.import_log where finished_at<now()-interval '30 days';
  end if;
  if not exists(select 1 from research_internal.import_log where store_id=sid and actor=uid and job=job_id) then
   insert into research_internal.parts(store_id,actor,job,part,products) values(sid,uid,job_id,part_no,batch)
    on conflict(store_id,actor,job,part) do update set products=excluded.products,received_at=now();
  end if;
  return jsonb_build_object('part',part_no,'rows',jsonb_array_length(batch));
 end if;
 raise exception 'Unsupported Research operation';
end
$function$
;
