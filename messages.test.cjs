const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
const source = ["ebay-presentation.js", "message-reader.js", "workspace-utilities.js"]
  .map((file) => fs.readFileSync(__dirname + "/" + file, "utf8")).join("\n");
const wait = () => new Promise((r) => setTimeout(r, 0));
const msg = (id, who, text, date = "2026-12-09T12:00:00Z") => ({
  messageId: id,
  senderUsername: who,
  recipientUsername: who === "shop" ? "buyer-a" : "shop",
  messageBody: text,
  createdDate: date,
});
function setup(handler, services = {}, customize) {
  const dom = new JSDOM('<main class="workspace-utility"></main>', {
    url: "https://fulfilment.site",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const w = dom.window,
    d = w.document,
    calls = [];
  let timer;
  w.setInterval = (fn) => ((timer = fn), 1);
  w.clearInterval = () => {};
  const members = ["a", "b"].map((id) => ({
    conversationId: id,
    referenceId: "item-" + id,
    latestMessage: msg("latest-" + id, "buyer-" + id, "Question " + id),
    context: {
      title: "Product " + id,
      image: "https://i.ebayimg.com/images/product.jpg",
      orders: [{ id: "12-34567-89012" }],
    },
  }));
  const threads = {
    a: {
      messages: [
        msg("one", "shop", "Seller answer"),
        msg("two", "buyer-a", "Buyer question"),
      ],
      conversationStatus: "ACTIVE",
      offset: 0,
    },
    b: {
      messages: [msg("three", "buyer-b", "Another question")],
      conversationStatus: "ACTIVE",
      offset: 0,
    },
    e: {
      messages: [
        msg(
          "email",
          "eBay",
          "<h1>We sent your payout</h1><p>Payment details</p>",
        ),
      ],
      conversationStatus: "ACTIVE",
      offset: 0,
    },
  };
  customize?.(members);
  const client = {
    ...services,
    functions: {
      invoke: async (_, { body }) => {
        calls.push(body);
        const custom = await handler?.(body, threads);
        if (custom) return custom;
        if (body.action === "message_list")
          return {
            data: {
              seller: "shop",
              storeLogo: "https://i.ebayimg.com/store-logo.png",
              conversations:
                body.type === "FROM_EBAY"
                  ? [
                      {
                        conversationId: "e",
                        conversationTitle: "We sent your payout",
                        latestMessage: msg(
                          "email",
                          "eBay",
                          "<p>Payment details</p>",
                        ),
                      },
                    ]
                  : members,
            },
          };
        if (body.action === "message_thread")
          return { data: structuredClone(threads[body.id]) };
        if (body.action === "message_reply")
          return { data: { sent: true, messageId: "accepted" } };
        return { data: { updated: true } };
      },
    },
  };
  w.URL.createObjectURL = () => "blob:https://fulfilment.site/test-image";
  w.URL.revokeObjectURL = () => {};
  w.HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.onclose?.();
  };
  w.eval(source);
  const cleanup = w.WorkspaceUtilities.mount(
    d.querySelector("main"),
    "messages",
    client,
    "store",
  );
  const click = async (id) => {
    [...d.querySelectorAll(".message-entry")]
      .find((x) => x.textContent.includes(id))
      .click();
    await wait();
    await wait();
  };
  const type = (text) => {
    const el = d.querySelector("textarea");
    el.value = text;
    el.dispatchEvent(new w.Event("input"));
    return el;
  };
  return {
    w,
    d,
    calls,
    threads,
    click,
    type,
    poll: () => d.querySelector(".utility-refresh").onclick(),
    hasTimer: () => Boolean(timer),
    close: () => {
      cleanup();
      w.close();
    },
  };
}
test("folder list, original mailbox, product and order links, incoming/outgoing identities", async () => {
  const t = setup();
  await wait();
  assert.equal(t.d.querySelectorAll("nav button").length, 8);
  assert.match(t.d.querySelector(".message-mailbox").src, /GD4AAOSwCYBlzRIZ/);
  await t.click("Product a");
  assert.equal(t.d.querySelectorAll(".incoming").length, 1);
  assert.equal(t.d.querySelectorAll(".outgoing").length, 1);
  assert.match(t.d.querySelector(".outgoing img").src, /store-logo/);
  assert.equal(
    t.d.querySelector(".message-order-link a").href,
    "https://www.ebay.com/ord/show?orderid=12-34567-89012",
  );
  t.close();
});
test("drafts stay with their own conversation including cached switches", async () => {
  const t = setup();
  await wait();
  await t.click("Product a");
  t.type("Draft A");
  await t.click("Product b");
  assert.equal(t.d.querySelector("textarea").value, "");
  t.type("Draft B");
  await t.click("Product a");
  assert.equal(t.d.querySelector("textarea").value, "Draft A");
  await t.click("Product b");
  assert.equal(t.d.querySelector("textarea").value, "Draft B");
  t.close();
});
test("manual refresh preserves draft focus and selection", async () => {
  const t = setup();
  await wait();
  await t.click("Product a");
  const input = t.type("Work in progress");
  input.focus();
  input.setSelectionRange(4, 4);
  t.threads.a.messages.push(msg("new", "buyer-a", "Follow-up"));
  await t.poll();
  assert.equal(t.d.activeElement, t.d.querySelector("textarea"));
  assert.equal(t.d.querySelector("textarea").value, "Work in progress");
  assert.equal(t.d.querySelector("textarea").selectionStart, 4);
  assert.match(t.d.querySelector(".message-timeline").textContent, /Follow-up/);
  t.close();
});
test("confirmed reply displays immediately and only one send occurs on double submit", async () => {
  let finish;
  const t = setup((b) =>
    b.action === "message_reply" ? new Promise((r) => (finish = r)) : null,
  );
  await wait();
  await t.click("Product a");
  t.type("Thanks for checking");
  const form = t.d.querySelector("form");
  form.dispatchEvent(new t.w.Event("submit", { cancelable: true }));
  form.dispatchEvent(new t.w.Event("submit", { cancelable: true }));
  await wait();
  assert.equal(t.calls.filter((x) => x.action === "message_reply").length, 1);
  finish({ data: { sent: true, messageId: "reply" } });
  await wait();
  await wait();
  assert.equal(t.d.querySelector("textarea").value, "");
  assert.equal(t.d.querySelector(".mr-status").textContent, "Message sent");
  assert.match(
    t.d.querySelector(".message-timeline").textContent,
    /Thanks for checking/,
  );
  t.close();
});
test("uncertain sends remain locked through edits, switches and refresh", async () => {
  const t = setup((b) =>
    b.action === "message_reply"
      ? { error: { message: "Network timeout" } }
      : null,
  );
  await wait();
  await t.click("Product a");
  t.type("Do not duplicate");
  t.d
    .querySelector("form")
    .dispatchEvent(new t.w.Event("submit", { cancelable: true }));
  await wait();
  await wait();
  assert.match(
    t.d.querySelector(".message-send-feedback").textContent,
    /unconfirmed/,
  );
  t.type("Edited draft");
  assert.equal(t.d.querySelector("[type=submit]").disabled, true);
  await t.click("Product b");
  await t.click("Product a");
  assert.equal(t.d.querySelector("[type=submit]").disabled, true);
  await t.poll();
  const attachment = t.d.querySelector(".message-attach-button");
  assert.equal(attachment.disabled, true);
  assert.equal(t.d.querySelector("#mr-reply-text").readOnly, true);
  t.d.querySelector(".message-send-feedback button:last-child").click();
  assert.equal(attachment.disabled, false);
  assert.equal(t.d.querySelector("#mr-reply-text").readOnly, false);
  assert.equal(t.d.querySelector("#mr-quick-reply").disabled, false);
  assert.equal(t.calls.filter((x) => x.action === "message_reply").length, 1);
  t.close();
});
test("late thread responses cannot replace the selected conversation", async () => {
  let finish;
  const t = setup((b) =>
    b.action === "message_thread" && b.id === "a"
      ? new Promise((r) => (finish = r))
      : null,
  );
  await wait();
  t.d.querySelector(".message-entry").click();
  await wait();
  await t.click("Product b");
  finish({
    data: {
      messages: [msg("late", "buyer-a", "Stale result")],
      conversationStatus: "ACTIVE",
    },
  });
  await wait();
  assert.match(
    t.d.querySelector(".message-thread-header").textContent,
    /buyer-b/,
  );
  assert.doesNotMatch(
    t.d.querySelector(".message-thread").textContent,
    /Stale result/,
  );
  t.close();
});
test("eBay HTML is sandboxed and active content/tracking removed", async () => {
  const t = setup();
  await wait();
  await t.click("We sent your payout");
  const frame = t.d.querySelector("iframe");
  assert.ok(frame);
  assert.ok(!frame.sandbox?.contains("allow-scripts"));
  assert.equal(t.d.querySelector("textarea"), null);
  const html = t.w.WorkspaceUtilities.emailDocument(
    '<script>alert(1)</script><img src="https://tracker.invalid/x" onerror="alert(1)"><a href="javascript:alert(1)">bad</a><a href="https://www.ebay.com/help">Help</a><div style="background:url(https://tracker.invalid)">Text</div>',
  );
  assert.doesNotMatch(html, /<script|onerror|javascript:|tracker.invalid/);
  assert.ok(html.includes("https://www.ebay.com/help"));
  t.close();
});

test("no polling or visibility refresh; cached threads remain unchanged until manual refresh", async () => {
  const t = setup();
  await wait();
  await t.click("Product a");
  assert.equal(t.hasTimer(), false);
  const before = t.calls.length;
  t.threads.a.messages.push(msg("later", "buyer-a", "Only on refresh"));
  t.d.dispatchEvent(new t.w.Event("visibilitychange"));
  await wait();
  assert.equal(t.calls.length, before);
  await t.click("Product b");
  await t.click("Product a");
  assert.doesNotMatch(
    t.d.querySelector(".message-timeline").textContent,
    /Only on refresh/,
  );
  await t.poll();
  assert.match(
    t.d.querySelector(".message-timeline").textContent,
    /Only on refresh/,
  );
  t.close();
});
test("image-only message has no empty bubble; fullscreen viewer closes and restores focus", async () => {
  const t = setup();
  await wait();
  t.threads.a.messages = [
    {
      ...msg("photo", "buyer-a", ""),
      messageMedia: [
        {
          mediaType: "IMAGE",
          mediaName: "Photo",
          mediaUrl: "https://i.ebayimg.com/photo.png",
        },
      ],
    },
  ];
  await t.click("Product a");
  assert.equal(t.d.querySelectorAll(".message-bubble").length, 0);
  const image = t.d.querySelector(".message-attachment");
  image.click();
  assert.ok(t.d.querySelector("dialog[open] .message-lightbox-close"));
  t.d.querySelector(".message-lightbox-close").click();
  assert.equal(t.d.querySelector("dialog"), null);
  assert.equal(t.d.activeElement, image);
  t.close();
});
test("member links preserve targets, escape active content, and times match Pacific across DST", async () => {
  const t = setup();
  await wait();
  t.threads.a.messages = [
    msg(
      "winter",
      "buyer-a",
      '<a href="https://www.ebay.com/ord?orderid=123&amp;view=details">Order details</a><script>bad()</script>',
      "2026-12-10T12:37:00Z",
    ),
    msg(
      "summer",
      "shop",
      "Visit https://www.ebay.com/help?id=42.",
      "2026-07-01T12:37:00Z",
    ),
  ];
  await t.click("Product a");
  const links = [...t.d.querySelectorAll(".message-bubble a")];
  assert.ok(
    links.some(
      (a) => a.href === "https://www.ebay.com/ord?orderid=123&view=details",
    ),
  );
  assert.ok(links.some((a) => a.href === "https://www.ebay.com/help?id=42"));
  assert.doesNotMatch(
    t.d.querySelector(".message-timeline").textContent,
    /bad\(\)/,
  );
  assert.deepEqual(
    [...t.d.querySelectorAll(".message-time")].map((n) => n.textContent),
    ["5:37 AM", "4:37 AM"],
  );
  assert.equal(t.d.querySelectorAll("[title]").length, 0);
  t.close();
});
test("image uploads precede send and attachments stay in their own draft", async () => {
  const t = setup((b) =>
    b.action === "message_image"
      ? {
          data: {
            mediaName: b.name,
            mediaType: "IMAGE",
            mediaUrl: "https://i.ebayimg.com/upload.png",
          },
        }
      : null,
  );
  await wait();
  await t.click("Product a");
  t.type("Photo attached");
  const picker = t.d.querySelector("input[type=file]");
  Object.defineProperty(picker, "files", {
    value: [new t.w.File(["image"], "photo.png", { type: "image/png" })],
  });
  picker.dispatchEvent(new t.w.Event("change"));
  await t.click("Product b");
  assert.equal(t.d.querySelectorAll(".message-attachment-preview").length, 0);
  await t.click("Product a");
  assert.equal(t.d.querySelectorAll(".message-attachment-preview").length, 1);
  t.d
    .querySelector("form")
    .dispatchEvent(new t.w.Event("submit", { cancelable: true }));
  for (let i = 0; i < 10; i++) await wait();
  const requests = t.calls.filter((b) =>
    ["message_image", "message_reply"].includes(b.action),
  );
  assert.deepEqual(
    requests.map((b) => b.action),
    ["message_image", "message_reply"],
  );
  assert.equal(
    requests[1].media[0].mediaUrl,
    "https://i.ebayimg.com/upload.png",
  );
  assert.equal(t.d.querySelectorAll(".message-attachment-preview").length, 0);
  t.close();
});
test("failed upload preserves image and text without sending or locking the draft", async () => {
  const t = setup((b) =>
    b.action === "message_image"
      ? { error: { message: "Upload unavailable" } }
      : null,
  );
  await wait();
  await t.click("Product a");
  t.type("Photo attached");
  const picker = t.d.querySelector("input[type=file]");
  Object.defineProperty(picker, "files", {
    value: [new t.w.File(["image"], "photo.png", { type: "image/png" })],
  });
  picker.dispatchEvent(new t.w.Event("change"));
  t.d
    .querySelector("form")
    .dispatchEvent(new t.w.Event("submit", { cancelable: true }));
  for (let i = 0; i < 10; i++) await wait();
  assert.equal(t.calls.filter((b) => b.action === "message_reply").length, 0);
  assert.equal(t.d.querySelector("textarea").value, "Photo attached");
  assert.equal(t.d.querySelectorAll(".message-attachment-preview").length, 1);
  assert.equal(t.d.querySelector("[type=submit]").disabled, false);
  assert.match(
    t.d.querySelector(".message-send-feedback").textContent,
    /Nothing was sent/,
  );
  t.close();
});
test("pagination retries the same offset after failure and skips exhausted sources", async () => {
  let fail = true;
  const t = setup((b) => {
    if (b.action !== "message_list") return null;
    if (b.offset === 0)
      return {
        data: {
          seller: "shop",
          offset: 0,
          next: b.type === "FROM_MEMBERS" ? "next" : null,
          conversations: [],
        },
      };
    if (fail) {
      fail = false;
      return { error: { message: "Temporary failure" } };
    }
    return { data: { seller: "shop", offset: b.offset, conversations: [] } };
  });
  await wait();
  scrollForNext(t);
  await wait();
  await wait();
  assert.match(t.d.querySelector(".message-pagination").textContent, /^$/);
  t.d.querySelector(".message-pagination button").click();
  await wait();
  await wait();
  assert.deepEqual(
    t.calls
      .filter((b) => b.action === "message_list" && b.offset > 0)
      .map((b) => [b.type, b.offset]),
    [
      ["FROM_MEMBERS", 25],
      ["FROM_MEMBERS", 25],
    ],
  );
  t.close();
});

test("mixed inbox exposes older members only after notification pages reach their date", async () => {
  const row = (id, date) => ({
    conversationId: id,
    conversationTitle: id,
    latestMessage: msg(id, "buyer", id, date),
    context: { title: id },
  });
  const t = setup((b) => {
    if (b.action !== "message_list") return null;
    if (b.type === "FROM_MEMBERS")
      return {
        data: {
          seller: "shop",
          offset: 0,
          conversations: [
            row("December member", "2026-12-09"),
            row("September member", "2026-09-04"),
          ],
        },
      };
    return {
      data: {
        seller: "shop",
        offset: b.offset,
        next: b.offset === 0 ? "next" : null,
        conversations:
          b.offset === 0
            ? [row("December notice", "2026-12-08")]
            : [row("October notice", "2026-10-01")],
      },
    };
  });
  await wait();
  assert.doesNotMatch(
    t.d.querySelector(".message-list").textContent,
    /September member/,
  );
  scrollForNext(t);
  await wait();
  await wait();
  const titles = [...t.d.querySelectorAll(".message-subject")].map(
    (n) => n.textContent,
  );
  assert.deepEqual(titles, [
    "December member",
    "December notice",
    "October notice",
    "September member",
  ]);
  assert.equal(
    t.calls.filter(
      (b) => b.action === "message_list" && b.type === "FROM_MEMBERS",
    ).length,
    1,
  );
  t.close();
});

function scrollForNext(t) {
  const list = t.d.querySelector(".message-list");
  Object.defineProperties(list, {
    clientHeight: { value: 600, configurable: true },
    scrollHeight: { value: 2000, configurable: true },
  });
  list.scrollTop = 1300;
  list.onscroll();
  list.scrollTop = 0;
}

// Real eBay responses can include read notifications in an UNREAD result.
const listResponse = (conversations, next) => ({ data: { seller: "shop", conversations, next } });
function fixtureRow(id, unreadCount, sender = "eBay", readStatus = true) {
  return {
    conversationId: id,
    conversationTitle: "Notice " + id,
    unreadCount,
    latestMessage: { ...msg("msg-" + id, sender, "Preview " + id), readStatus },
  };
}
const ui = (t, selector) => t.d.querySelector(selector);
const entries = (t, selector = ".message-row") => [...t.d.querySelectorAll(selector)];
const updates = (t) => t.calls.filter((c) => c.action === "message_update").map((c) => [c.id, c.update]);
const selectOption = (t, i) => {
  ui(t, ".message-selector [aria-haspopup]").click();
  entries(t, ".message-menu button")[i].click();
};
async function folderView(t, name) {
  entries(t, "nav button").find((b) => b.textContent === name).click();
  await wait();
}
test("both unread views filter actual status and preserve eBay's original badge without opening anything", async () => {
  const notices = Array.from({length: 25}, (_, i) => fixtureRow("e" + i, i === 2 || i === 19 ? 1 : "0"));
  const members = [
    fixtureRow("incoming", undefined, "buyer", false),
    fixtureRow("outgoing", undefined, "shop", false),
    fixtureRow("read", 0, "buyer", false),
    fixtureRow("earlier", 2, "buyer", true),
  ];
  const t = setup((b) => listResponse(b.type === "FROM_EBAY" ? notices : members));
  await wait();
  assert.equal(entries(t, ".message-entry.unread").length, 4);
  await folderView(t, "From eBay");
  assert.equal(entries(t).length, 25);
  assert.equal(entries(t, ".message-entry.unread").length, 2);
  ui(t, ".message-selector [aria-haspopup]").click();
  assert.deepEqual(entries(t, ".message-menu .message-total").map((n) => n.textContent), ["25", "2", "23"]);
  entries(t, ".message-menu button")[1].click();
  assert.equal(entries(t, ".message-row input:checked").length, 2);
  assert.equal(ui(t, ".message-master input").indeterminate, true);
  assert.equal(ui(t, ".utility-refresh").textContent, "Cancel");
  ui(t, ".utility-refresh").click();
  await folderView(t, "Unread from eBay");
  assert.equal(entries(t).length, 2);
  assert.equal(entries(t, ".message-entry:not(.unread)").length, 0);
  assert.match(ui(t, ".message-list .msg-ebay-badge").src, /i.ebayimg.com.*K38AAeSwHSho5X8H/);
  assert.equal(ui(t, ".message-entry small"), null);
  await folderView(t, "From members");
  assert.equal(entries(t).length, 4);
  await folderView(t, "Unread from members");
  assert.deepEqual(entries(t, ".message-entry strong").map((n) => n.textContent), ["buyer", "buyer"]);
  assert.ok(t.calls.every((c) => c.action === "message_list"));
  t.close();
});

test("selection prompts, visible-only selection, cancelling and row clicks in select mode are read-only", async () => {
  const t = setup();
  await wait();
  ui(t, '[data-action="DELETE"]').click();
  assert.match(ui(t, ".message-feedback").textContent, /Select messages to delete/);
  ui(t, ".message-entry").click();
  assert.equal(ui(t, ".message-master input").indeterminate, true);
  ui(t, ".message-master input").click();
  assert.equal(entries(t, ".message-row input:checked").length, 3);
  selectOption(t, 3);
  assert.equal(entries(t, ".message-row input:checked").length, 0);
  const input = ui(t, ".message-search input");
  input.value = "Product b";
  input.dispatchEvent(new t.w.Event("input"));
  selectOption(t, 0);
  assert.deepEqual(entries(t, ".message-row:has(input:checked) .message-subject").map((n) => n.textContent), ["Product b"]);
  ui(t, ".message-search button").click();
  assert.equal(entries(t).length, 3);
  assert.equal(entries(t, ".message-row input:checked").length, 0);
  assert.equal(t.d.activeElement, input);
  assert.ok(t.calls.every((c) => c.action === "message_list"));
  t.close();
});

test("marking a mixed selection and undo only write the subset whose status changed", async () => {
  const t = setup((b) => b.action === "message_list" ? listResponse(
    b.type === "FROM_EBAY" ? [fixtureRow("a", 3), fixtureRow("b", 0)] : [],
  ) : null);
  await wait();
  selectOption(t, 0);
  ui(t, '[data-action="READ"]').click();
  await wait();
  assert.deepEqual(updates(t), [["a", "READ"]]);
  assert.equal(entries(t, ".message-entry.unread").length, 0);
  ui(t, ".message-note [data-primary=true]").click();
  await wait();
  assert.deepEqual(updates(t), [["a", "READ"], ["a", "UNREAD"]]);
  assert.equal(entries(t, ".message-entry.unread").length, 1);
  selectOption(t, 2);
  ui(t, '[data-action="UNREAD"]').click();
  await wait();
  assert.deepEqual(updates(t).at(-1), ["b", "UNREAD"]);
  assert.equal(entries(t, ".message-entry.unread").length, 2);
  t.close();
});

test("moves and Undo use only writable folders and restore the actual original folder", async () => {
  const t = setup((b) => b.action === "message_list" ?
    listResponse(b.type === "FROM_EBAY" ? [fixtureRow("e", 1)] : []) : null);
  await wait();
  selectOption(t, 0);
  ui(t, ".message-actions [aria-haspopup]").click();
  const options = entries(t, ".message-menu button");
  assert.deepEqual(options.map((b) => b.textContent), ["Inbox", "Archive", "Deleted"]);
  assert.ok(options[0].disabled);
  options[1].click();
  await wait();
  assert.equal(entries(t).length, 0);
  assert.deepEqual(updates(t), [["e", "ARCHIVE"]]);
  ui(t, ".message-note [data-primary=true]").click();
  await wait();
  assert.equal(entries(t).length, 1);
  assert.deepEqual(updates(t).at(-1), ["e", "RESTORE"]);
  await folderView(t, "Archive");
  selectOption(t, 0);
  ui(t, '[data-action="DELETE"]').click();
  await wait();
  assert.equal(entries(t).length, 0);
  ui(t, ".message-note [data-primary=true]").click();
  await wait();
  assert.deepEqual(updates(t).slice(-2), [["e", "DELETE"], ["e", "ARCHIVE"]]);
  assert.equal(entries(t).length, 1);
  t.close();
});

test("partial provider failure leaves only failed rows selected, never reports all successful", async () => {
  const t = setup((b) => b.action === "message_update" && b.id === "b" ?
    {error: {message:"Provider unavailable"}} : null);
  await wait();
  selectOption(t, 0);
  ui(t, '[data-action="DELETE"]').click();
  ui(t, '[data-action="DELETE"]').click();
  await wait();
  assert.equal(updates(t).length, 3);
  assert.equal(entries(t).length, 1);
  assert.equal(ui(t, ".message-subject").textContent, "Product b");
  assert.equal(ui(t, ".message-row input").checked, true);
  assert.match(ui(t, ".message-feedback").textContent, /2 messages moved to Deleted\. 1 update failed/);
  ui(t, ".message-note [data-primary=true]").click();
  await wait();
  assert.equal(entries(t).length, 3);
  assert.equal(updates(t).length, 5);
  assert.equal(updates(t).filter(([id]) => id === "b").length, 1);
  t.close();
});

test("manual resync preserves the list while loading and replaces stale rows without a false success on failure", async () => {
  let resolve, error = false;
  const t = setup((b) => {
    if (b.action !== "message_list") return;
    if (b.type !== "FROM_EBAY") return listResponse([]);
    if (error) return {error: {message: "Offline"}};
    return new Promise((r) => { resolve = r; });
  });
  assert.equal(ui(t, ".message-list").getAttribute("aria-busy"), "true");
  assert.ok(ui(t, ".message-placeholders"));
  resolve(listResponse([fixtureRow("old", 1), fixtureRow("still", 0)]));
  await wait();
  const saved = entries(t)[1];
  const pending = t.poll();
  t.poll();
  assert.equal(entries(t).length, 2);
  assert.equal(ui(t, ".utility-refresh").textContent, "Syncing");
  assert.equal(t.calls.filter((c) => c.action === "message_list").length, 4);
  resolve(listResponse([fixtureRow("still", 0)]));
  await pending;
  assert.equal(entries(t).length, 1);
  assert.equal(entries(t)[0], saved);
  assert.equal(ui(t, ".utility-refresh").textContent, "Synced");
  error = true;
  await t.poll();
  assert.equal(ui(t, ".utility-refresh").textContent, "Resync");
  assert.equal(entries(t)[0], saved);
  assert.match(ui(t, ".message-note").textContent, /Retry/);
  assert.deepEqual(updates(t), []);
  t.close();
});

test("folder switches ignore a late response and never show rows from a previous source", async () => {
  let late;
  const t = setup((b) => {
    if (b.status === "UNREAD" && b.type === "FROM_EBAY") return new Promise((r) => { late = r; });
    if (b.status === "UNREAD") return listResponse([fixtureRow("member", 1, "buyer")]);
  });
  await wait();
  await folderView(t, "Unread from eBay");
  assert.ok(ui(t, ".message-placeholders"));
  await folderView(t, "Unread from members");
  late(listResponse([fixtureRow("e", 1)]));
  await wait();
  assert.equal(entries(t).length, 1);
  assert.equal(ui(t, ".message-entry strong").textContent, "buyer");
  t.close();
});

test("an unread view skips read entries on later pages and can reach a real older unread", async () => {
  const t = setup((b) => {
    if (b.status !== "UNREAD") return;
    return b.offset === 0 ? listResponse([fixtureRow("a", 0)], "more")
      : listResponse([fixtureRow("b", 0), fixtureRow("c", 1)]);
  });
  await wait();
  await folderView(t, "Unread from eBay");
  assert.equal(entries(t).length, 0);
  ui(t, ".message-pagination button").click();
  await wait();
  assert.equal(entries(t).length, 1);
  assert.equal(ui(t, ".message-subject").textContent, "Notice c");
  assert.equal(ui(t, ".message-pagination button"), null);
  t.close();
});

test("only an explicit open marks a thread read, even after a refresh with new unread mail", async () => {
  const t = setup((b) => b.action === "message_list" ?
    listResponse(b.type === "FROM_EBAY" ? [fixtureRow("e", 1)] : []) : null);
  await wait();
  await folderView(t, "Unread from eBay");
  assert.deepEqual(updates(t), []);
  await t.click("Notice e");
  assert.deepEqual(updates(t), [["e", "READ"]]);
  assert.equal(entries(t).length, 0);
  await t.poll();
  assert.equal(entries(t).length, 1);
  assert.deepEqual(updates(t), [["e", "READ"]]);
  await t.click("Notice e");
  assert.deepEqual(updates(t), [["e", "READ"], ["e", "READ"]]);
  assert.equal(entries(t).length, 0);
  t.close();
});

test("a confirmed move before pagination cannot skip the offset boundary", async () => {
  const notices = Array.from({length: 28}, (_, i) => fixtureRow("e" + i, 0));
  const t = setup((b) => {
    if (b.action === "message_update") {
      notices.splice(notices.findIndex((x) => x.conversationId === b.id), 1);
      return {data: {updated: true}};
    }
    return b.type === "FROM_MEMBERS" ? listResponse([])
      : listResponse(notices.slice(b.offset, b.offset + 25), b.offset === 0 ? "next" : null);
  });
  await wait();
  ui(t, ".message-row input").click();
  ui(t, '[data-action="ARCHIVE"]').click();
  await wait();
  scrollForNext(t);
  await wait();
  assert.equal(entries(t).length, 27);
  assert.ok(entries(t, ".message-subject").some((el) => el.textContent === "Notice e25"));
  t.close();
});

test("View then Undo goes back to the original filtered folder", async () => {
  let archived = false;
  const t = setup((b) => {
    if (b.action === "message_update") {
      archived = b.update === "ARCHIVE";
      return {data: {updated: true}};
    }
    return listResponse(b.type === "FROM_EBAY" && (b.status === "ARCHIVED") === archived ?
      [fixtureRow("e", 1)] : []);
  });
  await wait();
  await folderView(t, "Unread from eBay");
  const search = ui(t, ".message-search input");
  search.value = "Notice";
  search.dispatchEvent(new t.w.Event("input"));
  selectOption(t, 0);
  ui(t, '[data-action="ARCHIVE"]').click();
  await wait();
  ui(t, ".message-note button").click();
  await wait();
  assert.equal(ui(t, "nav [aria-pressed=true]").textContent, "Archive");
  ui(t, ".message-note [data-primary=true]").click();
  await wait();
  assert.equal(ui(t, "nav [aria-pressed=true]").textContent, "Unread from eBay");
  assert.equal(search.value, "Notice");
  assert.equal(entries(t).length, 1);
  assert.deepEqual(updates(t), [["e", "ARCHIVE"], ["e", "RESTORE"]]);
  t.close();
});

test("the reader looks up only the matched store order, and resync updates status without sending", async () => {
  const rpc = [];
  let status = "PAID";
  const t = setup(undefined, {
    rpc: async (name, params) => {
      rpc.push([name, params.target, params.query_text]);
      return {
        data: {
          rows: [
            { id: "wrong-id", data: { orderPaymentStatus: "FULLY_REFUNDED" } },
            {
              id: params.query_text,
              data: {
                orderId: params.query_text,
                buyer: { username: "buyer-a" },
                lineItems: [{ legacyItemId: "item-a", quantity: 1 }],
                orderPaymentStatus: status,
                orderFulfillmentStatus: "NOT_STARTED",
                pricingSummary: { total: { value: "47.98", currency: "USD" } },
              },
            },
          ],
        },
      };
    },
  });
  await wait();
  assert.equal(rpc.length, 0);
  await t.click("Product a");
  assert.equal(ui(t, ".mr-order-status").textContent, "Awaiting shipment");
  assert.deepEqual(rpc[0], ["ebay_workspace_page", "store", "12-34567-89012"]);
  assert.equal(ui(t, ".mr-title").href, "https://www.ebay.com/itm/item-a");
  ui(t, ".mr-context-action").click();
  assert.match(ui(t, ".mr-details").textContent, /\$47\.98/);
  ui(t, '[aria-label="Close details"]').click();
  await t.poll();
  status = "FULLY_REFUNDED";
  await t.poll();
  await wait();
  assert.equal(ui(t, ".mr-order-status").textContent, "Refunded");
  assert.equal(t.calls.filter((c) => c.action === "message_reply").length, 0);
  t.close();
});

test("reader ignores late lookups, other buyers and missing orders without hiding eBay links", async () => {
  let resolveOld;
  let count = 0;
  const t = setup(undefined, {
    rpc: async (_, args) => {
      count++;
      const data = {
        rows: [
          {
            id: args.query_text,
            data: {
              orderPaymentStatus: "FULLY_REFUNDED",
              buyer: { username: "buyer-a" },
            },
          },
        ],
      };
      if (count === 1)
        return new Promise((done) => (resolveOld = () => done({ data })));
      return { data };
    },
  });
  await wait();
  await t.click("Product a");
  await t.click("Product b");
  resolveOld();
  await wait();
  assert.equal(ui(t, ".mr-order-status").hidden, true);
  assert.match(ui(t, ".mr-name").textContent, /buyer-b/);
  ui(t, ".mr-context-action").click();
  assert.match(ui(t, ".mr-details").textContent, /Status unavailable/);
  assert.match(ui(t, ".mr-external").href, /12-34567-89012/);
  assert.doesNotMatch(ui(t, ".mr-details").textContent, /Refunded/);
  t.close();
});

test("templates are inserted at the caret without sending and missing fields cannot leak across drafts", async () => {
  const t = setup();
  await wait();
  await t.click("Product a");
  assert.equal(ui(t, ".mr-tools").children.length, 3);
  const draft = t.type("One two");
  draft.setSelectionRange(3, 3);
  ui(t, "#mr-quick-reply").click();
  ui(t, '[data-use-template="received"]').click();
  assert.match(
    draft.value,
    /^One Thanks for your order, buyer-a!.*12-34567-89012.* two$/,
  );
  assert.equal(t.calls.filter((b) => b.action === "message_reply").length, 0);
  await t.click("Product b");
  assert.equal(ui(t, "#mr-reply-text").value, "");
  await t.click("Product a");
  assert.equal(ui(t, "#mr-reply-text").value, draft.value);
  t.type(" ".repeat(10));
  assert.ok(ui(t, '.message-composer [type="submit"]').disabled);
  t.type("q".repeat(1999));
  ui(t, "#mr-quick-reply").click();
  ui(t, '[data-use-template="thank"]').click();
  assert.match(ui(t, "#mr-lib-status").textContent, /exceed/);
  assert.equal(ui(t, "#mr-reply-text").value.length, 1999);
  t.close();
});

test("multiple purchases require a deliberate choice before inserting an order ID", async () => {
  const t = setup(undefined, {}, (members) => {
    members[0].context.orders.push({ id: "00-00001-00002" });
  });
  await wait();
  await t.click("Product a");
  const input = ui(t, "#mr-reply-text");
  ui(t, "#mr-quick-reply").click();
  ui(t, '[data-use-template="received"]').click();
  assert.equal(input.value, "");
  assert.equal(entries(t, "[data-use-order]").length, 2);
  ui(t, '[data-use-order="1"]').click();
  assert.match(input.value, /00-00001-00002/);
  assert.doesNotMatch(input.value, /12-34567-89012/);
  assert.equal(t.calls.filter((b) => b.action === "message_reply").length, 0);
  t.close();
});

test("Find in conversation preserves buyer links, supports literal search and clears on switch", async () => {
  const t = setup();
  await wait();
  t.threads.a.messages[0].messageBody =
    '<a href="https://www.ebay.com/help">Item (A)</a> and item (A)';
  await t.click("Product a");
  ui(t, '[aria-label="Find in conversation"]').click();
  const search = ui(t, ".mr-find input");
  search.value = "item (a)";
  search.dispatchEvent(new t.w.Event("input"));
  assert.equal(ui(t, ".mr-counter").textContent, "1 / 2");
  ui(t, '[aria-label="Next match"]').click();
  assert.equal(ui(t, ".mr-counter").textContent, "2 / 2");
  ui(t, '[aria-label="Close search"]').click();
  assert.equal(entries(t, ".mr-match").length, 0);
  assert.equal(ui(t, ".message-bubble a").href, "https://www.ebay.com/help");
  assert.equal(ui(t, ".message-bubble a").textContent, "Item (A)");
  await t.click("Product b");
  assert.equal(ui(t, ".mr-find input").value, "");
  t.close();
});

test("notification search leaves the original sandbox, CTA and document intact", async () => {
  const t = setup();
  await wait();
  t.threads.e.messages[0].messageBody =
    '<a style="background:#0064d2" href="https://www.ebay.com/help">See refund details</a>';
  await t.click("We sent your payout");
  const frame = ui(t, ".message-email"),
    doc = frame.srcdoc;
  ui(t, '[aria-label="Find in conversation"]').click();
  const search = ui(t, ".mr-find input");
  search.value = "refund";
  search.dispatchEvent(new t.w.Event("input"));
  assert.equal(ui(t, ".mr-snippet mark").textContent, "refund");
  assert.equal(frame.srcdoc, doc);
  assert.match(doc, /#0064d2/);
  assert.equal(
    frame.getAttribute("sandbox"),
    "allow-popups allow-popups-to-escape-sandbox",
  );
  assert.equal(ui(t, ".message-composer"), null);
  assert.equal(ui(t, ".message-context"), null);
  t.close();
});

test("flags are scoped to the signed-in account and store, and never change eBay or save drafts", async () => {
  const t = setup(undefined, {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: "staff-1" } } },
      }),
    },
  });
  await wait();
  await t.click("Product a");
  t.type("private draft data");
  const before = t.calls.length;
  ui(t, '[aria-label="Flag for follow-up"]').click();
  assert.equal(t.calls.length, before);
  const storage = t.w.localStorage,
    key = "sourcefy:messages:store:staff-1:flags";
  assert.deepEqual(JSON.parse(storage.getItem(key)), ["FROM_MEMBERS:a"]);
  assert.doesNotMatch(
    JSON.stringify(storage),
    /private draft|buyer-a|12-34567/,
  );
  await t.click("Product b");
  assert.equal(
    ui(t, '[aria-label="Flag for follow-up"]').getAttribute("aria-pressed"),
    "false",
  );
  await t.click("Product a");
  ui(t, '[aria-label="Remove from follow-up"]').click();
  assert.deepEqual(JSON.parse(storage.getItem(key)), []);
  t.close();
});

test("a reader action targets only the open conversation and keeps the normal inbox Undo path", async () => {
  const t = setup();
  await wait();
  await t.click("Product a");
  ui(t, '[aria-label="More actions"]').click();
  ui(t, '.mr-menu [aria-label="Archive"]').click();
  await wait();
  await wait();
  assert.deepEqual(
    updates(t).filter(([, op]) => op === "ARCHIVE"),
    [["a", "ARCHIVE"]],
  );
  assert.ok(ui(t, ".message-empty"));
  const undo = entries(t, ".message-feedback button").find(
    (el) => el.textContent === "Undo",
  );
  assert.ok(undo);
  undo.click();
  await wait();
  await wait();
  assert.deepEqual(updates(t).at(-1), ["a", "RESTORE"]);
  t.close();
});
