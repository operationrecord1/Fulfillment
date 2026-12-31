# eBay Messages workspace

The Messages route uses the authenticated Supabase ebay-messages function. The server checks the active staff/admin profile and store before using that store's eBay token. Apply supabase/message-context.sql before deploying the function; only service_role may execute its metadata RPC.

The three-panel view follows the observed eBay inbox. Original mailbox and notification-bag images are referenced from eBay's CDN. Customer avatars use initials because the official Commerce Message API does not provide profile photos; the configured store logo is used for seller replies. No generated artwork is used.

Use Resync beside Search to reload the current folder and open conversation from eBay. This workspace uses a manual snapshot without polling or visibility refresh. The current rows stay visible during resync, and an unsuccessful list request leaves the last snapshot available. Loading a folder, selecting a row and resyncing never mark messages read. Explicitly opening an unread conversation marks it read after the content loads.

The two unread folders also check the provider's unread count on each conversation because an UNREAD request can include read notifications. An explicit zero takes priority over the latest message. If the count is absent, the list checks the conversation status and the incoming message's readStatus. Check older messages requests the next provider page without automatically scanning an entire mailbox of read notices.

Select all, Select read and Select unread apply to the loaded matches in the current view. The folder menu browses views when nothing is selected. During selection, Move to offers the provider locations Inbox, Archive and Deleted. Only confirmed updates are reflected in the list. Undo requests the previous read state or location for each successful change. Unchanged conversations receive no update.

Drafts persist between threads while this page remains mounted. They are not saved after leaving/reloading the workspace. Sending never automatically retries after an unconfirmed response. Successful sends are shown immediately while the provider history catches up.

Sent resolves the latest seller message in each conversation, including when the buyer replied later. Scrolling prefetches older provider pages, preserves the visible row, retries the same cursor after errors and skips exhausted sources. The mixed Inbox merges member/notification pages by their chronological boundaries, so older member threads do not jump backward when newer notification pages arrive. Search scans additional pages in the selected folder and matches buyer, product title, latest message and linked order IDs; it is not full-history body search. Order links are matched by both listing ID and buyer, and multiple matching orders are shown rather than guessed.

## Conversation pane

The right pane uses message-reader.js and message-reader.css. The existing workspace still owns navigation, mailbox data, drafts, uploads and eBay writes. Member links preserve safe targets and use Orders action colors (#2678d9, hover #174780). Notification HTML remains sandboxed with eBay’s inline styling. Find in conversation highlights member text and shows matching notification text separately so the original notification stays intact.

Select a member name to see their details. Select the product title or order number to open eBay. Order details uses the same signed-in store and read-only lookup as Orders. The pane checks the linked order ID and any available buyer and listing identifiers before showing status. When the lookup is unavailable the original order number remains usable. Resync refreshes the order context.

Quick Message inserts editable text into a draft. Review it and use Send or Ctrl/Command + Enter to submit. The input follows the Store name focus style and Send turns charcoal when the reply has text. Templates can be saved, edited, imported and shared as files. Follow-up flags and saved templates are local to the signed-in user and store in this browser. With storage unavailable, they last only for the current view. The follow-up list shows flagged conversations loaded in the current folder.

Timestamps use en-US America/Los_Angeles, matching this store's configured eBay reporting timezone and handling daylight saving time. Image-only messages have no text bubble. Images open in a full-viewport modal with a white top-right close button, Escape/backdrop close and focus restoration.

The composer supports up to five JPG/PNG/GIF/WebP images, up to 5 MB each. eBay's documented sendMessage flow requires accompanying message text. Images remain in per-thread drafts until sent or removed. The authenticated message_image action validates file type, signature and size, then uploads to eBay Media API using the existing sell.inventory scope. Only valid eBay image URLs are accepted in replies. Upload failures preserve the draft and never call sendMessage; ambiguous send failures retain duplicate-send protection. No new storage bucket or public file access was introduced.

## Verification

Install test-only dependencies outside this repository:

    npm install --prefix ../message-tests jsdom@26.1.0 typescript@5.9.3

Set NODE_PATH to that directory's node_modules and run:

    node --test messages.test.cjs messages-api.test.cjs

Targeted tests cover unread views, selection, resync, partial failures, undo, pagination, thread and draft isolation, refresh focus, reply acceptance, duplicate submission, uncertain delivery, stale responses, sandboxed HTML, authorization, input validation, archived threads and Sent metadata. Reader tests also cover conversation search, follow-up, order matching and template insertion. Use fixtures for write operations. To inspect the live reader without changing unread counts, open an already read conversation.

Existing dashboard-navigation.test.cjs fails with investor is not defined in its test harness; dashboard.js and that test are unchanged by this work. Other selected navigation/transition tests pass. The design detector also reports pre-existing landing-page findings in index.html; the Messages-only boot override and cache versions do not change that landing page.
