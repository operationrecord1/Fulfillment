const base = Deno.env.get("SUPABASE_URL")!;
const key =
  JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ||
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  "";
const headers = {
  "Access-Control-Allow-Origin": "https://fulfilment.site",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Cache-Control": "no-store",
};
async function rpc(name: string, body: unknown) {
  const r = await fetch(base + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.message || "Listing storage unavailable");
  return d;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST")
    return new Response("Method not allowed", { status: 405, headers });

  try {
    const auth = req.headers.get("authorization") || "";
    const u = await fetch(base + "/auth/v1/user", {
      headers: { apikey: key, Authorization: auth },
      signal: AbortSignal.timeout(15000),
    });
    if (!u.ok)
      return Response.json(
        { error: "Sign in to your Fulfilment workspace first." },
        { status: 401, headers },
      );
    const user = await u.json(),
      body = await req.json();
    const identity = { actor: user.id, store_id: body.store_id };
    const worker = (action: string, extra: Record<string, unknown> = {}) =>
      rpc("listing_builder_worker", {
        action,
        payload: { ...extra, ...identity },
      });
    const context = await worker("context");
    identity.store_id = context.store_id;
    let token = context.tokens.access_token;
    if (Date.parse(context.access_expires_at) < Date.now() + 60000) {
      const config = await rpc("ebay_connection_worker", {
        action: "credentials",
        payload: {},
      });
      const r = await fetch("https://api.ebay.com/identity/v1/oauth2/token", {
        method: "POST",
        headers: {
          Authorization:
            "Basic " +
            btoa(config.ebay_client_id + ":" + config.ebay_client_secret),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: context.tokens.refresh_token,
        }),
        signal: AbortSignal.timeout(15000),
      });
      const fresh = await r.json();
      if (!r.ok || !fresh.access_token)
        throw Error("Reconnect eBay: authorization could not refresh");
      await worker("token", { tokens: fresh });
      token = fresh.access_token;
    }
    async function ebay(path: string, method = "GET", data?: unknown) {
      const r = await fetch("https://api.ebay.com" + path, {
        method,
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
          "Content-Language": "en-US",
          "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
        },
        ...(data ? { body: JSON.stringify(data) } : {}),
        signal: AbortSignal.timeout(25000),
      });
      const d = r.status === 204 ? {} : await r.json().catch(() => ({}));
      if (!r.ok || d.errors?.length) {
        const e: any = new Error(
          (d.errors || []).map((x: any) => x.message).join("; ") ||
            "eBay request failed (" + r.status + ")",
        );
        e.status = r.status;
        throw e;
      }
      return d;
    }
    if (
      [
        "message_list",
        "message_thread",
        "message_reply",
        "message_update",
      ].includes(body.action)
    ) {
      if (
        !context.scopes.includes(
          "https://api.ebay.com/oauth/api_scope/commerce.message",
        )
      ) {
        return Response.json(
          { error: "Reconnect this store with eBay Messages permission." },
          { status: 403, headers },
        );
      }
      const type = body.type === "FROM_EBAY" ? "FROM_EBAY" : "FROM_MEMBERS";
      const offset = Number(body.offset ?? 0);
      if (!Number.isSafeInteger(offset) || offset < 0 || offset % 25 !== 0)
        throw Error("Invalid message page");
      const query = new URLSearchParams({
        conversation_type: type,
        limit: "25",
        offset: String(offset),
      });
      const path = "/commerce/message/v1/conversation";
      if (body.action === "message_list") {
        if (
          !["ACTIVE", "UNREAD", "ARCHIVED", "DELETED", "ALL"].includes(
            body.status,
          )
        )
          throw Error("Invalid folder");
        if (body.status !== "ALL")
          query.set("conversation_status", body.status);
        const result = await ebay(path + "?" + query);
        if (body.sent === true && type === "FROM_MEMBERS") {
          // eBay's list API has no SENT folder. Resolve the latest seller message
          // in each thread, including threads whose newest reply is from a buyer.
          const input = result.conversations || [],
            matches: any[] = [];
          for (let i = 0; i < input.length; i += 5) {
            const batch = await Promise.all(
              input.slice(i, i + 5).map(async (row: any) => {
                if (row.latestMessage?.senderUsername === context.username)
                  return row;
                let pageOffset = 0;
                while (true) {
                  const detail = await ebay(
                    path +
                      "/" +
                      encodeURIComponent(row.conversationId) +
                      "?" +
                      new URLSearchParams({
                        conversation_type: type,
                        limit: "25",
                        offset: String(pageOffset),
                      }),
                  );
                  const sent = (detail.messages || [])
                    .filter((m: any) => m.senderUsername === context.username)
                    .sort(
                      (a: any, b: any) =>
                        Date.parse(b.createdDate) - Date.parse(a.createdDate),
                    )[0];
                  if (sent) return { ...row, latestMessage: sent };
                  if (!detail.next) return null;
                  pageOffset += 25;
                }
              }),
            );
            matches.push(...batch.filter(Boolean));
          }
          result.conversations = matches;
        }
        const refs = (result.conversations || []).map((row: any) => ({
          key: row.conversationId,
          id: row.referenceId,
          buyer:
            type === "FROM_MEMBERS"
              ? row.latestMessage?.senderUsername === context.username
                ? row.latestMessage?.recipientUsername
                : row.latestMessage?.senderUsername
              : "",
        }));
        const meta = await rpc("ebay_message_context", {
          actor: user.id,
          target: identity.store_id,
          refs,
        });
        result.conversations = (result.conversations || []).map((row: any) => ({
          ...row,
          context: meta.references[row.conversationId] || {},
        }));
        return Response.json(
          { ...result, seller: context.username, storeLogo: meta.storeLogo },
          { headers },
        );
      }
      const id = String(body.id ?? "");
      if (!/^[a-zA-Z0-9_-]{1,160}$/.test(id))
        throw Error("Invalid conversation");
      if (body.action === "message_thread") {
        const result = await ebay(
          path + "/" + encodeURIComponent(id) + "?" + query,
        );
        return Response.json(
          { ...result, seller: context.username },
          { headers },
        );
      }
      if (body.action === "message_update") {
        const updates: Record<string, Record<string, unknown>> = {
          READ: { read: true },
          UNREAD: { read: false },
          ARCHIVE: { conversationStatus: "ARCHIVE" },
          RESTORE: { conversationStatus: "ACTIVE" },
          DELETE: { conversationStatus: "DELETE" },
        };
        if (!Object.hasOwn(updates, body.update))
          throw Error("Invalid conversation update");
        await ebay("/commerce/message/v1/update_conversation", "POST", {
          conversationId: id,
          conversationType: type,
          ...updates[body.update],
        });
        return Response.json({ updated: true }, { headers });
      }
      const messageText = typeof body.text === "string" ? body.text.trim() : "";
      if (type !== "FROM_MEMBERS" || !messageText || messageText.length > 2000)
        throw Error("Enter a member reply of up to 2000 characters");
      const current = await ebay(
        path +
          "/" +
          encodeURIComponent(id) +
          "?" +
          new URLSearchParams({
            conversation_type: "FROM_MEMBERS",
            limit: "1",
          }),
      );
      if (
        ["DELETED", "DELETE", "ARCHIVED", "ARCHIVE"].includes(
          current.conversationStatus,
        )
      )
        throw Error("Restore this conversation before replying.");
      const result = await ebay("/commerce/message/v1/send_message", "POST", {
        conversationId: id,
        messageText,
      });
      return Response.json({ ...result, sent: true }, { headers });
    }
    return Response.json(
      { error: "Unknown message action" },
      { status: 400, headers },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "eBay Messages is unavailable.";
    return Response.json({ error: message }, { status: 400, headers });
  }
});
