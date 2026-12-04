# Description import verification

Scope: description extraction and editor only.

## Reference inspection
All five user URLs were opened on Amazon and imported through AutoDS Single Product → Add as Draft. No listings were published.
- B0FLYG7S67: narrative + seven bullets.
- B0DGTQT6L9: five bullets; AutoDS additionally included A+ FAQs.
- B07XYZ28YP: five bullets; AutoDS included other-product comparison prices/reviews. Those are outside the Commerce Automation allowlist and are intentionally excluded.
- B0006BKG84: narrative + three duplicate bullets in AutoDS; collection deduplicates to one.
- B0BMQPNBX5: current Amazon page contains narrative and a Review paragraph; not a missing-description example.

## Rules
Ported Commerce Automation (57) source allowlist and book/media fallback rules; ported Amazon-to-eBay Assistant V22.1 description template and filters. Corrected its contact-filter false positive where ordinary word “at” became @ and discarded a complete media paragraph.
No A+ comparison tables, recommendations, AI-generated copy, or borrowed descriptions. Books use verified title only. Media uses narrative and overview rows only. Missing, loading, conflicting content are distinct.

## Dependencies
- LinkeDOM 0.18.12 worker vendored from npm; SHA-512 integrity checked.
- DOMPurify 3.5.1 vendored from npm; SHA-512 integrity checked.
- Description editing uses native browser rich-text commands in a script-disabled iframe, with sanitized paste/source and a plain HTML source fallback.

## Automated verification
24 tests cover import identity, normal/details-only/book/media/missing/collapsed/duplicate/conflict/loading/contact filtering and existing listing payload validation.

## Live verification
Five actual Amazon HTML responses parsed. AutoDS imported all five as drafts. Supabase direct URL import returned HTTP 503 from Amazon; this path is not passed. Saved-page import succeeded on the live site. Ray-Ban draft 002c2c07-0887-4646-a268-c7dcc78cd679 saved/reopened with seven bullets and approved template. Edit, undo, redo, source and preview verified. Book search encountered Amazon human verification and was not bypassed; book behavior verified with fixtures. 390px layout passed; 240px minimum-width overflow found and corrected.

Media saved-source import also verified live. Media paragraph and heading boundaries are preserved in the final parser.
