(function () {
  const folders = [
    ["Inbox", null, "ACTIVE", "folderInbox"],
    ["From members", "FROM_MEMBERS", "ACTIVE", "folderMembers"],
    ["Unread from members", "FROM_MEMBERS", "UNREAD", "folderUnreadMembers"],
    ["From eBay", "FROM_EBAY", "ACTIVE", "folderEbay"],
    ["Unread from eBay", "FROM_EBAY", "UNREAD", "folderUnreadEbay"],
    ["Sent", "FROM_MEMBERS", "ALL", "folderSent"],
    ["Deleted", null, "DELETED", "folderDeleted"],
    ["Archive", null, "ARCHIVED", "folderArchive"],
  ];
  const memberGlyph =
    '<path d="M14.7 5.4a3.65 3.65 0 0 1 0 7.14M16.7 15.2c3.3.34 5.1 2.3 5.1 5.05" opacity=".86"/><circle cx="9.05" cy="8.15" r="4.12" fill="currentColor" fill-opacity=".09"/><path d="M2.15 20.25c0-3.82 2.97-5.73 6.9-5.73s6.88 1.91 6.88 5.73" fill="currentColor" fill-opacity=".09"/>';
  const ebayGlyph =
    '<path d="M5.17 7.45h13.66c.86 0 1.53.67 1.6 1.51l.75 9.13A2.67 2.67 0 0 1 18.5 21H5.5a2.67 2.67 0 0 1-2.68-2.91l.75-9.13a1.61 1.61 0 0 1 1.6-1.51Z"/><path d="M8.28 10.1V6.57a3.72 3.72 0 1 1 7.44 0v3.53"/>';
  const unreadDot =
    '<circle class="folder-unread-dot" cx="20.7" cy="4" r="4.2"/>';
  const icons = {
    folderInbox:
      '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    folderMembers: memberGlyph,
    folderUnreadMembers: memberGlyph + unreadDot,
    folderEbay: ebayGlyph,
    folderUnreadEbay: ebayGlyph + unreadDot,
    folderSent:
      '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
    folderDeleted:
      '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    folderArchive:
      '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    image:
      '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m4 17 5-5 4 4 3-3 4 4"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    back: '<path d="m14 6-6 6 6 6"/>',
    refresh:
      '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1"/>',
    send: '<path d="m21 3-7 18-4-7-7-4Z M10 14 21 3"/>',
    read: '<path d="m3 8 9-5 9 5v12H3Z m0 0 9 6 9-6"/>',
    unread:
      '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
    archive:
      '<path d="M4 7v14h16V7M9 12h6"/><rect x="2" y="3" width="20" height="4" rx="1"/>',
    delete: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
    restore: '<path d="M4 9h10a6 6 0 0 1 0 12M4 9l5-5M4 9l5 5"/>',
    box: '<path d="m3 7 9-4 9 4v11l-9 4-9-4Zm0 0 9 4 9-4M12 11v11"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 6 9 7 9-7"/>',
  };
  function make(tag, text = "", cls = "") {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function icon(name) {
    const el = make("span", "", "msg-icon");
    el.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (icons[name] || icons.mail) +
      "</svg>";
    return el;
  }
  function button(label, fn, name) {
    const el = make("button", name ? "" : label);
    el.type = "button";
    el.onclick = fn;
    if (name) {
      el.append(icon(name));
      el.setAttribute("aria-label", label);
    }
    return el;
  }
  function safeUrl(value, image = false) {
    try {
      const u = new URL(value);
      if (u.protocol === "https:") return u.href;
      if (image && /^data:image\/(png|jpeg|webp|gif);base64,/i.test(value))
        return value;
    } catch {}
    return "";
  }
  function image(url, alt, cls) {
    const el = make("img", "", cls);
    el.src = safeUrl(url, true);
    el.alt = alt;
    el.loading = "lazy";
    el.referrerPolicy = "no-referrer";
    el.onerror = () => el.remove();
    return el;
  }
  function ebayBadge() {
    return image(
      "https://i.ebayimg.com/00/s/MjRYMjQ=/z/K38AAeSwHSho5X8H/$_1.PNG?set_id=2",
      "eBay",
      "msg-ebay-badge",
    );
  }
  function avatar(name, url, platform = false) {
    const el = make(
      "span",
      platform ? "" : (name || "?").slice(0, 1).toUpperCase(),
      "message-avatar",
    );
    if (!platform && !safeUrl(url, true)) {
      const palette = ["#e6c5f1", "#f6bfda", "#d8e8a5", "#bce5e8", "#f8d29b"];
      let hash = 0;
      for (const c of name || "?") hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
      el.style.background = palette[hash % palette.length];
      el.style.color = "#292929";
    }
    if (platform) el.append(ebayBadge());
    else if (safeUrl(url, true)) {
      const img = image(url, name, "msg-avatar-image");
      img.onerror = () => {
        el.textContent = (name || "?").slice(0, 1).toUpperCase();
      };
      el.replaceChildren(img);
    }
    return el;
  }
  function bodyText(body = "") {
    if (!/<[a-z][\s\S]*>/i.test(body)) return body;
    const doc = new DOMParser().parseFromString(
      body.replace(/<\/(?:p|div|tr|h[1-6])>|<br\s*\/?>/gi, "\n"),
      "text/html",
    );
    doc.querySelectorAll("script,style,template").forEach((n) => n.remove());
    return doc.body.textContent
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n\s*\n/g, "\n\n")
      .trim();
  }
  function party(row, seller, type) {
    const m = row.latestMessage || {};
    return type === "FROM_EBAY"
      ? "eBay"
      : (m.senderUsername === seller
          ? m.recipientUsername
          : m.senderUsername) || "eBay member";
  }
  function title(row) {
    if (row.messageSource === "FROM_EBAY")
      return (
        row.latestMessage?.subject ||
        row.conversationTitle ||
        "eBay notification"
      );
    return (
      row.context?.title ||
      row.latestMessage?.subject ||
      row.conversationTitle ||
      (row.referenceId ? "Item " + row.referenceId : "Message")
    );
  }
  function relative(value) {
    const date = new Date(value),
      mins = Math.floor((Date.now() - date) / 60000);
    if (!Number.isFinite(mins)) return "";
    if (mins < 1) return "Now";
    if (mins < 60) return mins + "m";
    if (mins < 1440) return Math.floor(mins / 60) + "h";
    if (mins < 10080) return Math.floor(mins / 1440) + "d";
    return date.toLocaleDateString("en-US", {
      timeZone: "America/Los_Angeles",
      month: "short",
      day: "numeric",
    });
  }
  function safeLink(value) {
    try {
      const u = new URL(value);
      if (["https:", "http:", "mailto:"].includes(u.protocol)) return u.href;
    } catch {}
    return "";
  }
  function link(label, url) {
    const a = make("a", label);
    a.href = safeLink(url);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a;
  }
  // Keep member anchors and bare URLs without accepting provider markup or scripts.
  function memberBody(body) {
    const out = make("p", "", "message-bubble");
    function text(value) {
      const parts = value.split(/(https?:\/\/[^\s<>]+)/g);
      for (let part of parts) {
        if (/^https?:\/\//.test(part)) {
          const tail = part.match(/[.,!?;:)]+$/)?.[0] || "";
          part = part.slice(0, part.length - tail.length);
          const href = safeLink(part);
          out.append(href ? link(part, href) : document.createTextNode(part));
          if (tail) out.append(document.createTextNode(tail));
        } else out.append(document.createTextNode(part));
      }
    }
    if (!/<[a-z][\s\S]*>/i.test(body)) text(body);
    else {
      const doc = new DOMParser().parseFromString(body, "text/html");
      doc
        .querySelectorAll("script,style,template,iframe,object,embed")
        .forEach((n) => n.remove());
      function visit(n) {
        if (n.nodeType === 3) {
          text(n.textContent);
          return;
        }
        if (n.tagName === "A" && safeLink(n.getAttribute("href"))) {
          out.append(link(n.textContent, n.getAttribute("href")));
          return;
        }
        if (n.tagName === "BR") out.append(document.createTextNode("\n"));
        for (const c of n.childNodes) visit(c);
        if (/^(P|DIV|LI|TR|H[1-6])$/.test(n.tagName))
          out.append(document.createTextNode("\n"));
      }
      visit(doc.body);
    }
    return out;
  }
  // Render provider HTML in an isolated document: no scripts, forms, same-origin access or tracking pixels.
  function emailDocument(body) {
    const doc = new DOMParser().parseFromString(body, "text/html");
    doc
      .querySelectorAll(
        "script,iframe,object,embed,form,input,button,link,meta,base,style,svg,math,video,audio,source,template",
      )
      .forEach((n) => n.remove());
    for (const el of doc.querySelectorAll("*")) {
      for (const a of [...el.attributes]) {
        if (
          /^on/i.test(a.name) ||
          [
            "srcdoc",
            "srcset",
            "background",
            "action",
            "formaction",
            "id",
            "title",
          ].includes(a.name)
        )
          el.removeAttribute(a.name);
        if (
          a.name === "style" &&
          /url\s*\(|expression|@import|behavior/i.test(a.value)
        )
          el.removeAttribute("style");
      }
      if (el.tagName === "A") {
        const href = safeLink(el.getAttribute("href"));
        if (href) {
          el.href = href;
          el.target = "_blank";
          el.rel = "noopener noreferrer";
        } else el.removeAttribute("href");
      }
      if (el.tagName === "IMG") {
        const src = safeUrl(el.getAttribute("src"));
        if (
          !src ||
          !/^https:\/\/([a-z0-9-]+\.)?(ebayimg\.com|ebaystatic\.com)\//i.test(
            src,
          ) ||
          Number(el.getAttribute("width")) === 1 ||
          Number(el.getAttribute("height")) === 1
        )
          el.remove();
        else {
          el.src = src;
          el.referrerPolicy = "no-referrer";
        }
      }
    }
    return (
      "<!doctype html><html><head><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src https://*.ebayimg.com https://*.ebaystatic.com; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\"><meta name=\"referrer\" content=\"no-referrer\"><style>body{margin:0 auto;padding:0;max-width:600px;overflow-wrap:anywhere}table{max-width:100%!important}img{max-width:100%;height:auto}</style></head><body>" +
      doc.body.innerHTML +
      "</body></html>"
    );
  }
  window.WorkspaceUtilities = {
    mount(page, name, client, storeId) {
      if (name === "research") {
        return window.ResearchWorkspace.mount(page,client,storeId);
      }
      page.classList.add("messages-workspace");
      page.innerHTML =
        '<div class="msg-page-heading"><h1>Messages</h1><button type="button" class="utility-refresh" aria-label="Refresh messages"></button></div><div class="message-layout"><nav aria-label="Message folders"></nav><div class="message-center"><div class="message-search"><input type="search" placeholder="Search messages" aria-label="Search messages"></div><div class="message-tools"></div><div class="message-list"></div><div class="message-pagination"></div></div><article class="message-thread" aria-label="Conversation"></article></div><p role="status" class="message-status"></p>';
      const nav = page.querySelector("nav"),
        list = page.querySelector(".message-list"),
        thread = page.querySelector(".message-thread"),
        tools = page.querySelector(".message-tools"),
        pagination = page.querySelector(".message-pagination"),
        status = page.querySelector(".message-status"),
        search = page.querySelector("input[type=search]"),
        refresh = page.querySelector(".utility-refresh");
      refresh.append(icon("refresh"));
      const folderHeading = make("div", "", "message-folder-heading");
      folderHeading.append(make("h1", "Messages"));
      nav.prepend(folderHeading);
      page.querySelector(".message-search").prepend(icon("search"));
      let folder = folders[0],
        generation = 0,
        threadVersion = 0,
        disposed = false,
        rows = [],
        pages = [],
        offset = 0,
        active = null,
        loading = false,
        sending = false,
        storeLogo = "",
        selected = new Set();
      const cache = new Map(),
        drafts = new Map(),
        attachments = new Map(),
        uncertain = new Map();
      let renderedKey = null;
      let currentData = null,
        currentSignature = "",
        searchTimer,
        searching = false;
      const key = (x) => x.source + ":" + x.row.conversationId;
      async function request(action, fields = {}) {
        const { data, error } = await client.functions.invoke("ebay-messages", {
          body: { action, store_id: storeId, ...fields },
        });
        if (error) {
          const detail = await error.context?.json?.().catch(() => null);
          throw Error(
            detail?.error ||
              error.message ||
              "Could not reach eBay. Try again.",
          );
        }
        if (data?.error) throw Error(data.error);
        return data;
      }
      let lightbox = null;
      function showImage(url, name, trigger) {
        lightbox?.close();
        const dialog = make("dialog", "", "message-lightbox");
        dialog.setAttribute("aria-label", name);
        const close = button("Close image", () => dialog.close(), "close");
        close.className = "message-lightbox-close";
        const img = image(url, name, "message-lightbox-image");
        img.loading = "eager";
        dialog.append(close, img);
        dialog.onclick = (event) => {
          if (event.target === dialog) dialog.close();
        };
        dialog.onclose = () => {
          dialog.remove();
          if (lightbox === dialog) lightbox = null;
          if (trigger?.isConnected) trigger.focus();
        };
        document.body.append(dialog);
        lightbox = dialog;
        dialog.showModal();
        close.focus();
      }
      function clearAttachments(id) {
        for (const a of attachments.get(id) || [])
          URL.revokeObjectURL(a.preview);
        attachments.delete(id);
      }
      function skeleton(target, mode) {
        target.setAttribute("aria-busy", "true");
        const wrap = make("div", "", "message-wait");
        const spinner = make("span", "", "message-spinner");
        spinner.setAttribute("role", "progressbar");
        spinner.setAttribute("aria-label", "Fetching messages");
        wrap.append(spinner);
        target.replaceChildren(wrap);
      }
      function emptyThread() {
        thread.removeAttribute("aria-busy");
        thread.classList.remove("notification-thread");
        const empty = make("div", "", "message-empty");
        empty.append(
          Object.assign(make("img", "", "message-mailbox"), {
            src: "https://i.ebayimg.com/00/s/MTUwMFgxNTAw/z/GD4AAOSwCYBlzRIZ/$_1.PNG?set_id=2",
            alt: "",
            width: 240,
            height: 240,
          }),
          make("h2", "Select a message to read."),
        );
        thread.replaceChildren(empty);
      }
      function showError(target, error, retry) {
        target.removeAttribute("aria-busy");
        const el = make("div", "", "message-error");
        el.setAttribute("role", "alert");
        el.append(make("p", error.message), button("Try again", retry));
        target.replaceChildren(el);
      }
      function closeThread() {
        if (sending) return;
        saveDraft();
        ++threadVersion;
        active = null;
        currentData = null;
        page.classList.remove("message-open");
        list.querySelector("[aria-current=true]")?.focus();
        renderList();
        emptyThread();
      }
      function saveDraft() {
        const input = thread.querySelector("textarea");
        if (renderedKey && input) drafts.set(renderedKey, input.value);
      }
      function renderTools() {
        tools.replaceChildren();
        const all = make("input");
        all.type = "checkbox";
        all.setAttribute("aria-label", "Select all visible messages");
        const visible = filtered();
        all.checked =
          visible.length > 0 && visible.every((x) => selected.has(key(x)));
        all.indeterminate =
          !all.checked && visible.some((x) => selected.has(key(x)));
        all.onchange = () => {
          visible.forEach((x) =>
            all.checked ? selected.add(key(x)) : selected.delete(key(x)),
          );
          renderList();
        };
        tools.append(
          all,
          make(
            "span",
            selected.size ? selected.size + " selected" : "",
            "message-selection",
          ),
        );
        for (const [label, action, ico] of [
          ["Delete", "DELETE", "delete"],
          ["Mark read", "READ", "read"],
          ["Mark unread", "UNREAD", "unread"],
          ["ARCHIVED", "DELETED"].includes(folder[2])
            ? ["Restore", "RESTORE", "restore"]
            : ["Archive", "ARCHIVE", "archive"],
        ]) {
          if (folder[2] === "DELETED" && action === "DELETE") continue;
          const b = button(label, () => bulk(action), ico);
          b.disabled = !selected.size || loading;
          tools.append(b);
        }
        tools.append(refresh);
      }
      async function bulk(update) {
        if (loading) return;
        loading = true;
        renderTools();
        const failed = [];
        for (const x of rows.filter((x) => selected.has(key(x)))) {
          try {
            await request("message_update", {
              id: x.row.conversationId,
              type: x.source,
              update,
            });
          } catch {
            failed.push(key(x));
          }
        }
        loading = false;
        const successful = rows.filter(
          (x) => selected.has(key(x)) && !failed.includes(key(x)),
        );
        if (["ARCHIVE", "DELETE", "RESTORE"].includes(update)) {
          const removed = new Set(successful.map(key));
          rows = rows.filter((x) => !removed.has(key(x)));
          if (active && removed.has(key(active))) closeThread();
        } else
          successful.forEach(
            (x) => (x.row.unreadCount = update === "READ" ? 0 : 1),
          );
        selected = new Set(failed);
        await load(0, true);
        if (failed.length)
          status.textContent =
            "Some messages could not be updated. Select them and try again.";
      }
      const rowDate = (row) =>
        Date.parse(row.latestMessage?.createdDate || row.createdDate) || 0;
      function pageBoundary(p) {
        return p.data.next ? p.boundary : -Infinity;
      }
      function listBoundary() {
        return folder[1] || pages.length < 2
          ? -Infinity
          : Math.max(...pages.map(pageBoundary));
      }
      function filtered() {
        const q = search.value.trim().toLocaleLowerCase();
        return rows
          .filter((x) => rowDate(x.row) >= listBoundary())
          .filter(
            (x) =>
              !q ||
              [
                party(x.row, x.seller, x.source),
                title(x.row),
                bodyText(x.row.latestMessage?.messageBody || ""),
                ...(x.row.context?.orders || []).map((o) => o.id),
              ]
                .join(" ")
                .toLocaleLowerCase()
                .includes(q),
          );
      }
      function renderList() {
        const scroll = list.scrollTop;
        const listTop = list.getBoundingClientRect().top;
        const oldAnchor = [...list.children].find(
          (el) => el.getBoundingClientRect().bottom > listTop,
        );
        const anchorKey = oldAnchor?.dataset.key;
        const anchorOffset = oldAnchor
          ? oldAnchor.getBoundingClientRect().top - listTop
          : 0;
        list.removeAttribute("aria-busy");
        const existing = new Map(
          [...list.children]
            .filter((el) => el.dataset.key)
            .map((el) => [el.dataset.key, el]),
        );
        const children = [];
        for (const x of filtered()) {
          const signature = JSON.stringify([
            x.row,
            x.seller,
            active && key(active) === key(x),
            selected.has(key(x)),
          ]);
          const previousRow = existing.get(key(x));
          if (
            previousRow?.dataset.signature === signature &&
            previousRow.querySelector("input").checked === selected.has(key(x))
          ) {
            children.push(previousRow);
            continue;
          }
          const { row, source, seller } = x,
            m = row.latestMessage || {},
            who = party(row, seller, source),
            item = make("div", "", "message-row");
          item.dataset.key = key(x);
          item.dataset.signature = signature;
          const check = make("input");
          check.type = "checkbox";
          check.checked = selected.has(key(x));
          check.setAttribute("aria-label", "Select " + title(row));
          check.onchange = () => {
            check.checked ? selected.add(key(x)) : selected.delete(key(x));
            renderTools();
          };
          const entry = button("", () => open(x));
          entry.className =
            "message-entry" + (row.unreadCount ? " unread" : "");
          if (active && key(active) === key(x))
            entry.setAttribute("aria-current", "true");
          const visual = make("span", "", "message-visual");
          if (safeUrl(row.context?.image, true)) {
            visual.append(
              image(row.context.image, "", "message-product-image"),
            );
            visual.append(
              avatar(who, row.context?.buyerAvatar, source === "FROM_EBAY"),
            );
            visual.classList.add("has-product");
          } else
            visual.append(
              avatar(who, row.context?.buyerAvatar, source === "FROM_EBAY"),
            );
          const copy = make("span", "", "message-entry-copy"),
            head = make("span", "", "message-entry-head");
          const time = make("time", relative(m.createdDate || row.createdDate));
          head.append(make("strong", who), time);
          copy.append(head, make("span", title(row), "message-subject"));
          if (m.messageBody && source !== "FROM_EBAY") {
            const preview = make("small", bodyText(m.messageBody));
            if (m.senderUsername === seller)
              preview.prepend(make("span", "You: ", "message-sent-prefix"));
            copy.append(preview);
          }
          entry.append(visual, copy);
          item.append(check, entry);
          children.push(item);
        }
        if (!filtered().length) {
          const el = make("div", "", "message-list-empty");
          el.append(
            make(
              "h2",
              search.value ? "No matching messages" : "No messages here",
            ),
          );
          children.push(el);
        }
        const wanted = new Set(children);
        for (const child of [...list.children])
          if (!wanted.has(child)) child.remove();
        children.forEach((child, index) => {
          if (list.children[index] !== child)
            list.insertBefore(child, list.children[index] || null);
        });
        if (!active) {
          if (!rows.length && !search.value) thread.replaceChildren();
          else if (!thread.querySelector(".message-empty")) emptyThread();
        }
        const anchor = [...list.children].find(
          (el) => el.dataset.key === anchorKey,
        );
        list.scrollTop = anchor
          ? scroll + anchor.getBoundingClientRect().top - listTop - anchorOffset
          : scroll;
        renderTools();
        pagination.replaceChildren();
      }
      async function load(nextOffset = 0, quiet = false, append = false) {
        if (disposed) return;
        const version = ++generation;
        const loadingIndicator = append
          ? setTimeout(() => {
              if (!disposed && version === generation && loading)
                skeleton(pagination, "more");
            }, 150)
          : null;
        loading = true;
        refresh.disabled = true;
        status.textContent = "";
        if (!quiet && !append) {
          selected.clear();
          saveDraft();
          active = null;
          currentData = null;
          ++threadVersion;
          page.classList.remove("message-open");
          emptyThread();
          skeleton(list, "list");
          tools.replaceChildren();
          pagination.replaceChildren();
        }
        nav
          .querySelectorAll("button")
          .forEach((b, i) =>
            b.setAttribute("aria-pressed", String(folders[i] === folder)),
          );
        try {
          const types = (
            folder[1] ? [folder[1]] : ["FROM_MEMBERS", "FROM_EBAY"]
          ).filter(
            (source) =>
              !append ||
              (pages.find((p) => p.source === source)?.data.next &&
                (folder[1] ||
                  pageBoundary(pages.find((p) => p.source === source)) ===
                    listBoundary())),
          );
          const result = await Promise.all(
            types.map(async (source) => ({
              source,
              data: await request("message_list", {
                type: source,
                status: folder[2],
                offset: append
                  ? Number(
                      pages.find((p) => p.source === source)?.data.offset || 0,
                    ) + 25
                  : nextOffset,
                sent: folder[0] === "Sent",
              }),
            })),
          );
          if (disposed || version !== generation) return;
          for (const p of result) {
            p.data.offset = append
              ? Number(
                  pages.find((old) => old.source === p.source)?.data.offset ||
                    0,
                ) + 25
              : nextOffset;
            p.boundary = p.data.conversations?.length
              ? Math.min(...p.data.conversations.map(rowDate))
              : (pages.find((old) => old.source === p.source)?.boundary ??
                Infinity);
          }
          const latestPages = result;
          if (append)
            pages = pages.map(
              (p) => result.find((n) => n.source === p.source) || p,
            );
          else if (!quiet || !pages.length) pages = result;
          if (!quiet) offset = nextOffset;
          storeLogo =
            latestPages.find((p) => p.data.storeLogo)?.data.storeLogo ||
            storeLogo;
          const previousRows = append || quiet ? rows : [];
          rows = latestPages
            .flatMap(({ source, data }) =>
              (data.conversations || []).map((row) => ({
                row: { ...row, messageSource: source },
                source,
                seller: data.seller,
              })),
            )
            .sort(
              (a, b) =>
                Date.parse(
                  b.row.latestMessage?.createdDate || b.row.createdDate,
                ) -
                Date.parse(
                  a.row.latestMessage?.createdDate || a.row.createdDate,
                ),
            );
          rows = [
            ...new Map(
              [...previousRows, ...rows].map((x) => [key(x), x]),
            ).values(),
          ].sort(
            (a, b) =>
              Date.parse(
                b.row.latestMessage?.createdDate || b.row.createdDate,
              ) -
              Date.parse(a.row.latestMessage?.createdDate || a.row.createdDate),
          );
          if (active) {
            const fresh = rows.find((x) => key(x) === key(active));
            if (fresh) active = fresh;
          }
          loading = false;
          renderList();

          return true;
        } catch (error) {
          if (disposed || version !== generation) return;
          if (append) {
            status.textContent = error.message;
            pagination.replaceChildren(
              button(
                "Retry loading messages",
                () => load(offset + 25, false, true),
                "refresh",
              ),
            );
          } else if (!quiet) showError(list, error, () => load(nextOffset));
          else
            status.textContent =
              "Messages could not refresh. Your current conversation is still available.";
        } finally {
          clearTimeout(loadingIndicator);
          if (version === generation) {
            pagination.removeAttribute("aria-busy");
            if (pagination.querySelector(".message-wait"))
              pagination.replaceChildren();
            loading = false;
            refresh.disabled = false;
            if (!status.textContent && !searching)
              requestAnimationFrame(fillList);
          }
        }
      }
      function headerFor(x) {
        const who = party(x.row, x.seller, x.source),
          header = make("div", "", "message-thread-header");
        header.append(
          button("Back to inbox", closeThread, "back"),

          x.source === "FROM_EBAY"
            ? make("span", "")
            : link(who, "https://www.ebay.com/usr/" + encodeURIComponent(who)),
        );
        return header;
      }
      function contextCard(x) {
        const row = x.row,
          meta = row.context || {};
        if (!row.referenceId && !meta.title) return null;
        const card = make("div", "", "message-context");
        if (safeUrl(meta.image, true))
          card.append(image(meta.image, "", "message-context-image"));
        const copy = make("div");
        copy.append(
          link(
            meta.title || title(row),
            "https://www.ebay.com/itm/" + encodeURIComponent(row.referenceId),
          ),
        );
        for (const order of meta.orders || []) {
          const line = make("div", "", "message-order-link");
          line.append(
            make("span", "Order number: "),
            link(
              order.id,
              "https://www.ebay.com/ord/show?orderid=" +
                encodeURIComponent(order.id),
            ),
          );
          copy.append(line);
        }
        card.append(copy);
        return card;
      }
      function renderThread(x, data, keepScroll = false) {
        saveDraft();
        const oldInput = thread.querySelector("textarea"),
          restoreFocus = keepScroll && document.activeElement === oldInput,
          caret = oldInput?.selectionStart;
        renderedKey = key(x);
        const previous = thread.querySelector(".message-timeline"),
          nearBottom =
            !previous ||
            previous.scrollHeight - previous.scrollTop - previous.clientHeight <
              90,
          oldScroll = previous?.scrollTop || 0;
        thread.removeAttribute("aria-busy");
        thread.classList.toggle(
          "notification-thread",
          x.source === "FROM_EBAY",
        );
        thread.replaceChildren(headerFor(x));
        const card = contextCard(x);
        if (card) thread.append(card);
        const timeline = make("div", "", "message-timeline");
        timeline.setAttribute("role", "log");
        timeline.setAttribute("aria-label", "Message history");
        thread.append(timeline);
        if (data.next) {
          const older = button("Earlier messages", async () => {
            older.disabled = true;
            const version = threadVersion;
            try {
              const more = await request("message_thread", {
                id: x.row.conversationId,
                type: x.source,
                offset: Number(data.offset || 0) + 25,
              });
              if (
                !disposed &&
                version === threadVersion &&
                active &&
                key(active) === key(x)
              ) {
                const byId = new Map(
                  [...data.messages, ...(more.messages || [])].map((m) => [
                    m.messageId,
                    m,
                  ]),
                );
                currentData = { ...more, messages: [...byId.values()] };
                cache.set(key(x), currentData);
                renderThread(x, currentData, true);
              }
            } catch (e) {
              older.disabled = false;
              status.textContent = e.message;
            }
          });
          timeline.append(older);
        }
        let day = "";
        const messages = (data.messages || [])
          .slice()
          .sort(
            (a, b) => Date.parse(a.createdDate) - Date.parse(b.createdDate),
          );
        for (const m of messages) {
          const date = new Date(m.createdDate),
            label = date.toLocaleDateString("en-US", {
              timeZone: "America/Los_Angeles",
              month: "short",
              day: "numeric",
              year: "numeric",
            });
          if (label !== day && x.source !== "FROM_EBAY") {
            timeline.append(make("div", label, "message-day"));
            day = label;
          }
          const own = m.senderUsername === x.seller,
            item = make(
              "div",
              "",
              "message-bubble-row" + (own ? " outgoing" : " incoming"),
            );
          const identity = own ? x.seller : m.senderUsername || "eBay";
          item.setAttribute("aria-label", own ? "You" : identity);
          item.append(
            avatar(
              identity,
              own ? storeLogo : x.row.context?.buyerAvatar,
              x.source === "FROM_EBAY",
            ),
          );
          const content = make("div", "", "message-bubble-content");
          if (
            x.source === "FROM_EBAY" &&
            /<[a-z][\s\S]*>/i.test(m.messageBody || "")
          ) {
            const frame = make("iframe", "", "message-email");
            frame.title = m.subject || "eBay notification";
            frame.setAttribute(
              "sandbox",
              "allow-popups allow-popups-to-escape-sandbox",
            );
            frame.referrerPolicy = "no-referrer";
            frame.srcdoc = emailDocument(m.messageBody);
            content.append(frame);
          } else {
            if (bodyText(m.messageBody || "").trim())
              content.append(memberBody(m.messageBody));
          }
          for (const media of m.messageMedia || []) {
            const url = safeUrl(media.mediaUrl);
            if (!url) continue;
            const a = link(media.mediaName || "Attachment", url);
            a.className = "message-attachment";
            if (media.mediaType === "IMAGE")
              a.replaceChildren(
                image(
                  url,
                  media.mediaName || "Message attachment",
                  "message-attachment-image",
                ),
              );
            if (media.mediaType === "IMAGE")
              a.onclick = (event) => {
                event.preventDefault();
                showImage(url, media.mediaName || "Message attachment", a);
              };
            content.append(a);
          }
          const time = make(
            "time",
            date.toLocaleTimeString("en-US", {
              timeZone: "America/Los_Angeles",
              hour: "numeric",
              minute: "2-digit",
            }),
            "message-time",
          );
          time.dateTime = m.createdDate;
          if (x.source !== "FROM_EBAY") content.append(time);
          item.append(content);
          timeline.append(item);
        }
        if (
          x.source === "FROM_MEMBERS" &&
          !["ARCHIVE", "ARCHIVED", "DELETE", "DELETED"].includes(
            data.conversationStatus,
          )
        ) {
          const form = make("form", "", "message-composer"),
            input = make("textarea"),
            send = button("Send message", null, "send"),
            feedback = make("p", "", "message-send-feedback");
          input.setAttribute(
            "aria-label",
            "Message to " + party(x.row, x.seller, x.source),
          );
          input.placeholder = "Send message";
          input.maxLength = 2000;
          input.rows = 1;
          input.readOnly = sending;
          input.value = drafts.get(key(x)) || "";
          send.type = "submit";
          send.disabled =
            !input.value.trim() || sending || uncertain.has(key(x));
          feedback.setAttribute("role", "status");
          input.oninput = () => {
            if (
              feedback.textContent === "Add a message to send with your images."
            )
              feedback.textContent = "";
            drafts.set(key(x), input.value);
            send.disabled =
              !input.value.trim() || sending || uncertain.has(key(x));
          };
          input.onkeydown = (e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              form.requestSubmit();
            }
          };
          const picker = make("input");
          picker.type = "file";
          picker.accept = "image/jpeg,image/png,image/gif,image/webp";
          picker.multiple = true;
          picker.hidden = true;
          picker.setAttribute("aria-label", "Choose images");
          const attach = button("Attach images", () => picker.click(), "image");
          attach.className = "message-attach-button";
          attach.disabled = sending || uncertain.has(key(x));
          const previews = make("div", "", "message-attachment-previews");
          function renderPreviews() {
            previews.replaceChildren();
            for (const attachment of attachments.get(key(x)) || []) {
              const tile = make("div", "", "message-attachment-preview");
              const thumbnail = make("img");
              thumbnail.src = attachment.preview;
              thumbnail.alt = attachment.file.name;
              const remove = button(
                "Remove " + attachment.file.name,
                () => {
                  if (sending || uncertain.has(key(x))) return;
                  attachments.set(
                    key(x),
                    (attachments.get(key(x)) || []).filter(
                      (a) => a !== attachment,
                    ),
                  );
                  URL.revokeObjectURL(attachment.preview);
                  renderPreviews();
                },
                "close",
              );
              remove.disabled = sending || uncertain.has(key(x));
              tile.append(thumbnail, remove);
              previews.append(tile);
            }
            previews.hidden = !previews.childElementCount;
          }
          picker.onchange = () => {
            const chosen = [...picker.files];
            picker.value = "";
            const current = attachments.get(key(x)) || [];
            if (current.length + chosen.length > 5) {
              feedback.textContent = "Attach up to 5 images per message.";
              return;
            }
            if (
              chosen.some(
                (f) =>
                  ![
                    "image/jpeg",
                    "image/png",
                    "image/gif",
                    "image/webp",
                  ].includes(f.type) ||
                  !f.size ||
                  f.size > 5 * 1024 * 1024,
              )
            ) {
              feedback.textContent =
                "Choose JPG, PNG, GIF or WebP images, up to 5 MB each.";
              return;
            }
            attachments.set(key(x), [
              ...current,
              ...chosen.map((file) => ({
                file,
                preview: URL.createObjectURL(file),
              })),
            ]);
            feedback.textContent = input.value.trim()
              ? ""
              : "Add a message to send with your images.";
            renderPreviews();
          };
          renderPreviews();
          form.append(previews, attach, picker, input, send, feedback);
          thread.append(form);
          const pending = uncertain.get(key(x));
          if (pending) {
            feedback.textContent =
              "Delivery is unconfirmed. Check the conversation before sending this message again.";
            feedback.append(
              button("Check conversation", () => open(x, true)),
              button("Allow another attempt", () => {
                uncertain.delete(key(x));
                feedback.replaceChildren();
                send.disabled = !input.value.trim() || sending;
              }),
            );
          }
          if (restoreFocus) {
            input.focus({ preventScroll: true });
            input.setSelectionRange(caret || 0, caret || 0);
          }
          form.onsubmit = async (e) => {
            e.preventDefault();
            if (sending || uncertain.has(key(x)) || !input.value.trim()) return;
            const text = input.value.trim(),
              version = threadVersion,
              started = Date.now();
            sending = true;
            send.disabled = true;
            input.readOnly = true;
            form.setAttribute("aria-busy", "true");
            attach.disabled = true;
            let attempted = false;
            const messageMedia = [];
            try {
              for (const attachment of attachments.get(key(x)) || []) {
                if (!attachment.media) {
                  const dataUrl = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = () =>
                      reject(Error("Could not read image."));
                    reader.readAsDataURL(attachment.file);
                  });
                  attachment.media = await request("message_image", {
                    id: x.row.conversationId,
                    type: x.source,
                    name: attachment.file.name,
                    data: dataUrl,
                  });
                }
                messageMedia.push(attachment.media);
              }
              attempted = true;
              const result = await request("message_reply", {
                id: x.row.conversationId,
                type: x.source,
                text,
                ...(messageMedia.length ? { media: messageMedia } : {}),
              });
              if (!result?.sent)
                throw Error("eBay did not confirm acceptance.");
              drafts.delete(key(x));
              clearAttachments(key(x));
              input.value = "";
              if (disposed || version !== threadVersion) return;
              const sent = {
                messageId: result.messageId || "accepted-" + started,
                senderUsername: x.seller,
                recipientUsername: party(x.row, x.seller, x.source),
                messageBody: result.messageBody || text,
                messageMedia: result.messageMedia || messageMedia,
                createdDate:
                  result.createdDate || new Date(started).toISOString(),
                acceptedLocally: true,
              };
              currentData = {
                ...currentData,
                messages: [...(currentData?.messages || []), sent],
              };
              cache.set(key(x), currentData);
              x.row.latestMessage = sent;
              sending = false;
              renderThread(x, currentData, true);
              renderList();
              await open(x, true);
            } catch (error) {
              if (attempted)
                uncertain.set(key(x), { text, started, media: messageMedia });
              if (!disposed && active && key(active) === key(x)) {
                sending = false;
                renderThread(x, currentData || { messages: [] }, true);
                if (!attempted)
                  thread.querySelector(".message-send-feedback").textContent =
                    "Image upload failed. Nothing was sent. " + error.message;
              }
            } finally {
              sending = false;
              form.removeAttribute("aria-busy");
              input.readOnly = false;
            }
          };
        }
        let followImages = !keepScroll || nearBottom;
        for (const event of ["wheel", "touchstart", "pointerdown"])
          timeline.addEventListener(
            event,
            () => {
              followImages = false;
            },
            { passive: true },
          );
        timeline.querySelectorAll("img").forEach((img) =>
          img.addEventListener(
            "load",
            () => {
              if (followImages && timeline.isConnected)
                timeline.scrollTop = timeline.scrollHeight;
            },
            { once: true },
          ),
        );
        if (keepScroll && !nearBottom) timeline.scrollTop = oldScroll;
        else timeline.scrollTop = timeline.scrollHeight;
      }
      async function open(x, quiet = false) {
        if (sending) return;
        const same = active && key(active) === key(x);
        saveDraft();
        active = x;
        const version = ++threadVersion;
        page.classList.add("message-open");
        if (!quiet) renderList();
        if (!quiet) {
          currentSignature = "";
          currentData = cache.get(key(x)) || null;
          if (currentData) {
            renderThread(x, currentData);
            return;
          } else {
            renderedKey = null;
            thread.replaceChildren(headerFor(x));
            const card = contextCard(x);
            if (card) thread.append(card);
            const placeholder = make("div", "", "message-timeline");
            skeleton(placeholder, "thread");
            thread.append(placeholder);
            thread.setAttribute("aria-busy", "true");
          }
        }
        try {
          let data = await request("message_thread", {
            id: x.row.conversationId,
            type: x.source,
            offset: 0,
          });
          if (disposed || version !== threadVersion) return;
          if (x.source === "FROM_MEMBERS" && !x.row.context?.title) {
            const subject = (data.messages || []).find(
              (m) => m.subject,
            )?.subject;
            if (subject) x.row.context = { ...x.row.context, title: subject };
          }
          const old = same ? currentData : null;
          const pending = uncertain.get(key(x));
          if (
            pending &&
            (data.messages || []).some(
              (m) =>
                m.senderUsername === x.seller &&
                m.messageBody?.trim() === pending.text &&
                (m.messageMedia || []).length ===
                  (pending.media || []).length &&
                Date.parse(m.createdDate) >= pending.started - 5000,
            )
          ) {
            uncertain.delete(key(x));
            clearAttachments(key(x));
            drafts.delete(key(x));
            const input = thread.querySelector("textarea");
            if (input) input.value = "";
            currentSignature = "";
          }
          const retained = (old?.messages || []).filter(
            (m) =>
              m.acceptedLocally &&
              !(data.messages || []).some(
                (n) =>
                  n.senderUsername === x.seller &&
                  n.messageBody === m.messageBody &&
                  (n.messageMedia || []).length ===
                    (m.messageMedia || []).length &&
                  Math.abs(
                    Date.parse(n.createdDate) - Date.parse(m.createdDate),
                  ) < 120000,
              ),
          );
          if (old && Number(old.offset) > 0) {
            const merged = new Map(
              [
                ...(old.messages || []).filter((m) => !m.acceptedLocally),
                ...(data.messages || []),
                ...retained,
              ].map((m) => [m.messageId, m]),
            );
            data = {
              ...data,
              offset: old.offset,
              next: old.next,
              messages: [...merged.values()],
            };
          } else if (retained.length)
            data = {
              ...data,
              messages: [...(data.messages || []), ...retained],
            };
          cache.set(key(x), data);
          currentData = data;
          const signature = JSON.stringify([
            data.messages,
            data.conversationStatus,
            x.row.context,
            uncertain.has(key(x)),
          ]);
          if (
            signature !== currentSignature ||
            !same ||
            !thread.querySelector(".message-timeline")
          ) {
            currentSignature = signature;
            renderThread(x, data, quiet);
          }
          if (x.row.unreadCount) {
            try {
              await request("message_update", {
                id: x.row.conversationId,
                type: x.source,
                update: "READ",
              });
              if (disposed || version !== threadVersion) return;
              x.row.unreadCount = 0;
              renderList();
            } catch {
              status.textContent =
                "Message opened. Read status could not sync yet.";
            }
          }
        } catch (error) {
          if (disposed || version !== threadVersion) return;
          if (!quiet && !currentData) showError(thread, error, () => open(x));
          else
            status.textContent =
              "Conversation could not refresh. " + error.message;
        }
      }
      for (const f of folders) {
        const item = button(f[0], () => {
          if (sending) return;
          folder = f;
          search.value = "";
          load();
        });
        item.prepend(icon(f[3]));
        nav.append(item);
      }
      function fillList() {
        if (
          !disposed &&
          !loading &&
          list.clientHeight > 0 &&
          pages.some((p) => p.data.next) &&
          list.scrollHeight - list.scrollTop - list.clientHeight < 240
        )
          load(offset + 25, false, true);
      }
      list.onscroll = fillList;
      search.oninput = () => {
        selected.clear();
        renderList();
        clearTimeout(searchTimer);
        searchTimer = setTimeout(async () => {
          const q = search.value.trim(),
            searchFolder = folder;
          if (!q || loading) return;
          searching = true;
          page
            .querySelector(".message-search")
            .setAttribute("aria-busy", "true");
          try {
            while (
              !disposed &&
              search.value.trim() === q &&
              folder === searchFolder &&
              filtered().length < 20 &&
              pages.some((p) => p.data.next)
            ) {
              if (!(await load(offset + 25, false, true))) break;
            }
          } finally {
            searching = false;
            page.querySelector(".message-search").removeAttribute("aria-busy");
          }
        }, 350);
      };
      refresh.onclick = async () => {
        if (sending || loading) return;
        cache.clear();
        await load(0, true);
        if (active) await open(active, true);
      };
      emptyThread();
      load();
      return () => {
        disposed = true;
        ++generation;
        ++threadVersion;
        clearTimeout(searchTimer);
        lightbox?.close();
        for (const id of attachments.keys()) clearAttachments(id);
        cache.clear();
        drafts.clear();
      };
    },
    bodyText,
    emailDocument,
  };
})();
