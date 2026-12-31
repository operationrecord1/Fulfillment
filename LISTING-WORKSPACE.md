# Listing workspace — verified behavior

- Catalog: authenticated Trading API GetMyeBaySelling ActiveList, 200 items/page. Full scans stage under a fixed scan ID. Missing totals, changed totals, duplicate/count mismatches, and failed pages cannot remove active items.
- On validated completion, absent active IDs are marked catalog_present=false and removed from the Active list. Historical rows and order image snapshots remain available. Added/restored/removed IDs and selling-price changes are retained in the private change log.
- Baseline full scan every 30 minutes; existing listing notifications may request earlier reconciliation. This is eventual sync, not an instant guarantee.
- Analytics refresh target is every 12 hours after a complete traversal. Provider quotas may delay it. The displayed metrics are the provider's last-30-day report, not lifetime counters.
- Supplier ASIN/URL and raw buying price are editable in Edit Supplier. Expected cost = round(raw buying price * 1.08, 2). Expected profit = selling price - expected cost, before eBay fees.
- Selling price is the actual eBay value refreshed by catalog sync. Use the eBay Listing link to edit on eBay; there is no untested price-write endpoint.
- Last Sale comes from imported order creation dates; no date is fabricated when no imported sale is found.
- Missing order images are independently recovered with authenticated GetItem (3 items/batch, retry cooldown 24h), saved into listing records, and copied into immutable order presentation snapshots.
- Example: 237192310679 / B0B96DQH8V / raw cost 17.99 / cost incl. 8% 19.43 / selling price at verification 30.99 / estimated profit 11.56.
- Original failure: GraphQL sellerListingSearch returned HTTP 200 with RATE_LIMITED. The worker previously logged only HTTP 200 and backed off, leaving 2,993 active mirror rows.

## Listings navigation and policy evidence

- Active Listings shows product counts after search, across all pages. Each active item ID contributes once. On Hold takes priority over its stock quantity. Other listings with available units appear In Stock. Zero verified stock means Out of Stock. Unknown stock is visible only in All Products.
- The stock filters have direct routes under `#workspace/listings/` named `in-stock`, `out-of-stock` and `on-hold`. Untracked Products means an active listing with no linked supplier ASIN. It may also have a policy hold.
- Performance uses the existing eBay traffic data. Scheduled Revisions has no scheduler or write action. Multiple Products prepares a review queue for this page session. Only a confirmed draft save advances to the next product. Product Finder opens Research.
- Apply `supabase/listing-policy-stock.sql` after the current workspace and sync functions. The migration checks their definitions and retains the store and worker access checks. Deploy the matching ebay-sync code before publishing the navigation. The user-facing page calls the existing authorized RPC. Never add seller-specific IDs or case information to static assets.
- Policy evidence comes from eBay's [on-hold signals](https://developer.ebay.com/develop/api/traditional-order-management-apis/release-notes) and [GetItem](https://developer.ebay.com/devzone/xml/docs/reference/ebay/GetItem.html). A private Seller Hub observation can supply a disposition or reason that the API does not return. A normal bulk title, an ordinary API error or being hidden for zero stock cannot clear or create a policy hold.
- The existing catalog scan checks recent seller events and up to twelve targeted items, at most three per page. Findings publish only with a complete snapshot. A verified active GetItem response can clear a previously API-confirmed hold. An uncorroborated Seller Hub observation stays until an explicit clearance or independent confirmation. A listing absent from the active catalog does not appear in the filters. A last confirmed state can lag Seller Hub.
