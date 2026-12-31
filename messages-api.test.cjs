const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const ts = require("typescript");
const source = ts.transpileModule(
  fs.readFileSync(
    __dirname + "/supabase/functions/ebay-messages/index.ts",
    "utf8",
  ),
  {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.None,
    },
  },
).outputText;
function setup({ authorized = true, denied = false, status = "ACTIVE" } = {}) {
  let serve;
  const calls = [];
  const context = {
    username: "shop",
    store_id: "store",
    scopes: [
      "https://api.ebay.com/oauth/api_scope/commerce.message",
      "https://api.ebay.com/oauth/api_scope/sell.inventory",
    ],
    access_expires_at: "2099-01-01",
    tokens: { access_token: "test-token" },
  };
  const fetch = async (url, opt = {}) => {
    calls.push({
      url,
      body:
        opt.body instanceof FormData
          ? opt.body
          : opt.body
            ? JSON.parse(opt.body)
            : null,
    });
    if (url.endsWith("/auth/v1/user"))
      return Response.json({ id: "actor" }, { status: authorized ? 200 : 401 });
    if (url.endsWith("/rpc/listing_builder_worker"))
      return Response.json(
        denied ? { message: "Store access required" } : context,
        { status: denied ? 403 : 200 },
      );
    if (url.endsWith("/rpc/ebay_message_context"))
      return Response.json({
        references: {
          a: { title: "Matched product", orders: [{ id: "12-34567-89012" }] },
        },
        storeLogo: "https://example.com/logo.png",
      });
    if (url.includes("/create_image_from_file"))
      return Response.json(
        { imageUrl: "https://i.ebayimg.com/upload.png" },
        { status: 201 },
      );
    if (url.includes("/send_message"))
      return Response.json({ messageId: "sent-1" });
    if (url.includes("/conversation/a?"))
      return Response.json({
        conversationStatus: status,
        messages: [
          {
            messageId: "m1",
            senderUsername: "shop",
            recipientUsername: "buyer",
            messageBody: "Earlier seller reply",
            createdDate: "2026-12-09",
          },
        ],
      });
    if (url.includes("/conversation?"))
      return Response.json({
        conversations: [
          {
            conversationId: "a",
            referenceId: "item",
            latestMessage: {
              senderUsername: "buyer",
              recipientUsername: "shop",
              createdDate: "2026-12-10",
            },
          },
        ],
      });
    return Response.json({});
  };
  vm.runInNewContext(source, {
    exports: {},
    require: require("node:module").createRequire(
      __dirname + "/supabase/functions/ebay-messages/index.ts",
    ),
    Headers,
    Deno: {
      env: {
        get: (k) =>
          k === "SUPABASE_URL"
            ? "https://project.example"
            : k === "SUPABASE_SECRET_KEYS"
              ? "{}"
              : "server-only-key",
      },
      serve: (f) => (serve = f),
    },
    fetch,
    Response,
    Request,
    URLSearchParams,
    AbortSignal,
    Date,
    Error,
    btoa,
    atob,
    FormData,
    Blob,
    Uint8Array,
  });
  return {
    calls,
    request: (body) =>
      serve(
        new Request("https://function.example", {
          method: "POST",
          headers: {
            Authorization: "Bearer session",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ store_id: "store", ...body }),
        }),
      ),
  };
}
test("list filters and the center's supported actions use the eBay conversation contract", async () => {
  const { calls, request } = setup();
  for (const type of ["FROM_MEMBERS", "FROM_EBAY"]) {
    const result = await request({ action: "message_list", type, status: "UNREAD", offset: 25 });
    assert.equal(result.status, 200);
    const query = new URL(calls.findLast((c) => c.url.includes("/conversation?")).url).searchParams;
    assert.equal(query.get("conversation_type"), type);
    assert.equal(query.get("conversation_status"), "UNREAD");
    assert.equal(query.get("offset"), "25");
    for (const [update, field] of Object.entries({
      READ: { read: true }, UNREAD: { read: false },
      ARCHIVE: { conversationStatus: "ARCHIVE" }, DELETE: { conversationStatus: "DELETE" },
      RESTORE: { conversationStatus: "ACTIVE" },
    })) {
      const response = await request({ action: "message_update", type, update, id: "a" });
      assert.equal(response.status, 200);
      assert.deepEqual(calls.findLast((c) => c.url.endsWith("/update_conversation")).body,
        { conversationId: "a", conversationType: type, ...field });
    }
  }
});

test("unauthenticated requests never reach store or eBay", async () => {
  const t = setup({ authorized: false });
  assert.equal((await t.request({ action: "message_list" })).status, 401);
  assert.equal(t.calls.length, 1);
});
test("store authorization failure never reaches eBay", async () => {
  const t = setup({ denied: true });
  assert.equal(
    (await t.request({ action: "message_reply", id: "a", text: "Hi" })).status,
    400,
  );
  assert.ok(!t.calls.some((x) => x.url.startsWith("https://api.ebay.com")));
});
test("reply validates active member thread and sends exact body", async () => {
  const t = setup();
  const r = await t.request({
    action: "message_reply",
    id: "a",
    type: "FROM_MEMBERS",
    text: " Hello buyer ",
  });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).sent, true);
  assert.deepEqual(t.calls.find((x) => x.url.includes("/send_message")).body, {
    conversationId: "a",
    messageText: "Hello buyer",
  });
});
test("archived thread cannot send", async () => {
  const t = setup({ status: "ARCHIVED" });
  assert.equal(
    (await t.request({ action: "message_reply", id: "a", text: "Hi" })).status,
    400,
  );
  assert.ok(!t.calls.some((x) => x.url.includes("/send_message")));
});
test("platform notifications cannot receive replies", async () => {
  const t = setup();
  assert.equal(
    (
      await t.request({
        action: "message_reply",
        type: "FROM_EBAY",
        id: "a",
        text: "Hi",
      })
    ).status,
    400,
  );
  assert.ok(!t.calls.some((x) => x.url.includes("/send_message")));
});
test("sent includes earlier seller replies after a buyer responds, with matching metadata", async () => {
  const t = setup();
  const r = await t.request({
    action: "message_list",
    type: "FROM_MEMBERS",
    status: "ALL",
    sent: true,
  });
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(d.conversations[0].latestMessage.senderUsername, "shop");
  assert.equal(d.conversations[0].context.title, "Matched product");
  assert.equal(d.storeLogo, "https://example.com/logo.png");
});
test("invalid message IDs and offsets rejected", async () => {
  const t = setup();
  assert.equal(
    (await t.request({ action: "message_thread", id: "../other" })).status,
    400,
  );
  assert.equal(
    (await t.request({ action: "message_list", offset: 1, status: "ACTIVE" }))
      .status,
    400,
  );
});

test("valid image uploads to eBay as multipart and never sends a message", async () => {
  const t = setup();
  const r = await t.request({
    action: "message_image",
    id: "a",
    name: "photo.png",
    data: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB",
  });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).mediaUrl, "https://i.ebayimg.com/upload.png");
  assert.ok(
    t.calls
      .find((c) => c.url.includes("create_image_from_file"))
      .body.get("image") instanceof Blob,
  );
  assert.equal(t.calls.filter((c) => c.url.includes("send_message")).length, 0);
});
test("invalid image content and oversized input cannot reach upload", async () => {
  const t = setup();
  for (const data of [
    "data:image/png;base64,SGVsbG8=",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "x".repeat(7 * 1024 * 1024 + 1),
  ]) {
    assert.equal(
      (await t.request({ action: "message_image", id: "a", data })).status,
      400,
    );
  }
  assert.ok(!t.calls.some((c) => c.url.includes("create_image_from_file")));
});
test("reply sends exact image fields and rejects foreign hosts or too many attachments", async () => {
  const t = setup();
  const media = {
    mediaType: "IMAGE",
    mediaName: "photo.png",
    mediaUrl: "https://i.ebayimg.com/upload.png",
  };
  const r = await t.request({
    action: "message_reply",
    id: "a",
    text: "Photo attached",
    media: [media],
  });
  assert.equal(r.status, 200);
  assert.deepEqual(
    t.calls.find((c) => c.url.includes("send_message")).body.messageMedia,
    [media],
  );
  for (const images of [
    [{ ...media, mediaUrl: "https://i.ebayimg.com.evil.test/image" }],
    Array(6).fill(media),
  ])
    assert.equal(
      (
        await t.request({
          action: "message_reply",
          id: "a",
          text: "Photo",
          media: images,
        })
      ).status,
      400,
    );
  assert.equal(t.calls.filter((c) => c.url.includes("send_message")).length, 1);
});
