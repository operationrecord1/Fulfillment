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
    sync: '<path d="M3 11a9 9 0 0 1 15.4-5.4L21 8m0-5v5h-5M21 13a9 9 0 0 1-15.4 5.4L3 16m0 5v-5h5"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    select: '<path d="m2 6 2 2 4-4m-6 12 2 2 4-4M12 6h9M12 12h9M12 18h9"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    readMail: '<path d="m3 9 7.9-5.5a2 2 0 0 1 2.2 0L21 9a2 2 0 0 1 1 1.7V19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8.3A2 2 0 0 1 3 9Zm-.5 1 8.5 5a2 2 0 0 0 2 0l8.5-5"/>',
    unreadMail: '<path d="M14 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-7M3 7l8 5a2 2 0 0 0 2 0l3-2"/><circle cx="20" cy="4" r="3" fill="currentColor"/>',
    folders: '<path d="M3 17V6a2 2 0 0 1 2-2h5l2 3h6a2 2 0 0 1 2 2v1m-16 8 2-6a2 2 0 0 1 2-1.4h13a1 1 0 0 1 1 1.4l-2.2 6.5a2 2 0 0 1-1.9 1.4H5a2 2 0 0 1-2-2Z"/>',
    move: '<path d="M3 9V6a2 2 0 0 1 2-2h5l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2M2 14h11m-4-4 4 4-4 4"/>',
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
        `<div class="msg-page-heading"><h1>Messages</h1></div>
        <div class="message-layout">
          <nav aria-label="Message folders"></nav>
          <div class="message-center">
            <div class="message-controls">
              <div class="message-search-line">
                <div class="message-search">
                  <input type="search" placeholder="Search messages" aria-label="Search messages" autocomplete="off" enterkeyhint="search">
                </div>
                <button type="button" class="utility-refresh" aria-label="Resync"></button>
              </div>
              <div class="message-tools" role="group" aria-label="Message actions"></div>
            </div>
            <div class="message-list" role="region" aria-label="Message list"></div>
            <div class="message-pagination"></div>
            <div class="message-hint" role="tooltip" hidden></div>
            <div class="message-feedback" role="status" aria-live="polite" aria-atomic="true"></div>
          </div>
          <article class="message-thread" aria-label="Conversation"></article>
        </div><p role="status" class="message-status"></p>`;
      const nav = page.querySelector("nav"),
        center = page.querySelector(".message-center"),
        list = page.querySelector(".message-list"),
        thread = page.querySelector(".message-thread"),
        tools = page.querySelector(".message-tools"),
        pagination = page.querySelector(".message-pagination"),
        status = page.querySelector(".message-status"),
        search = page.querySelector("input[type=search]"),
        refresh = page.querySelector(".utility-refresh"),
        searchBox = page.querySelector(".message-search"),
        hint = page.querySelector(".message-hint"),
        feedback = page.querySelector(".message-feedback");
      const folderHeading = make("div", "", "message-folder-heading");
      folderHeading.append(make("h1", "Messages"));
      nav.prepend(folderHeading);
      searchBox.prepend(icon("search"));
      let folder = folders[0],
        generation = 0,
        threadVersion = 0,
        disposed = false,
        rows = [],
        pages = [],
        active = null,
        loading = false,
        sending = false,
        storeLogo = "",
        selecting = false,
        mutating = false,
        syncing = false,
        searchVersion = 0,
        searchTimer,
        searching = false,
        syncTimer,
        feedbackTimer;
      const cache = new Map(),
        selected = new Set(),
        reading = new Set(),
        renderedRows = new WeakMap(),
        searchIndex = new WeakMap(),
        drafts = new Map(),
        attachments = new Map(),
        uncertain = new Map();
      let renderedKey = null;
      let currentData = null,
        currentSignature = "";
      const key = (x) => x.source + ":" + x.row.conversationId;
      // eBay may return read notifications for a request filtered by UNREAD.
      // A conversation count, including an explicit zero, outranks the last message.
      function isUnread({ row, seller, source }) {
        if (row.unreadCount != null) return Number(row.unreadCount) > 0;
        const last = row.latestMessage;
        return row.conversationStatus === "UNREAD" ||
          (last?.readStatus === false && (source === "FROM_EBAY" || last.senderUsername !== seller));
      }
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
        // Blob URLs are accepted only for this reader's own unsent local files.
        if (url.startsWith("blob:") && [...attachments.values()].some(
          (files) => files.some((file) => file.preview === url),
        )) img.src = url;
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
        reader.reset();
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
        if (target === thread) reader.reset();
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
        const input = thread.querySelector(".message-composer textarea");
        if (renderedKey && input) drafts.set(renderedKey, input.value);
      }
      // Keep the controls mounted so search, focus and keyboard navigation survive list updates.
      const clearSearch = button("Clear search", () => {
        search.value = "";
        search.oninput();
        search.focus();
      }, "close");
      clearSearch.hidden = true;
      searchBox.append(clearSearch);
      searchBox.onpointerdown = () => searchBox.removeAttribute("data-keyboard");
      search.onfocus = () => {
        if (keyboardFocus) searchBox.setAttribute("data-keyboard", "");
      };
      search.onblur = () => searchBox.removeAttribute("data-keyboard");
      searchBox.onclick = (e) => {
        if (!e.target.closest("button")) search.focus();
      };
      const selector = make("div", "", "message-selector"),
        start = button("Select messages", () => beginSelection(true), "select"),
        master = make("label", "", "message-master"),
        all = make("input"),
        count = make("span"),
        options = button("Selection options", () => toggleMenu(options), "down"),
        actions = make("div", "", "message-actions"),
        move = button("Folders", () => toggleMenu(move), "folders"),
        menu = make("div", "", "message-menu");
      let menuTrigger = null, selectionAnchor = null, keyboardFocus = false;
      const actionButtons = new Map();
      const actionNames = {
        DELETE: ["Delete", "delete", "delete"],
        READ: ["Mark read", "readMail", "mark as read"],
        UNREAD: ["Mark unread", "unreadMail", "mark as unread"],
        ARCHIVE: ["Archive", "archive", "archive"],
        RESTORE: ["Restore to Inbox", "restore", "restore to Inbox"],
      };
      start.append(make("span", "Select"));
      all.type = "checkbox";
      all.setAttribute("aria-label", "Select all visible messages");
      all.onchange = () => choose(all.checked ? "all" : "none", true);
      master.append(all, count);
      selector.append(start, master, options);
      for (const [action, [label, name]] of Object.entries(actionNames)) {
        const control = button(label, () => perform(action), name);
        control.dataset.action = action;
        if (action === "DELETE") control.append(make("span", label));
        actionButtons.set(action, control);
        actions.append(control);
      }
      move.append(icon("move"));
      actions.append(move);
      menu.hidden = true;
      menu.setAttribute("role", "menu");
      for (const trigger of [options, move]) {
        trigger.setAttribute("aria-haspopup", "menu");
        trigger.setAttribute("aria-expanded", "false");
        trigger.onkeydown = (e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            toggleMenu(trigger, e.key === "ArrowUp");
          }
        };
      }
      tools.append(selector, actions, menu);
      const syncLabel = make("span", "Resync", "message-sync-label");
      refresh.append(icon("sync"), icon("check"), icon("close"), syncLabel);
      refresh.setAttribute("aria-live", "polite");

      function setSync(state) {
        clearTimeout(syncTimer);
        refresh.dataset.state = state;
        refresh.setAttribute("aria-busy", String(state === "syncing"));
        const label = { syncing: "Syncing", synced: "Synced", cancel: "Cancel" }[state] || "Resync";
        refresh.setAttribute("aria-label", state === "cancel" ? "Cancel selection" : label);
        syncLabel.textContent = label;
        if (state === "synced") syncTimer = setTimeout(() => setSync("idle"), 2200);
      }
      setSync("idle");

      function dismissFeedback() {
        clearTimeout(feedbackTimer);
        feedback.replaceChildren();
      }
      function scheduleDismiss() {
        clearTimeout(feedbackTimer);
        if (!feedback.matches(":hover") && !feedback.contains(document.activeElement)) {
          feedbackTimer = setTimeout(dismissFeedback, feedback.querySelector("button") ? 8500 : 3100);
        }
      }
      function notify(text, controls = [], persistent = false) {
        if (disposed) return;
        dismissFeedback();
        const note = make("div", "", "message-note");
        note.append(make("span", text));
        for (const [label, fn] of controls) {
          const control = button(label, fn);
          control.dataset.primary = String(label === "Undo");
          note.append(control);
        }
        feedback.append(note);
        if (!persistent) {
          note.onpointerenter = note.onfocusin = () => clearTimeout(feedbackTimer);
          note.onpointerleave = scheduleDismiss;
          note.onfocusout = () => queueMicrotask(() => {
            if (!disposed && note.isConnected) scheduleDismiss();
          });
          scheduleDismiss();
        }
      }
      function hideHint() {
        hint.hidden = true;
      }
      function showHint(control) {
        if (!control.dataset.tip || menuTrigger || control.disabled) return;
        hint.textContent = control.dataset.tip;
        hint.hidden = false;
        const box = center.getBoundingClientRect(), rect = control.getBoundingClientRect();
        const left = rect.left - box.left + (rect.width - hint.offsetWidth) / 2;
        hint.style.left = Math.max(6, Math.min(left, center.clientWidth - hint.offsetWidth - 6)) + "px";
        hint.style.top = rect.bottom - box.top + 5 + "px";
      }
      for (const control of [options, move, refresh, ...actionButtons.values()]) {
        control.onpointerenter = (e) => { if (e.pointerType === "mouse") showHint(control); };
        control.onfocus = () => { if (control.matches(":focus-visible")) showHint(control); };
        control.onpointerleave = control.onblur = control.onpointerdown = hideHint;
      }
      function closeMenu(focus = false) {
        if (!menuTrigger) return;
        const trigger = menuTrigger;
        menuTrigger = null;
        menu.hidden = true;
        menu.replaceChildren();
        trigger.setAttribute("aria-expanded", "false");
        if (focus) trigger.focus({ preventScroll: true });
        hideHint();
      }
      function addOption(label, name, fn, number = null, disabled = false) {
        const option = button(label, () => {
          closeMenu(true);
          fn();
        }, name);
        option.setAttribute("role", "menuitem");
        option.tabIndex = -1;
        option.disabled = disabled || number === 0;
        option.append(make("span", label));
        if (number !== null) {
          option.append(make("span", String(number), "message-total"));
          option.setAttribute("aria-label", label + " (" + number + ")");
        }
        menu.append(option);
      }
      function toggleMenu(trigger, last = false) {
        if (trigger === menuTrigger) return closeMenu(true);
        closeMenu();
        hideHint();
        const visible = filtered();
        menuTrigger = trigger;
        trigger.setAttribute("aria-expanded", "true");
        menu.dataset.align = trigger === options ? "left" : "right";
        const title = trigger === options ? "Select messages" : selected.size ? "Move to" : "Folders";
        menu.setAttribute("aria-label", title);
        if (trigger === options) {
          const unread = visible.filter(isUnread).length;
          addOption("Select all", "select", () => choose("all"), visible.length);
          addOption("Select unread", "unreadMail", () => choose("unread"), unread);
          addOption("Select read", "readMail", () => choose("read"), visible.length - unread);
          addOption("Clear selection", "close", () => choose("none"), null, !selecting);
        } else {
          menu.append(make("div", title, "message-menu-title"));
          if (selected.size) {
            const chosen = visible.filter((x) => selected.has(key(x)));
            for (const [destination, action] of destinations) {
              addOption(destination[0], destination[3], () => perform(action), null,
                chosen.every((x) => locationOf(x) === action));
            }
          } else {
            for (const f of folders) {
              addOption(f[0], f[3], () => changeFolder(f), null, f === folder);
            }
          }
        }
        menu.style.setProperty("--menu-space", Math.max(90, center.clientHeight - tools.parentElement.offsetHeight - 4) + "px");
        menu.hidden = false;
        const items = menu.querySelectorAll("button:enabled");
        items[last ? items.length - 1 : 0]?.focus();
      }
      menu.onkeydown = (event) => {
        const items = [...menu.querySelectorAll("button:enabled")];
        const index = items.indexOf(document.activeElement);
        const next = {
          ArrowDown: (index + 1) % items.length,
          ArrowUp: (index + items.length - 1) % items.length,
          Home: 0, End: items.length - 1,
        }[event.key];
        if (next != null) {
          event.preventDefault();
          items[next]?.focus();
        }
      };
      function outsideMenu(event) {
        if (event.type === "pointerdown") keyboardFocus = false;
        if (menuTrigger && !menu.contains(event.target) && !menuTrigger.contains(event.target)) closeMenu();
      }
      function trackTab(event) {
        if (event.key === "Tab") keyboardFocus = true;
      }
      document.addEventListener("pointerdown", outsideMenu, true);
      document.addEventListener("focusin", outsideMenu, true);
      document.addEventListener("keydown", trackTab, true);
      center.onkeydown = (e) => {
        if (e.key === "Escape") {
          hideHint();
          if (menuTrigger) closeMenu(true);
          else if (selecting) choose("none");
          else return;
          e.preventDefault();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a" &&
            e.target !== search && !mutating && filtered().length) {
          e.preventDefault();
          choose("all");
        }
      };
      function beginSelection(focus = false) {
        if (mutating || !filtered().length) return;
        selecting = true;
        renderTools();
        if (focus) all.focus({ preventScroll: true });
      }
      function choose(group, keepMode = false) {
        if (mutating) return;
        closeMenu();
        selected.clear();
        selectionAnchor = null;
        selecting = keepMode || group !== "none";
        if (group !== "none") {
          for (const x of filtered()) {
            if (group === "all" || isUnread(x) === (group === "unread")) selected.add(key(x));
          }
        }
        if (!feedback.querySelector("button")) dismissFeedback();
        renderTools();
        if (!selecting && document.activeElement === all) start.focus({ preventScroll: true });
      }
      function toggleRow(x, checked, range) {
        if (mutating) return;
        const visible = filtered();
        const index = visible.indexOf(x);
        if (index < 0) return;
        const anchor = range ? visible.findIndex((v) => key(v) === selectionAnchor) : -1;
        if (anchor === -1) selectionAnchor = key(x);
        const group = anchor < 0 ? [x] : visible.slice(Math.min(index, anchor), Math.max(index, anchor) + 1);
        for (const item of group) checked ? selected.add(key(item)) : selected.delete(key(item));
        selecting = true;
        if (!feedback.querySelector("button")) dismissFeedback();
        renderTools(visible);
      }
      function renderTools(visible = filtered()) {
        const blocked = mutating || syncing || loading;
        search.readOnly = mutating;
        clearSearch.disabled = mutating;
        const available = new Set(visible.map(key));
        for (const id of selected) if (!available.has(id)) selected.delete(id);
        if (!visible.length) selecting = false;
        const n = selected.size;
        if (selecting && refresh.dataset.state !== "cancel") setSync("cancel");
        if (!selecting && refresh.dataset.state === "cancel") setSync("idle");
        refresh.disabled = mutating || (!selecting && (loading || syncing));
        refresh.dataset.tip = selecting ? "" : refresh.offsetWidth < 70 ? "Resync" : "";
        center.toggleAttribute("data-selecting", selecting);
        actions.toggleAttribute("data-ready", !!n);
        start.hidden = selecting;
        master.hidden = !selecting;
        all.checked = n > 0 && n === visible.length;
        all.indeterminate = n > 0 && n < visible.length;
        count.textContent = n ? n + " selected" : "Select all";
        all.disabled = start.disabled = options.disabled = !visible.length || mutating || syncing;
        options.dataset.tip = "Selection options";
        for (const [action, control] of actionButtons) {
          const archived = ["ARCHIVED", "DELETED"].includes(folder[2]);
          control.hidden = (action === "DELETE" && folder[2] === "DELETED") ||
            (action === "ARCHIVE" && archived) || (action === "RESTORE" && !archived);
          control.disabled = blocked || !visible.length;
          control.dataset.tip = n ? actionNames[action][0] : "Select messages to " + actionNames[action][2];
        }
        move.disabled = mutating || syncing || (!!n && loading);
        move.dataset.tip = n ? "Move to" : "Folders";
        move.setAttribute("aria-label", move.dataset.tip);
        for (const item of list.querySelectorAll(".message-row")) {
          const check = item.querySelector("input");
          check.checked = selected.has(item.dataset.key);
          check.disabled = mutating || syncing;
        }
      }
      // Only the three provider-backed locations are writable. Sender and unread
      // folders are views, not writable eBay folders.
      const destinations = new Map([
        [folders[0], "RESTORE"], [folders[7], "ARCHIVE"], [folders[6], "DELETE"],
      ]);
      function locationOf(x) {
        const state = x.row.conversationStatus || folder[2];
        if (["ARCHIVE", "ARCHIVED"].includes(state)) return "ARCHIVE";
        if (["DELETE", "DELETED"].includes(state)) return "DELETE";
        return "RESTORE";
      }
      function perform(action) {
        if (mutating || loading || syncing || sending) return;
        if (!selected.size) {
          if (filtered().length) beginSelection();
          notify("Select messages to " + actionNames[action][2] + ".");
          return;
        }
        const marking = action === "READ" || action === "UNREAD";
        const changes = [];
        for (const x of filtered()) {
          if (!selected.has(key(x))) continue;
          if (reading.has(key(x))) {
            notify("Finishing a read update. Please try again.");
            return;
          }
          const before = marking ? (isUnread(x) ? "UNREAD" : "READ") : locationOf(x);
          if (before !== action) changes.push({ x, action, before, original: x.row });
        }
        if (!changes.length) {
          notify(marking ? "Already marked as " + action.toLowerCase() + "." : "Already in this folder.");
          return;
        }
        return commit(changes);
      }
      async function commit(changes, restore = null) {
        if (disposed || mutating || sending || loading || syncing) return;
        const undo = !!restore;
        const origin = restore || { view: folder, query: search.value, scroll: list.scrollTop };
        mutating = true;
        closeMenu();
        hideHint();
        dismissFeedback();
        renderTools();
        const done = [], failed = new Set();
        let cursor = 0;
        const progress = setTimeout(() => {
          notify(undo ? "Undoing changes…" : "Updating messages…", [], true);
        }, 250);
        async function worker() {
          while (!disposed && cursor < changes.length) {
            const change = changes[cursor++];
            const { x, action, before } = change;
            try {
              const result = await request("message_update", {
                id: x.row.conversationId, type: x.source, update: undo ? before : action,
              });
              if (!result?.updated) throw Error("Update not confirmed");
              done.push(change);
            } catch {
              failed.add(key(x));
            }
          }
        }
        await Promise.all(Array.from({ length: Math.min(changes.length, 3) }, worker));
        clearTimeout(progress);
        if (disposed) return;
        mutating = false;
        // View opens the real destination. An Undo there first restores via
        // eBay, then returns to the original filter without mixing two folders.
        if (undo && folder !== origin.view && done.length) {
          if (!(await changeFolder(origin.view, origin.query))) return;
        }
        const removed = new Set();
        for (const { x, action, original } of done) {
          const id = key(x);
          cache.delete(id);
          if (undo) {
            const existing = rows.find((item) => key(item) === id);
            if (!existing) rows.push({ ...x, row: original });
            else if (action === "READ" || action === "UNREAD") {
              existing.row = { ...existing.row, unreadCount: original.unreadCount ??
                (isUnread({ ...x, row: original }) ? 1 : 0) };
            }
          } else if (action === "READ" || action === "UNREAD") {
            x.row = { ...x.row, unreadCount: action === "READ" ? 0 : 1 };
          } else {
            removed.add(id);
          }
          if (folder[2] === "UNREAD" || !["READ", "UNREAD"].includes(action))
            invalidateCursor(x.source);
        }
        if (removed.size) rows = rows.filter((x) => !removed.has(key(x)));
        if (undo) rows.sort((a, b) => rowDate(b.row) - rowDate(a.row));
        selected.clear();
        if (!undo) for (const id of failed) selected.add(id);
        selecting = !!selected.size;
        selectionAnchor = null;
        if (undo && done.length) {
          search.value = origin.query;
          clearSearch.hidden = !origin.query;
        }
        if (active && removed.has(key(active))) closeThread();
        else renderList();
        if (undo && done.length) list.scrollTop = origin.scroll;
        const action = changes[0].action;
        const effect = {
          DELETE: "moved to Deleted", ARCHIVE: "archived", RESTORE: "restored to Inbox",
          READ: "marked as read", UNREAD: "marked as unread",
        }[action];
        const n = done.length;
        const result = n ? (undo ? "Changes undone." : n + (n === 1 ? " message " : " messages ") + effect + ".") : "";
        const error = failed.size ? failed.size + (failed.size === 1 ? " update failed." : " updates failed.") : "";
        const links = [];
        if (n && !undo) {
          const target = [...destinations].find(([, a]) => a === action)?.[0];
          const undoAction = ["Undo", () => commit(done, origin)];
          if (target && !failed.size) links.push(["View", async () => {
            if (await changeFolder(target)) notify(result, [undoAction]);
          }]);
          links.push(undoAction);
        }
        if (failed.size && undo) {
          links.push(["Retry", () => commit(changes.filter((c) => failed.has(key(c.x))), origin)]);
        }
        notify([result, error].filter(Boolean).join(" "), links);
        if (removed.size) requestAnimationFrame(fillList);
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
      function invalidateCursor(source) {
        // Moving rows shifts eBay's offset-based pages. Re-read the affected
        // boundary on the next append so the first unseen item is not skipped.
        const page = pages.find((p) => p.source === source);
        if (page?.data.next) page.shift = (page.shift || 0) + 1;
      }
      function filtered() {
        const q = search.value.trim().toLocaleLowerCase();
        const boundary = listBoundary();
        return rows
          .filter((x) => rowDate(x.row) >= boundary)
          .filter((x) => folder[2] !== "UNREAD" || isUnread(x))
          .filter((x) => {
            if (!q) return true;
            // Notification HTML can be large. Parse each message once per
            // snapshot, not for every keystroke and checkbox change.
            const { row, seller, source } = x;
            const latest = row.latestMessage;
            const previous = searchIndex.get(row);
            if (!previous || previous.latest !== latest || previous.context !== row.context) {
              const text = [party(row, seller, source), title(row), bodyText(latest?.messageBody || ""),
                ...(row.context?.orders || []).map((o) => o.id)].join(" ").toLocaleLowerCase();
              searchIndex.set(row, { latest, context: row.context, text });
            }
            return searchIndex.get(row).text.includes(q);
          });
      }
      function renderList() {
        if (disposed) return;
        const visible = filtered();
        const scroll = list.scrollTop;
        const listTop = list.getBoundingClientRect().top;
        const oldAnchor = scroll > 0
          ? [...list.children].find((el) => el.getBoundingClientRect().bottom > listTop)
          : null;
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
        for (const x of visible) {
          const { row, source, seller } = x,
            m = row.latestMessage || {},
            who = party(row, seller, source);
          // Preserve loaded images and focused controls. Do not copy message bodies
          // into DOM attributes, and always bind clicks to the latest provider row.
          const signature = JSON.stringify([
            who, title(row), row.context?.image, row.context?.buyerAvatar,
            source === "FROM_EBAY" ? null : m.messageBody, m.senderUsername, seller,
          ]);
          let item = existing.get(key(x));
          if (renderedRows.get(item)?.signature !== signature) {
            item = make("div", "", "message-row");
            item.dataset.key = key(x);
            const hit = make("label", "", "message-check"), check = make("input");
            check.type = "checkbox";
            check.setAttribute("aria-label", "Select " + title(row));
            check.onclick = (event) => toggleRow(renderedRows.get(item).x, check.checked, event.shiftKey);
            hit.append(check);
            const entry = button("", (event) => {
              if (mutating || syncing || sending) return;
              const current = renderedRows.get(item).x;
              if (selecting || event.shiftKey)
                toggleRow(current, !selected.has(key(current)), event.shiftKey);
              else open(current);
            });
            entry.className = "message-entry";
            entry.classList.toggle("message-notice", source === "FROM_EBAY");
            const visual = make("span", "", "message-visual");
            if (safeUrl(row.context?.image, true)) {
              visual.append(image(row.context.image, "", "message-product-image"));
              visual.classList.add("has-product");
            }
            visual.append(avatar(who, row.context?.buyerAvatar, source === "FROM_EBAY"));
            const copy = make("span", "", "message-entry-copy"),
              head = make("span", "", "message-entry-head");
            head.append(make("strong", who), make("span", "Unread", "message-unread-dot"), make("time"));
            copy.append(head, make("span", title(row), "message-subject"));
            if (m.messageBody && source !== "FROM_EBAY") {
              const preview = make("small", bodyText(m.messageBody));
              if (m.senderUsername === seller)
                preview.prepend(make("span", "You: ", "message-sent-prefix"));
              copy.append(preview);
            }
            entry.append(visual, copy);
            item.append(hit, entry);
          }
          renderedRows.set(item, { signature, x });
          const entry = item.querySelector(".message-entry");
          entry.classList.toggle("unread", isUnread(x));
          if (active && key(active) === key(x)) entry.setAttribute("aria-current", "true");
          else entry.removeAttribute("aria-current");
          item.querySelector("time").textContent = relative(m.createdDate || row.createdDate);
          children.push(item);
        }
        if (!visible.length) {
          const el = make("div", "", "message-list-empty");
          el.append(
            make(
              "h2",
              search.value.trim() ? (searching && pages.some((p) => p.data.next)
                ? "Searching messages…" : "No matching messages") :
                folder[2] === "UNREAD" && pages.some((p) => p.data.next)
                  ? "No unread messages on this page" : "No messages here",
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
          if (!visible.length && !search.value) thread.replaceChildren();
          else if (!thread.querySelector(".message-empty")) emptyThread();
        }
        const anchor = anchorKey && [...list.children].find(
          (el) => el.dataset.key === anchorKey,
        );
        list.scrollTop = anchor
          ? scroll + anchor.getBoundingClientRect().top - listTop - anchorOffset
          : scroll;
        renderTools(visible);
        pagination.replaceChildren();
        // A provider can return entire read pages to an UNREAD request. Do not
        // automatically crawl the store's history just to fill the viewport.
        if (folder[2] === "UNREAD" && pages.some((p) => p.data.next) && !search.value.trim())
          pagination.append(button("Check older messages", () => load({ append: true })));
      }
      const pageRequests = new Map();
      const readDuringLoad = new Map();
      function listPage(source, view, offset) {
        const fields = { type: source, status: view[2], offset, sent: view[0] === "Sent" };
        const id = JSON.stringify(fields);
        if (!pageRequests.has(id)) {
          const pending = request("message_list", fields)
            .finally(() => pageRequests.delete(id));
          pageRequests.set(id, pending);
        }
        return pageRequests.get(id);
      }
      function showPlaceholders() {
        const skeletons = make("div", "", "message-placeholders");
        skeletons.setAttribute("role", "progressbar");
        skeletons.setAttribute("aria-label", "Loading messages");
        for (let i = 0; i < 12; i++) {
          const row = make("div");
          row.append(make("i"), make("i"), make("i"));
          skeletons.append(row);
        }
        list.replaceChildren(skeletons);
      }
      // Keep one cursor per source. On manual resync replace the loaded window
      // instead of merging stale or externally moved conversations back in.
      async function load({ quiet = false, append = false } = {}) {
        if (disposed || mutating || (append && (loading || syncing))) return false;
        const version = ++generation, view = folder;
        const current = () => !disposed && version === generation;
        readDuringLoad.clear();
        loading = true;
        status.textContent = "";
        closeMenu();
        hideHint();
        if (!quiet && !append) {
          rows = [];
          pages = [];
          selected.clear();
          selecting = false;
          selectionAnchor = null;
          saveDraft();
          active = null;
          currentData = null;
          ++threadVersion;
          page.classList.remove("message-open");
          emptyThread();
          list.scrollTop = 0;
          showPlaceholders();
          pagination.replaceChildren();
        }
        list.setAttribute("aria-busy", "true");
        if (append) pagination.replaceChildren();
        center.removeAttribute("data-fetching");
        const indicator = setTimeout(() => {
          if (current() && loading) center.setAttribute("data-fetching", "");
        }, 160);
        renderTools();
        nav.querySelectorAll("button").forEach((b, i) =>
          b.setAttribute("aria-pressed", String(folders[i] === view)));
        let success = false;
        try {
          const types = view[1] ? [view[1]] : ["FROM_MEMBERS", "FROM_EBAY"];
          const boundary = listBoundary();
          const results = await Promise.all(types.map(async (source) => {
            const old = pages.find((p) => p.source === source);
            if (append && (!old?.data.next || (!view[1] && pageBoundary(old) !== boundary))) return null;
            const through = append ? old.data.offset + 25 : quiet ? old?.data.offset || 0 : 0;
            const overlap = append ? Math.ceil((old.shift || 0) / 25) * 25 : 0;
            let offset = append ? Math.max(0, through - overlap) : 0;
            const entries = [];
            let data, oldest = append ? old.boundary : Infinity;
            do {
              data = await listPage(source, view, offset);
              if (!current()) return null;
              if (!data || (data.conversations != null && !Array.isArray(data.conversations)))
                throw Error("Unable to load messages. Please try again.");
              for (const row of data.conversations || []) {
                if (!row.conversationId) continue;
                oldest = Math.min(oldest, rowDate(row));
                entries.push({ source, seller: data.seller, row: { ...row, messageSource: source } });
              }
              if (!data.next || offset >= through) break;
              offset += 25;
            } while (current());
            return {
              source, entries, storeLogo: data.storeLogo,
              page: { source, boundary: oldest, data: { offset, next: data.next } },
            };
          }));
          if (!current()) return false;
          const next = new Map(append ? rows.map((x) => [key(x), x]) : []);
          for (const result of results) {
            if (!result) continue;
            storeLogo = result.storeLogo || storeLogo;
            for (const x of result.entries) {
              const id = key(x);
              if (readDuringLoad.has(id) && readDuringLoad.get(id) === x.row.latestMessage?.messageId)
                x.row.unreadCount = 0;
              next.set(id, x);
            }
          }
          pages = results.map((result, index) => result?.page || pages[index]);
          rows = [...next.values()].sort((a, b) => rowDate(b.row) - rowDate(a.row));
          for (const item of rows) if (isUnread(item)) cache.delete(key(item));
          if (active && next.has(key(active))) active = next.get(key(active));
          loading = false;
          renderList();
          success = true;
          return true;
        } catch (error) {
          if (!current()) return false;
          if (append) {
            pagination.replaceChildren(button("Retry loading messages", () => load({ append: true }), "refresh"));
            notify("Could not load older messages. Try again.");
          } else if (!quiet || !pages.length) {
            showError(list, error, () => load());
          } else {
            notify("Could not sync. Showing the last loaded messages.", [["Retry", resync]]);
          }
          return false;
        } finally {
          clearTimeout(indicator);
          if (current()) {
            loading = false;
            center.removeAttribute("data-fetching");
            list.removeAttribute("aria-busy");
            renderTools();
            if (success && !searching && !syncing) requestAnimationFrame(fillList);
          }
        }
      }
      // Keep inbox selection independent of actions on the open conversation.
      const reader = window.SourcefyMessageReader({
        thread, client, storeId, make, button, link, image, avatar, bodyText, party,
        key, safeUrl, showImage, closeThread, rows: () => rows, open, locationOf, isUnread,
        async update(id, action) {
          if (disposed || !active || key(active) !== id) return;
          if (sending || syncing || mutating || loading || reading.has(id))
            return "Wait for the current update to finish.";
          if (selected.size) return "Clear your selection before using conversation actions.";
          const x = rows.find((entry) => key(entry) === id);
          if (!x) return "Refresh this folder before updating the conversation.";
          const marking = action === "READ" || action === "UNREAD";
          const before = marking ? (isUnread(x) ? "UNREAD" : "READ") : locationOf(x);
          if (action === before) return;
          await commit([{ x, action, before, original: x.row }]);
          if (disposed || active == null || key(active) !== id) return;
          if (selected.has(id)) return "Could not update this conversation.";
          if (marking) return action === "READ" ? "Marked as read" : "Marked as unread";
        },
      });
      function renderThread(x, data, keepScroll = false) {
        saveDraft();
        const oldInput = thread.querySelector(".message-composer textarea"),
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
        reader.start(x);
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
          input.readOnly = sending || uncertain.has(key(x));
          input.value = drafts.get(key(x)) || "";
          send.type = "submit";
          send.disabled =
            !input.value.trim() || sending || uncertain.has(key(x));
          feedback.setAttribute("role", "status");
          const locked = () => sending || uncertain.has(key(x));
          function imageHint() {
            if (locked()) return;
            const hint = "Add a message to send with your images.";
            if (!input.value.trim() && attachments.get(key(x))?.length) feedback.textContent = hint;
            else if (feedback.textContent === hint) feedback.textContent = "";
          }
          input.oninput = () => {
            imageHint();
            drafts.set(key(x), input.value);
            send.disabled = !input.value.trim() || locked();
            reader.sync(form);
          };
          input.onkeydown = (e) => {
            if (!e.isComposing && e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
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
                  attach.focus({ preventScroll: true });
                },
                "close",
              );
              remove.disabled = sending || uncertain.has(key(x));
              const enlarge = button("Preview " + attachment.file.name, () =>
                showImage(attachment.preview, attachment.file.name, enlarge));
              enlarge.className = "mr-preview-image";
              enlarge.replaceChildren(thumbnail);
              remove.setAttribute("data-remove-preview", "");
              tile.append(enlarge, remove);
              previews.append(tile);
            }
            previews.hidden = !previews.childElementCount;
            imageHint();
            reader.sync(form);
          }
          function addImages(chosen) {
            if (locked() || !chosen.length || !form.isConnected || disposed) return;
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
          }
          picker.onchange = () => {
            addImages([...picker.files]);
            picker.value = "";
          };
          input.addEventListener("paste", (e) => {
            const files = Array.from(e.clipboardData?.files || []).filter(f => f.type.startsWith("image/"));
            if (files.length) { e.preventDefault(); addImages(files); }
          });
          form.ondragover = (e) => {
            if (!Array.from(e.dataTransfer?.types || []).includes("Files")) return;
            e.preventDefault();
            if (!locked()) form.setAttribute("data-dropping", "");
          };
          form.ondragleave = (e) => {
            if (!form.contains(e.relatedTarget)) form.removeAttribute("data-dropping");
          };
          form.ondrop = (e) => {
            form.removeAttribute("data-dropping");
            if (!e.dataTransfer?.files.length) return;
            e.preventDefault();
            addImages([...e.dataTransfer.files]);
          };
          reader.composer({form, reply: input, send, attach, picker, previews, feedback, locked});
          renderPreviews();
          const pending = uncertain.get(key(x));
          if (pending) {
            feedback.textContent =
              "Delivery is unconfirmed. Check the conversation before sending this message again.";
            feedback.append(
              button("Check conversation", () => open(x, true)),
              button("Allow another attempt", () => {
                uncertain.delete(key(x));
                feedback.replaceChildren();
                input.readOnly = sending;
                attach.disabled = sending;
                send.disabled = !input.value.trim() || sending;
                reader.sync(form);
              }),
            );
          }
          if (restoreFocus) {
            input.focus({ preventScroll: true });
            input.setSelectionRange(caret || 0, caret || 0);
          }
          form.onsubmit = async (e) => {
            e.preventDefault();
            if (disposed || !form.isConnected || !active || key(active) !== key(x) ||
                locked() || mutating || !input.value.trim() || input.value.length > 2000) return;
            reader.endSearch();
            const text = input.value.trim(),
              version = threadVersion,
              started = Date.now();
            sending = true;
            send.disabled = true;
            input.readOnly = true;
            form.setAttribute("aria-busy", "true");
            attach.disabled = true;
            reader.sync(form);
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
              if (!disposed && version + 1 === threadVersion && active && key(active) === key(x))
                reader.inform("Message sent");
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
              if (followImages && timeline.isConnected && !reader.searching())
                timeline.scrollTop = timeline.scrollHeight;
            },
            { once: true },
          ),
        );
        if (keepScroll && !nearBottom) timeline.scrollTop = oldScroll;
        else timeline.scrollTop = timeline.scrollHeight;
        reader.finish(timeline);
      }
      async function markOpened(x) {
        const id = key(x);
        if (!isUnread(x) || reading.has(id)) return;
        const latest = x.row.latestMessage?.messageId;
        reading.add(id);
        try {
          const result = await request("message_update", {
            id: x.row.conversationId, type: x.source, update: "READ",
          });
          if (!result?.updated) throw Error("Update not confirmed");
          if (disposed) return;
          if (loading) readDuringLoad.set(id, latest);
          const current = rows.find((item) => key(item) === id);
          if (current && current.row.latestMessage?.messageId === latest) {
            current.row.unreadCount = 0;
            if (folder[2] === "UNREAD") invalidateCursor(current.source);
            renderList();
          }
        } catch {
          if (!disposed && active && key(active) === id)
            status.textContent = "Message opened. Read status could not sync yet.";
        } finally {
          reading.delete(id);
        }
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
            await markOpened(x);
            return;
          } else {
            renderedKey = null;
            reader.start(x, true);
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
            const input = thread.querySelector(".message-composer textarea");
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
          } else if (quiet) reader.refreshOrders();
          // Refreshing the list or an already displayed thread must never mark
          // an incoming message read. Only an explicit open may do that.
          if (!quiet) await markOpened(x);
          return true;
        } catch (error) {
          if (disposed || version !== threadVersion) return;
          if (!quiet && !currentData) showError(thread, error, () => open(x));
          else
            status.textContent =
              "Conversation could not refresh. " + error.message;
          return false;
        }
      }
      function changeFolder(next, query = "") {
        if (sending || mutating || disposed) return;
        if (folder === next && loading) return;
        folder = next;
        resetSearch();
        search.value = query;
        clearSearch.hidden = !query;
        dismissFeedback();
        syncing = false;
        setSync("idle");
        return load();
      }
      for (const f of folders) {
        const item = button(f[0], () => changeFolder(f));
        item.prepend(icon(f[3]));
        nav.append(item);
      }
      function fillList() {
        if (!disposed && !loading && !mutating && !syncing && !searching &&
            list.clientHeight > 0 && pages.some((p) => p.data.next) &&
            !pagination.querySelector("button") &&
            list.scrollHeight - list.scrollTop - list.clientHeight < 240)
          load({ append: true });
      }
      list.onscroll = fillList;
      function resetSearch() {
        ++searchVersion;
        clearTimeout(searchTimer);
        searching = false;
        searchBox.removeAttribute("aria-busy");
      }
      async function searchOlder(version) {
        if (disposed || searchVersion !== version || !search.value.trim()) return;
        if (loading || syncing || mutating) {
          searchTimer = setTimeout(() => searchOlder(version), 200);
          return;
        }
        if (!pages.some((p) => p.data.next) || filtered().length >= 20) return;
        searching = true;
        searchBox.setAttribute("aria-busy", "true");
        const empty = list.querySelector(".message-list-empty h2");
        if (empty) empty.textContent = "Searching messages…";
        try {
          while (!disposed && version === searchVersion && filtered().length < 20 &&
              pages.some((p) => p.data.next)) {
            if (!(await load({ append: true }))) {
              const notice = list.querySelector(".message-list-empty h2");
              if (notice && version === searchVersion) notice.textContent = "Search incomplete";
              break;
            }
          }
        } finally {
          if (version === searchVersion) {
            searching = false;
            searchBox.removeAttribute("aria-busy");
          }
        }
      }
      search.oninput = () => {
        resetSearch();
        closeMenu();
        selected.clear();
        selecting = false;
        selectionAnchor = null;
        clearSearch.hidden = !search.value;
        list.scrollTop = 0;
        if (pages.length) renderList();
        if (!search.value.trim()) {
          requestAnimationFrame(fillList);
          return;
        }
        const version = searchVersion;
        searchTimer = setTimeout(() => searchOlder(version), 350);
      };
      async function resync() {
        if (sending || syncing || mutating || disposed) return;
        if (selecting) {
          choose("none");
          return;
        }
        if (loading) return;
        hideHint();
        dismissFeedback();
        resetSearch();
        syncing = true;
        setSync("syncing");
        const pending = load({ quiet: true });
        const version = generation;
        let ok = await pending;
        if (disposed || version !== generation) return;
        if (ok) {
          cache.clear();
          if (active && !sending) ok = await open(active, true);
        }
        if (disposed || version !== generation) return;
        syncing = false;
        setSync(ok ? "synced" : "idle");
        renderTools();
        if (ok) requestAnimationFrame(fillList);
      }
      refresh.onclick = resync;
      emptyThread();
      load();
      return () => {
        disposed = true;
        ++generation;
        ++threadVersion;
        resetSearch();
        clearTimeout(syncTimer);
        clearTimeout(feedbackTimer);
        document.removeEventListener("pointerdown", outsideMenu, true);
        document.removeEventListener("focusin", outsideMenu, true);
        document.removeEventListener("keydown", trackTab, true);
        lightbox?.close();
        reader.destroy();
        for (const id of attachments.keys()) clearAttachments(id);
        cache.clear();
        drafts.clear();
      };
    },
    bodyText,
    emailDocument,
  };
})();
