# eBay Messages workspace

The Messages route uses the authenticated Supabase ebay-messages function. The server checks the active staff/admin profile and store before using that store's eBay token. Apply supabase/message-context.sql before deploying the function; only service_role may execute its metadata RPC.

The three-panel view follows the observed eBay inbox. Original mailbox and notification-bag images are referenced from eBay's CDN. Customer avatars use initials because the official Commerce Message API does not provide profile photos; the configured store logo is used for seller replies. No generated artwork is used.

Conversations refresh every 15 seconds while visible; inbox refresh is every 60 seconds. This is polling, not push delivery. Drafts persist between threads while this page remains mounted. They are not saved after leaving/reloading the workspace. Sending never automatically retries after an unconfirmed response. Successful sends are shown immediately while the provider history catches up.

Sent resolves the latest seller message in each conversation, including when the buyer replied later. Scrolling loads more provider pages. Search scans additional pages in the selected folder and matches buyer, product title, latest message and linked order IDs; it is not full-history body search. Order links are matched by both listing ID and buyer, and multiple matching orders are shown rather than guessed.

## Verification

Install test-only dependencies outside this repository:

    npm install --prefix ../message-tests jsdom@26.1.0 typescript@5.9.3

Set NODE_PATH to that directory's node_modules and run:

    node --test messages.test.cjs messages-api.test.cjs

14 targeted tests cover thread/draft isolation, refresh focus, reply acceptance, duplicate submission, uncertain delivery, stale responses, sandboxed HTML, authorization, input validation, archived threads and Sent metadata. Desktop and 390px mobile fixture views were checked visually. No customer message was sent for testing.

Existing dashboard-navigation.test.cjs fails with investor is not defined in its test harness; dashboard.js and that test are unchanged by this work. Other selected navigation/transition tests pass. The design detector also reports pre-existing landing-page findings in index.html; the Messages-only boot override and cache versions do not change that landing page.
