// Ported from the user-provided Amazon-to-eBay Assistant V22.1.
// Keep the approved inline template and description filters in sync.
  /** Structured rows that must be treated as invisible (case/punctuation insensitive). */
  const EXCLUDED_LABELS = ["brand", "brand name", "manufacturer", "manufacturer name", "asin"];

  function normalizeLabel(label) {
    return String(label ?? "")
      .replace(/[\u200e\u200f\u00a0]/g, " ")
      .replace(/[:\u2236]+/g, " ")
      .replace(/[.,;*]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function isExcludedLabel(label) {
    return EXCLUDED_LABELS.includes(normalizeLabel(label));
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function cleanLabel(label) {
    return String(label ?? "")
      .replace(/[\u200e\u200f]/g, "")
      .replace(/[:\s]+$/, "")
      .trim();
  }

  function filterAttributes(attributes) {
    return (attributes || [])
      .filter((a) => a && cleanLabel(a.label) && String(a.value ?? "").trim())
      .filter((a) => !isExcludedLabel(a.label));
  }

  /* ------------------------------------------------------------------ *
   * DESCRIPTION-ONLY structured-attribute blocklist.
   *
   * Applies to the rendered Product Details table of the Description
   * (Copy Description + eBay Description fill). It is intentionally SEPARATE
   * from EXCLUDED_LABELS / filterAttributes above, which are shared with the
   * Prompt path — Prompt output is unchanged.
   *
   * Matching is case-insensitive and CONTAINS-based on the FIELD LABEL only.
   * Values are never inspected, and About This Item bullet prose is never
   * touched, so a normal sentence mentioning a brand or a warranty survives.
   * ------------------------------------------------------------------ */
  const BLOCKED_DETAIL_TERMS = [
    "brand",
    "brand name",
    "manufacturer",
    "manufacturer name",
    "asin",
    "warranty",
    "guarantee",
  ];

  /** True when the LABEL contains any blocked term (case-insensitive). */
  function isBlockedDetailLabel(label) {
    const norm = normalizeLabel(label);
    if (!norm) return false;
    return BLOCKED_DETAIL_TERMS.some((term) => norm.includes(term));
  }

  const WEBSITE_OR_CONTACT_NAME =
    /\b(?:amazon|ebay|walmart|etsy|google|facebook|instagram|youtube|tiktok|twitter|pinterest|linkedin|reddit|aliexpress|temu|shopify|whatsapp|telegram|snapchat|discord|gmail|outlook|hotmail|yahoo|website|web\s*site|homepage|url|e-?mail|business\s*mail|mail\s*us|contact\s*us)\b/i;
  const DOMAIN_OR_URL =
    /(?:\b(?:https?|hxxps?|ftp):\/\/|\bmailto:|\bwww\d*\.|(?:^|[^@\w])(?:[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?\.)+(?:com|net|org|co|io|ai|app|biz|info|me|us|uk|ca|de|fr|au|store|shop|online|site|website|xyz|link|ly)(?:\b|[\/:?#]))/i;
  const EMAIL_ADDRESS = /\b[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+\b/i;
  // These identifiers must not appear anywhere in the eBay Description,
  // including Amazon's free-form bullets/standalone prose.
  const RESTRICTED_DESCRIPTION_TEXT =
    /\b(?:asin|brand(?:\s+name)?|manufacturer(?:\s+name)?)\b/i;

  function normalizedContactText(value) {
    return String(value ?? "")
      .replace(/[\u200b-\u200f\u2060\ufeff]/g, "")
      .replace(/[＠﹫]/g, "@")
      .replace(/[．。｡]/g, ".")
      .replace(/(?:\[|\(|\{|<)\s*\.\s*(?:\]|\)|\}|>)/g, ".")
      .replace(/(?:\[|\(|\{)\s*dot\s*(?:\]|\)|\})|\bdot\b/gi, ".")
      .replace(/(?:\[|\(|\{)\s*at\s*(?:\]|\)|\})/gi, "@")
      .replace(/&#0*64;|&commat;/gi, "@")
      .replace(/&#0*46;|&period;/gi, ".")
      .replace(/\s*([@.])\s*/g, "$1");
  }

  /** Conservative eBay-description safety gate for contact details and external destinations. */
  function containsWebsiteOrEmail(value) {
    const text = normalizedContactText(value);
    const compact = text.replace(/\s+/g, "");
    return (
      WEBSITE_OR_CONTACT_NAME.test(text) ||
      DOMAIN_OR_URL.test(text) ||
      EMAIL_ADDRESS.test(text) ||
      DOMAIN_OR_URL.test(compact) ||
      EMAIL_ADDRESS.test(compact)
    );
  }

  function containsRestrictedDescriptionText(value) {
    const text = normalizedContactText(value);
    return RESTRICTED_DESCRIPTION_TEXT.test(text) || containsWebsiteOrEmail(text);
  }

  /**
   * Product Details rows for the Description: the shared filter, plus the
   * blocklist. A blocked row is dropped whole — label AND value — so no empty
   * row is ever rendered.
   */
  function filterDescriptionAttributes(attributes) {
    return filterAttributes(attributes).filter(
      (a) =>
        !isBlockedDetailLabel(a.label) &&
        !containsRestrictedDescriptionText(a.label) &&
        !containsRestrictedDescriptionText(a.value),
    );
  }

  function filterDescriptionBullets(bullets) {
    return (bullets || []).filter((bullet) => {
      const text = String(bullet || "").trim();
      return text && !containsRestrictedDescriptionText(text);
    });
  }

  function filterDescriptionStandaloneText(value) {
    const text = String(value || "").trim();
    return text && !containsRestrictedDescriptionText(text) ? text : "";
  }

  function filterDescriptionContentBlocks(blocks) {
    return (blocks || [])
      .filter((block) => block && ["heading", "paragraph", "bullet"].includes(block.type))
      .map((block) => ({ type: block.type, text: String(block.text || "").trim() }))
      .filter((block) => block.text && !containsRestrictedDescriptionText(block.text));
  }

  const F = {
    title: "font-family:Arial,sans-serif;font-size:14px;font-weight:400;",
    label: "font-family:Arial,sans-serif;font-size:14px;font-weight:700;",
    value: "font-family:Arial,sans-serif;font-size:14px;font-weight:400;",
    heading: "font-family:Arial,sans-serif;font-size:24px;font-weight:700;",
    bullet: "font-family:Arial,sans-serif;font-size:14px;font-weight:400;",
  };

  /** Markdown table: first row, separator, remaining rows (matches the approved layout). */
  function attributesTable(attributes) {
    if (!attributes.length) return "";
    const labels = attributes.map((a) => `**${cleanLabel(a.label)}**`);
    const values = attributes.map((a) => String(a.value).trim());
    const lw = Math.max(...labels.map((l) => l.length));
    const vw = Math.max(...values.map((v) => v.length));
    const row = (i) => `| ${labels[i].padEnd(lw)} | ${values[i].padEnd(vw)} |`;
    const sep = `| ${"-".repeat(lw)} | ${"-".repeat(vw)} |`;
    const out = [row(0), sep];
    for (let i = 1; i < attributes.length; i += 1) out.push(row(i));
    return out.join("\n");
  }

  /** PROMPT ONLY: compact blank marker, then one plain `Field: Value` per line. */
  function buildPromptAttributesTable(attributes) {
    const rows = filterAttributes(attributes);
    if (!rows.length) return "";
    const fields = rows.map((a) => `${cleanLabel(a.label)}: ${String(a.value).trim()}`);
    return `|   |\n| - |\n\n${fields.join("\n")}`;
  }

  /** Normalized Description body (no Title) used by Copy Description, Copy Title & Description and Prompt. */
  function buildDescriptionPlainText(descriptionData, options) {
    const opts = options || {};
    const data = descriptionData || {};
    // Description output: blocked Product Details labels are removed here.
    const attributes = filterDescriptionAttributes(data.attributes);
    const bullets = filterDescriptionBullets(data.bullets);
    const blocks = [];
    const table = opts.promptFormat ? buildPromptAttributesTable(attributes) : attributesTable(attributes);
    if (table) blocks.push(table);
    if (bullets.length) {
      const heading = data.heading || "About this item";
      const gap = opts.promptFormat ? "\n\n" : "\n";
      blocks.push(`## ${heading}${gap}${bullets.map((b) => `- ${String(b).trim()}`).join("\n")}`);
    }
    const contentBlocks = filterDescriptionContentBlocks(data.contentBlocks);
    if (contentBlocks.length) {
      blocks.push(
        contentBlocks
          .map((block) => (block.type === "bullet" ? `- ${block.text}` : block.type === "heading" ? `## ${block.text}` : block.text))
          .join("\n\n"),
      );
    }
    const standaloneText = filterDescriptionStandaloneText(data.standaloneText);
    if (standaloneText) blocks.push(standaloneText);
    if (table && blocks.length > 1) return [blocks[0], "---", ...blocks.slice(1)].join("\n\n");
    return blocks.join("\n\n").trim();
  }

  function buildTitleAndDescriptionPlainText(title, descriptionData, options) {
    return `Title: ${title || ""}\n\n${buildDescriptionPlainText(descriptionData, options)}`.trim();
  }

  /**
   * Clipboard/Prompt-only plain-text description.
   *
   * This intentionally does not replace buildDescriptionPlainText(), which is
   * also used by the real eBay Description writer. Keeping the two paths
   * separate prevents clipboard presentation changes from affecting Fill
   * Details or Auto Fill All.
   */
  function buildClipboardDescriptionText(descriptionData) {
    const data = descriptionData || {};
    const attributes = filterDescriptionAttributes(data.attributes);
    const bullets = filterDescriptionBullets(data.bullets);
    const blocks = [];

    if (attributes.length) {
      blocks.push(
        [
          "Product Details",
          ...attributes.map((attribute) =>
            `${cleanLabel(attribute.label)}: ${String(attribute.value).trim()}`,
          ),
        ].join("\n"),
      );
    }

    if (bullets.length) {
      blocks.push(
        ["About this item", ...bullets.map((bullet) => `- ✓${String(bullet).trim()}`)].join("\n"),
      );
    }
    const contentBlocks = filterDescriptionContentBlocks(data.contentBlocks);
    if (contentBlocks.length) {
      blocks.push(
        contentBlocks
          .map((block) => (block.type === "bullet" ? `- ${block.text}` : block.text))
          .join("\n\n"),
      );
    }

    const standaloneText = filterDescriptionStandaloneText(data.standaloneText);
    if (standaloneText) blocks.push(standaloneText);

    return blocks.join("\n\n").trim();
  }

  function buildClipboardTitleAndDescriptionText(title, descriptionData) {
    const blocks = [`Title: ${title || ""}`];
    const description = buildClipboardDescriptionText(descriptionData);
    if (description) blocks.push(description);
    return blocks.join("\n\n").trim();
  }


  /* ------------------------------------------------------------------ *
   * DESCRIPTION TEMPLATE
   *
   * Port of the user-supplied responsive HTML template (flex-wrap based,
   * no image section). Every declaration lives ONLY inline — there is no
   * <style> block and no CSS classes carrying any styling at all, matching
   * the reference exactly. That's a deliberate simplification over the
   * previous table+<style> design, not just a stylistic choice: with
   * nothing but inline `style=""` attributes, there is no separate
   * stylesheet for eBay's own re-serialization to ever strip, so the
   * design surviving a save/reload is the default outcome rather than
   * something that needs a second, redundant styling layer to fall back
   * on. A couple of elements still carry a plain `class="aeb-*"` name with
   * NO css behind it — purely as an identification marker (used by the
   * "did our markup get shown as literal text" reload check), never for
   * styling.
   *
   * Responsive behaviour needs no @media breakpoints either: each Product
   * Details row is a full-width flex item with `flex:1 1 100%`, so exactly
   * one field appears on each line on every screen; inside a row, the label and value are themselves
   * flex items (`flex:1 1 43%` / `57%`) with their own `min-width`, so once
   * the row itself gets too narrow to fit both at their minimum widths,
   * they wrap onto their own lines (label above value). About This Item
   * bullets use the same flex-wrap technique at a smaller basis (360px),
   * so they naturally collapse to one column sooner. Type and spacing use
   * `clamp()` for the same reason; a duplicate plain `font-size`/`margin`/
   * `padding-bottom` declaration is kept immediately before each `clamp()`
   * one as a static fallback for anything that doesn't understand
   * `clamp()` — CSS keeps the last valid declaration, so a `clamp()`-aware
   * renderer uses the fluid value and everything else quietly uses the
   * fixed one instead of breaking.
   *
   * To swap in a different design, replace INLINE and renderTemplate()
   * together — they are meant to stay in lockstep.
   * ------------------------------------------------------------------ */

  /** The gold check badge carried inline in the source template. */
  const TICK =
    '<span aria-hidden="true" style="position:absolute;left:4px;top:11px;display:block;width:24px;height:24px;' +
    "border:1px solid #c89d3c;border-radius:50%;color:#b88b29;font-family:Arial,Helvetica,sans-serif;" +
    'font-size:14px;line-height:23px;font-weight:400;text-align:center;">\u2713</span>';

  const INLINE = {
    listing:
      "width:100%;max-width:none;min-width:0;box-sizing:border-box;margin:0;background:#fff;color:#24211d;" +
      "font:12px/1.55 Arial,Helvetica,sans-serif;font:clamp(12px,3.7vw,14px)/1.55 Arial,Helvetica,sans-serif;" +
      "white-space:normal;overflow-wrap:anywhere;word-wrap:break-word;",
    section: "box-sizing:border-box;min-width:0;padding:clamp(12px,4vw,24px) 3%;",
    headerWrap: "padding:0 0 20px;border-bottom:1px solid #c8a44d;",
    eyebrow:
      "margin:0 0 8px;color:#96752e;font-size:9px;font-size:clamp(9px,3vw,11px);line-height:1.45;font-weight:700;" +
      "letter-spacing:1.5px;letter-spacing:clamp(1.5px,0.75vw,3px);text-transform:uppercase;",
    headerTitle:
      "margin:0;font-size:18px;font-size:clamp(18px,6vw,24px);line-height:1.3;color:#171717;" +
      "overflow-wrap:anywhere;word-wrap:break-word;",
    rowsWrap: "display:flex;flex-wrap:wrap;min-width:0;width:100%;box-sizing:border-box;",
    row: "display:flex;flex-wrap:wrap;flex:1 1 100%;min-width:0;max-width:100%;box-sizing:border-box;border-bottom:1px solid #dedbd4;",
    rowLabel:
      "flex:1 1 43%;min-width:min(132px,100%);box-sizing:border-box;padding:clamp(8px,3vw,14px) clamp(6px,3vw,12px);" +
      "border-right:1px solid #dedbd4;font-weight:700;overflow-wrap:anywhere;word-wrap:break-word;",
    rowValue:
      "flex:1 1 57%;min-width:min(176px,100%);box-sizing:border-box;padding:clamp(8px,3vw,14px) clamp(6px,3vw,12px);" +
      "overflow-wrap:anywhere;word-wrap:break-word;color:#444;",
    aboutSection: "box-sizing:border-box;min-width:0;padding:clamp(12px,4vw,20px) 3% clamp(20px,6vw,32px);",
    aboutTitle:
      "margin:0 0 16px;margin:0 0 clamp(16px,6vw,24px);padding-bottom:12px;padding-bottom:clamp(12px,4vw,17px);" +
      "border-bottom:1px solid #c8a44d;font-size:15px;font-size:clamp(15px,5vw,18px);line-height:1.45;font-weight:400;" +
      "letter-spacing:1px;letter-spacing:clamp(1px,0.5vw,1.8px);text-transform:uppercase;",
    // Intentionally one vertical column: each complete bullet is followed by
    // the next bullet on its own line, at every screen width.
    aboutList: "display:block;min-width:0;margin:0;padding:0;list-style:none;",
    aboutLi:
      "position:relative;display:block;width:100%;min-width:0;max-width:100%;box-sizing:border-box;margin:0;" +
      "padding:clamp(8px,3vw,10px) clamp(6px,3vw,12px) clamp(8px,3vw,10px) 38px;overflow-wrap:anywhere;word-wrap:break-word;",
    strong: "color:#24211d;font-weight:700;",
    noteSection:
      "box-sizing:border-box;min-width:0;padding:clamp(12px,4vw,20px) 3% clamp(20px,6vw,32px);color:#3c3932;" +
      "font-size:13px;font-size:clamp(13px,3.5vw,14px);line-height:1.7;overflow-wrap:anywhere;word-wrap:break-word;",
    noteP: "margin:0;",
    richSection: "box-sizing:border-box;min-width:0;padding:clamp(12px,4vw,20px) 3% clamp(20px,6vw,32px);color:#3c3932;overflow-wrap:anywhere;word-wrap:break-word;",
    richHeading: "margin:0 0 14px;color:#171717;font-size:18px;font-size:clamp(18px,5vw,22px);line-height:1.35;font-weight:700;",
    richParagraph: "margin:0 0 14px;line-height:1.65;",
    richList: "display:block;min-width:0;margin:0 0 14px;padding:0;list-style:none;",
  };

  /** One Product Details row: a flex item holding a label cell and a value cell, each their own flex item. */
  function attributeRow(label, value) {
    return (
      `<div style="${INLINE.row}">` +
      `<div style="${INLINE.rowLabel}">${label}</div>` +
      `<div style="${INLINE.rowValue}">${value}</div>` +
      `</div>`
    );
  }

  /**
   * Renders the template.
   * `attributes` is an array of { label, value } with both already escaped and
   * already filtered — the blocklist runs before this point.
   * `bullets` is an array of already-escaped bullet HTML.
   */
  function renderContentBlocks(contentBlocks) {
    const blocks = contentBlocks || [];
    const rendered = [];
    let bulletGroup = [];
    const flushBullets = () => {
      if (!bulletGroup.length) return;
      rendered.push(`<ul style="${INLINE.richList}">${bulletGroup.map((b) => `<li style="${INLINE.aboutLi}">${TICK}${b}</li>`).join("")}</ul>`);
      bulletGroup = [];
    };
    blocks.forEach((block) => {
      if (block.type === "bullet") {
        bulletGroup.push(block.html);
        return;
      }
      flushBullets();
      if (block.type === "heading") rendered.push(`<h2 style="${INLINE.richHeading}">${block.html}</h2>`);
      else rendered.push(`<p style="${INLINE.richParagraph}">${block.html}</p>`);
    });
    flushBullets();
    return rendered.length ? `<section class="aeb-book" style="${INLINE.richSection}">${rendered.join("")}</section>` : "";
  }

  function renderTemplate({ attributes, aboutHeading, bullets, extraText, contentBlocks }) {
    const attrs = attributes || [];
    const blocks = [];

    if (attrs.length) {
      blocks.push(
        `<section class="aeb-details" style="${INLINE.section}">` +
          `<div style="${INLINE.headerWrap}">` +
          `<p style="${INLINE.eyebrow}">Essential Specifications</p>` +
          `<h2 style="${INLINE.headerTitle}">Product Details</h2>` +
          `</div>` +
          `<div style="${INLINE.rowsWrap}">${attrs.map((a) => attributeRow(a.label, a.value)).join("")}</div>` +
          `</section>`,
      );
    }

    if (bullets && bullets.length) {
      blocks.push(
        `<section class="aeb-about" style="${INLINE.aboutSection}">` +
          `<h2 style="${INLINE.aboutTitle}">${aboutHeading}</h2>` +
          `<ul style="${INLINE.aboutList}">${bullets.map((b) => `<li style="${INLINE.aboutLi}">${TICK}${b}</li>`).join("")}</ul>` +
          `</section>`,
      );
    }

    if (extraText) {
      blocks.push(`<section class="aeb-note" style="${INLINE.noteSection}"><p style="${INLINE.noteP}">${extraText}</p></section>`);
    }

    const richContent = renderContentBlocks(contentBlocks);
    if (richContent) blocks.push(richContent);

    if (!blocks.length) return "";
    return `<div class="aeb-listing" style="${INLINE.listing}">${blocks.join("")}</div>`;
  }

  /**
   * Bullets in the reference template lead with a bold caps label
   * ("<strong>THE CLASSIC:</strong> Everyone knows..."). Amazon supplies that
   * lead-in as plain text, so re-create it when the bullet clearly has one.
   * Operates on already-escaped HTML; bullets without a lead-in are untouched.
   */
  function emphasizeBulletLead(escaped) {
    const m = String(escaped).match(/^([^:<]{2,60}):\s+([\s\S]+)$/);
    if (!m) return escaped;
    const lead = m[1].trim();
    if (!lead || lead.split(/\s+/).length > 8) return escaped;
    if (/https?|www\.|\d+\s*$/i.test(lead)) return escaped;
    const letters = lead.replace(/[^A-Za-z]/g, "");
    if (!letters) return escaped;
    const upperRatio = letters.replace(/[^A-Z]/g, "").length / letters.length;
    if (upperRatio < 0.6) return escaped; // ordinary sentence, leave alone
    return `<strong style="${INLINE.strong}">${lead}:</strong> ${m[2]}`;
  }

  /**
   * Rich (text/html) twin of buildDescriptionPlainText, rendered through the
   * template above.
   *
   * Product Details rows are filtered by filterDescriptionAttributes(), so any
   * label containing Brand / Brand Name / Manufacturer / Manufacturer Name /
   * ASIN / Warranty / Guarantee is dropped whole — label and value together.
   * About This Item bullets are never filtered.
   */
  function buildDescriptionHTML(descriptionData) {
    const data = descriptionData || {};
    const attributes = filterDescriptionAttributes(data.attributes).map((a) => ({
      label: escapeHTML(cleanLabel(a.label)),
      value: escapeHTML(String(a.value).trim()),
    }));
    const bullets = filterDescriptionBullets(data.bullets)
      .map((b) => emphasizeBulletLead(escapeHTML(String(b).trim())));

    const safeStandaloneText = filterDescriptionStandaloneText(data.standaloneText);
    const contentBlocks = filterDescriptionContentBlocks(data.contentBlocks).map((block) => ({
      type: block.type,
      html: escapeHTML(block.text),
    }));
    const extraText = safeStandaloneText
      ? escapeHTML(safeStandaloneText).replace(/\n+/g, "<br/>")
      : "";

    return renderTemplate({
      attributes,
      aboutHeading: escapeHTML(data.heading || "About This Item"),
      bullets,
      extraText,
      contentBlocks,
    });
  }

  function buildTitleAndDescriptionHTML(title, descriptionData) {
    return `<div style="${F.value}max-width:900px;"><div style="${F.title}margin:0 0 16px;">Title: ${escapeHTML(
      title || "",
    )}</div>${buildDescriptionHTML(descriptionData)}</div>`;
  }


export {buildDescriptionHTML,filterDescriptionAttributes,filterDescriptionBullets};
