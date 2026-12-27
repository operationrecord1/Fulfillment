-- Keep page membership checks scoped to the store even with thousands of rows.
create index research_members_by_store_page on research_internal.members(store_id, page_id);
create index research_pages_by_creator on research_internal.pages(created_by);

-- Only the scoped RPC can operate on the internal storage. A future table grant
-- must not let a signed-in client read whole stores or unfinished upload parts.
create policy research_cards_private on research_internal.cards
  as restrictive for all to anon, authenticated using (false) with check (false);
create policy research_pages_private on research_internal.pages
  as restrictive for all to anon, authenticated using (false) with check (false);
create policy research_members_private on research_internal.members
  as restrictive for all to anon, authenticated using (false) with check (false);
create policy research_parts_private on research_internal.parts
  as restrictive for all to anon, authenticated using (false) with check (false);
create policy research_import_log_private on research_internal.import_log
  as restrictive for all to anon, authenticated using (false) with check (false);
