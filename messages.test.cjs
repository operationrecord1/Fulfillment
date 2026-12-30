const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
const source = fs.readFileSync(__dirname + "/workspace-utilities.js", "utf8");
const wait = () => new Promise((r) => setTimeout(r, 0));
const msg = (id, who, text, date = "2026-12-09T12:00:00Z") => ({
  messageId: id,
  senderUsername: who,
  recipientUsername: who === "shop" ? "buyer-a" : "shop",
  messageBody: text,
  createdDate: date,
});
function setup(handler) {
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
  const client = {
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
