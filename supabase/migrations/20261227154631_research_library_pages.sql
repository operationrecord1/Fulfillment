-- Existing supplier records remain canonical. Only the page being viewed is sent to the browser.
create schema research_internal;
revoke all on schema research_internal from public, anon, authenticated;
grant usage on schema research_internal to authenticated;

create table research_internal.pages (
 id uuid primary key default gen_random_uuid(),
 store_id uuid not null references public.stores(id) on delete cascade,
 name text not null check (char_length(name) between 1 and 80 and btrim(name)=name and lower(name)<>'all products'),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 unique (store_id,id)
);
create unique index research_page_title on research_internal.pages(store_id,lower(name));

-- Cached, small filtering columns. Rebuilt only when the corresponding product changes.
create table research_internal.cards (
 id uuid primary key references fulfillment_private.research_products(id) on delete cascade,
 store_id uuid not null references public.stores(id) on delete cascade,
 seq bigint generated always as identity,
 asin text not null,
 supplier text not null,
 title text not null,
 category text,
 price text,
 amount numeric,
 reviews text,
 rating numeric,
 review_floor numeric,
 prime text not null,
 returns text not null,
 warning text,
 flags integer not null,
 unique (store_id,id)
);
create index research_card_sequence on research_internal.cards(store_id,seq);
create index research_card_price on research_internal.cards(store_id,amount,seq);
create index research_card_ratings on research_internal.cards(store_id,review_floor desc,seq);
create index research_card_asin on research_internal.cards(store_id,asin);
create table research_internal.members (
 store_id uuid not null,
 page_id uuid not null,
 product_id uuid not null,
 seq bigint generated always as identity,
 primary key (page_id,product_id),
 foreign key (store_id,page_id) references research_internal.pages(store_id,id) on delete cascade,
 foreign key (store_id,product_id) references research_internal.cards(store_id,id) on delete cascade
);
create index research_member_sequence on research_internal.members(page_id,seq);
create index research_member_product on research_internal.members(store_id,product_id);

-- Multipart imports stay invisible until all batches are present. Re-uploading the same batch is safe.
create table research_internal.parts (
 store_id uuid not null, actor uuid not null, job uuid not null, part integer not null,
 products jsonb not null, received_at timestamptz not null default now(),
 primary key (store_id,actor,job,part)
);
create index research_parts_ttl on research_internal.parts(received_at);
create table research_internal.import_log (
 store_id uuid not null, actor uuid not null, job uuid not null, result jsonb not null,
 finished_at timestamptz not null default now(), primary key(store_id,actor,job)
);
alter table research_internal.pages enable row level security;
alter table research_internal.cards enable row level security;
alter table research_internal.members enable row level security;
alter table research_internal.parts enable row level security;
alter table research_internal.import_log enable row level security;
revoke all on all tables in schema research_internal from public,anon,authenticated;
revoke all on all sequences in schema research_internal from public,anon,authenticated;

-- Realtime transmits just the store and its revision. The product data stays private.
create table public.research_library_changes (
 store_id uuid primary key references public.stores(id) on delete cascade,
 revision bigint not null default 1,
 changed_at timestamptz not null default now()
);
alter table public.research_library_changes enable row level security;
revoke all on public.research_library_changes from public,anon,authenticated;
grant select on public.research_library_changes to authenticated;
create policy research_read_revision on public.research_library_changes for select to authenticated using (
 exists(select 1 from public.profiles p where p.user_id=(select auth.uid()) and p.is_active
 and (p.role='admin' or (p.role='staff' and p.store_id=research_library_changes.store_id)))
);
alter publication supabase_realtime add table public.research_library_changes;
create function research_internal.bump(s uuid) returns void language sql set search_path='' as $$
 insert into public.research_library_changes(store_id) values(s)
 on conflict(store_id) do update set revision=public.research_library_changes.revision+1, changed_at=clock_timestamp()
$$;
create function research_internal.changed() returns trigger language plpgsql set search_path='' as $$
declare sid uuid;
begin
 for sid in select distinct store_id from changed_products order by 1 loop perform research_internal.bump(sid); end loop;
 return null;
end
$$;
create function research_internal.floor_value(label text) returns numeric
 language sql immutable strict set search_path='' as $$
 select case when label ~* '^(up to|less than|under|below|<)' then 0
 else substring(replace(left(label,80),',','') from '[0-9]+[.]?[0-9]*')::numeric end
$$;
create function research_internal.project(product fulfillment_private.research_products)
 returns void language plpgsql set search_path='' as $$
declare d jsonb:=product.data; sh jsonb:=d->'sheet';
 title_value text:=coalesce(nullif(btrim(d->>'title'),''),sh->>'title','');
 cost text:=coalesce(nullif(d->>'price',''),nullif(sh->>'price',''));
 cnt text:=coalesce(nullif(d->>'ratingCount',''),nullif(sh->>'reviews',''));
 star numeric:=case when d->>'rating' ~ '^[0-5]([.][0-9]+)?$' then (d->>'rating')::numeric end;
 pr text:=coalesce(case d->>'prime' when 'true' then 'Prime' when 'false' then 'Non-Prime' end,nullif(sh->>'prime',''),'Unknown');
 ret text:=coalesce(case d->>'returnable' when 'false' then 'Non-Returnable' when 'true' then 'Returnable' end,case sh->>'returns' when 'Paid Returnable' then 'Paid Returns' else nullif(sh->>'returns','') end,'Unknown');
 warn text:=nullif(btrim(sh->>'warning'),'');
 bits integer:=0;
begin
 if warn is not null then bits:=bits|1; end if;
 if sh->>'photoIssue'='variant-changed' and nullif(d->>'image','') is null then bits:=bits|16; end if;
 if sh is not null and coalesce(sh->>'photoIssue','')<>'variant-changed' and coalesce(nullif(d->>'image',''),nullif(sh->>'image','')) is null then bits:=bits|32; end if;
 if (star>0 and star<4) or warn ~* '(below 4|under 4|< *4)' then bits:=bits|2; end if;
 if warn ~* '(frequent(ly)?[ -]return)' then bits:=bits|4; end if;
 if title_value='' or cost is null or lower(cost) in ('price not found','price unknown','price unavailable') or cnt is null or pr='Unknown' or ret='Unknown' then bits:=bits|8; end if;
 insert into research_internal.cards(id,store_id,asin,supplier,title,category,price,amount,reviews,rating,review_floor,prime,returns,warning,flags)
 values (product.id,product.store_id,product.asin,product.supplier,title_value,nullif(coalesce(d->>'category',sh->>'category'),''),cost,
 research_internal.floor_value(cost),cnt,star,research_internal.floor_value(cnt),pr,ret,warn,bits)
 on conflict(id) do update set title=excluded.title,asin=excluded.asin,supplier=excluded.supplier,category=excluded.category,price=excluded.price,amount=excluded.amount,
 reviews=excluded.reviews,rating=excluded.rating,review_floor=excluded.review_floor,prime=excluded.prime,returns=excluded.returns,warning=excluded.warning,flags=excluded.flags;
end
$$;
create function research_internal.sync_card() returns trigger language plpgsql set search_path='' as $$
begin perform research_internal.project(new);return new;end
$$;
create function research_internal.keep_origin() returns trigger language plpgsql set search_path='' as $$
begin
 if old.data ? 'sheet' and not (new.data ? 'sheet') then new.data:=new.data||jsonb_build_object('sheet',old.data->'sheet');end if;
 return new;
end
$$;
create trigger research_keep_origin before update of data on fulfillment_private.research_products for each row execute function research_internal.keep_origin();
create trigger research_card_upsert after insert or update of data,supplier,asin on fulfillment_private.research_products for each row execute function research_internal.sync_card();
create trigger research_notify_insert after insert on fulfillment_private.research_products referencing new table as changed_products for each statement execute function research_internal.changed();
create trigger research_notify_update after update on fulfillment_private.research_products referencing new table as changed_products for each statement execute function research_internal.changed();
create trigger research_notify_delete after delete on fulfillment_private.research_products referencing old table as changed_products for each statement execute function research_internal.changed();
do $$
declare rec fulfillment_private.research_products;
begin
 for rec in select * from fulfillment_private.research_products order by updated_at desc,id loop perform research_internal.project(rec); end loop;
end $$;
insert into public.research_library_changes(store_id) select distinct store_id from research_internal.cards;


create function research_internal.matches_flag(bits integer, g integer) returns boolean
 language sql immutable set search_path='' as $$
 select case g when 0 then true when 1 then (bits & 23)<>0 when 2 then (bits & 2)<>0
  when 3 then (bits & 4)<>0 when 4 then (bits & 8)<>0 else false end
$$;

create function research_internal.find_rows(s uuid, pgid uuid, f jsonb, q text, sorting integer)
 returns table(pid uuid,bits integer,ord bigint)
 language sql stable set search_path='' as $$
 select c.id,c.flags,row_number() over(order by
  case when sorting=1 then c.amount end asc nulls last,
  case when sorting=2 then c.amount end desc nulls last,
  case when sorting=3 then c.review_floor end desc nulls last,
  case when sorting=4 then c.rating end desc nulls last,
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
$$;

create function research_internal.row_data(c research_internal.cards, d jsonb)
 returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('id',c.id,'a',c.asin,'t',c.title,'supplier',c.supplier,
  'link','https://www.amazon.com/dp/'||c.asin,'p',c.price,'r',c.rating,'c',c.reviews,
  'cat',c.category,'pr',c.prime,'ret',c.returns,'warning',coalesce(c.warning,''),'bits',c.flags,
  'firstImage',coalesce(nullif(d->>'image',''),nullif(d#>>'{images,0}',''),d#>>'{sheet,image}'),
  'sheet',d#>>'{sheet,name}','rowNo',d#>'{sheet,rowNo}','duplicates',d#>'{sheet,duplicates}',
  'rawPr',d#>>'{sheet,rawPr}','rawRet',d#>>'{sheet,rawRet}','photoIssue',d#>>'{sheet,photoIssue}')
$$;

-- Write one canonical row per ASIN. Reuse existing product records without resetting supplier data.
create function research_internal.finish_import(s uuid, u uuid, j uuid, part_count integer)
 returns jsonb language plpgsql set search_path='' as $$
declare
 out_data jsonb; total integer; new_count integer; page_count integer;
 tab record; tab_id uuid; label text; pages_result jsonb:='[]'; target_name text;
begin
 select result into out_data from research_internal.import_log where store_id=s and actor=u and job=j;
 if found then return out_data; end if;
 if part_count is null or part_count not between 1 and 500 or
 (select count(*)<>part_count or min(part)<>0 or max(part)<>part_count-1
  from research_internal.parts where store_id=s and actor=u and job=j)
 then raise exception 'Incomplete import. Retry the missing batches.'; end if;
 select sum(jsonb_array_length(products)) into total from research_internal.parts where store_id=s and actor=u and job=j;
 if total>100000 then raise exception 'Import up to 100,000 rows at a time.'; end if;
 if (select count(distinct products->0->>'page') from research_internal.parts where store_id=s and actor=u and job=j)>100
 then raise exception 'Import up to 100 tabs at a time.';end if;
 with input as (
  select x.v, x.v->>'a' as asin,p.part,x.n
  from research_internal.parts p cross join lateral jsonb_array_elements(p.products) with ordinality x(v,n)
  where p.store_id=s and p.actor=u and p.job=j
 ), deduped as (
  select distinct on (asin) * from input order by asin,part,n
 )
 insert into fulfillment_private.research_products(store_id,asin,data,created_by)
 select s,a.asin,jsonb_strip_nulls(jsonb_build_object('asin',a.asin,'title',coalesce(a.v->>'t',''),
  'url','https://www.amazon.com/dp/'||a.asin,'sourceMethod','spreadsheet',
  'image',nullif(a.v->>'image',''),'rating',nullif(a.v->>'r','0'),
  'sheet',jsonb_build_object('name',a.v->>'sheet','rowNo',a.v->'rowNo','title',a.v->>'t',
   'price',a.v->>'p','reviews',a.v->>'c','prime',a.v->>'pr','returns',a.v->>'ret',
   'warning',a.v->>'warning','category',a.v->>'cat','duplicates',a.v->'duplicates',
   'rawPr',a.v->>'rawPr','rawRet',a.v->>'rawRet','photoIssue',nullif(a.v->>'photoIssue',''),
   'image',nullif(a.v->>'image','')))),u
 from deduped a order by a.part,a.n
 on conflict(store_id,supplier,asin) do nothing;
 get diagnostics new_count=row_count;
 for tab in
  select products->0->>'page' as name,min(part) as position from research_internal.parts
  where store_id=s and actor=u and job=j group by 1 order by 2
 loop
  label:=tab.name;
  select id,name into tab_id,target_name from research_internal.pages where store_id=s and lower(name)=lower(label);
  if not found then
   insert into research_internal.pages(store_id,name,created_by) values(s,label,u) returning id,name into tab_id,target_name;
  end if;
  with source_rows as (
   select distinct on (x.v->>'a') x.v->>'a' as asin,p.part,x.n
   from research_internal.parts p cross join lateral jsonb_array_elements(p.products) with ordinality x(v,n)
   where p.store_id=s and p.actor=u and p.job=j and p.products->0->>'page'=label
   order by x.v->>'a',p.part,x.n
  )
  insert into research_internal.members(store_id,page_id,product_id)
  select s,tab_id,c.id from source_rows x join research_internal.cards c on c.store_id=s and c.asin=x.asin and c.supplier='Amazon'
  order by x.part,x.n on conflict do nothing;
  get diagnostics page_count=row_count;
  pages_result:=pages_result||jsonb_build_object('id',tab_id,'name',target_name,'added',page_count);
 end loop;
 if new_count=0 then perform research_internal.bump(s); end if;
 out_data:=jsonb_build_object('total',total,'added',new_count,'pages',pages_result);
 insert into research_internal.import_log(store_id,actor,job,result) values(s,u,j,out_data);
 delete from research_internal.parts where store_id=s and actor=u and job=j;
 return out_data;
end
$$;


-- Derive the actor from the authenticated session, then use the same store check as single-product research.
create function research_internal.command(operation text, request jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $$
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
 if operation in ('init','newPage','transfer','stage','finish','abort') then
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
 if operation in ('init','list','export','range','count') then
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
   select jsonb_build_object(
    'cat',array_remove(array_agg(distinct category),null),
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
$$;
revoke all on all functions in schema research_internal from public,anon,authenticated;
grant execute on function research_internal.command(text,jsonb) to authenticated;
create function public.research_library(operation text, request jsonb default '{}'::jsonb)
 returns jsonb language sql security invoker set search_path='' as $$
 select research_internal.command(operation,request)
$$;
revoke all on function public.research_library(text,jsonb) from public,anon,authenticated;
grant execute on function public.research_library(text,jsonb) to authenticated;
notify pgrst,'reload schema';
