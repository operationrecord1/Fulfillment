# eBay Messages workspace

The Messages route uses the authenticated Supabase ebay-messages function. The server checks the active staff/admin profile and store before using that store's eBay token. Apply supabase/message-context.sql before deploying the function; only service_role may execute its metadata RPC.

The three-panel view follows the observed eBay inbox. Original mailbox and notification-bag images are referenced from eBay's CDN. Customer avatars use initials because the official Commerce Message API does not provide profile photos; the configured store logo is used for seller replies. No generated artwork is used.

Messages are a manual snapshot: no polling, subscriptions or visibility refresh. Use Refresh or reload to retrieve new messages. Opening an already cached thread does not fetch new messages. Explicit sends and read/archive actions still synchronize with eBay. Drafts persist between threads while this page remains mounted. They are not saved after leaving/reloading the workspace. Sending never automatically retries after an unconfirmed response. Successful sends are shown immediately while the provider history catches up.

Sent resolves the latest seller message in each conversation, including when the buyer replied later. Scrolling prefetches older provider pages, preserves the visible row, retries the same cursor after errors and skips exhausted sources. The mixed Inbox merges member/notification pages by their chronological boundaries, so older member threads do not jump backward when newer notification pages arrive. Search scans additional pages in the selected folder and matches buyer, product title, latest message and linked order IDs; it is not full-history body search. Order links are matched by both listing ID and buyer, and multiple matching orders are shown rather than guessed.

Member message links preserve their targets; unsafe schemes and active HTML are removed. Notification HTML remains sandboxed. Member content links use Orders action colors (#2678d9, hover #174780); notification buttons retain eBay’s original inline styling; Send uses the observed eBay blue (#006efc). Names/product titles keep their color on hover; native helper tooltips are removed. Order-ID styling is unchanged.

Timestamps use en-US America/Los_Angeles, matching this store's configured eBay reporting timezone and handling daylight saving time. Image-only messages have no text bubble. Images open in a full-viewport modal with a white top-right close button, Escape/backdrop close and focus restoration.

The composer supports up to five JPG/PNG/GIF/WebP images, up to 5 MB each. eBay's documented sendMessage flow requires accompanying message text. Images remain in per-thread drafts until sent or removed. The authenticated message_image action validates file type, signature and size, then uploads to eBay Media API using the existing sell.inventory scope. Only valid eBay image URLs are accepted in replies. Upload failures preserve the draft and never call sendMessage; ambiguous send failures retain duplicate-send protection. No new storage bucket or public file access was introduced.

## Verification

Install test-only dependencies outside this repository:

    npm install --prefix ../message-tests jsdom@26.1.0 typescript@5.9.3

Set NODE_PATH to that directory's node_modules and run:

    node --test messages.test.cjs messages-api.test.cjs

24 targeted tests cover thread/draft isolation, refresh focus, reply acceptance, duplicate submission, uncertain delivery, stale responses, sandboxed HTML, authorization, input validation, archived threads and Sent metadata. Desktop and 390px mobile fixture views were checked visually. No customer message was sent for testing.

Existing dashboard-navigation.test.cjs fails with investor is not defined in its test harness; dashboard.js and that test are unchanged by this work. Other selected navigation/transition tests pass. The design detector also reports pre-existing landing-page findings in index.html; the Messages-only boot override and cache versions do not change that landing page.
