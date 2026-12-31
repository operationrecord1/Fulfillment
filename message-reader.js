"use strict";
// Right pane of the Messages workspace. The mailbox owns navigation, provider
// requests and all writes. This view owns only its controls and local preferences.
window.SourcefyMessageReader = function createMessageReader({
  thread,
  client,
  storeId,
  make,
  button,
  link,
  image,
  avatar,
  bodyText,
  party,
  key,
  safeUrl,
  showImage,
  closeThread,
  rows,
  open,
  locationOf,
  isUnread,
  update,
}) {
  // Lucide, ISC. See fonts/message-folders-NOTICES.txt.
  const paths = {
    ChevronLeft: '<path d="m15 18-6-6 6-6"/>',
    ChevronRight: '<path d="m9 18 6-6-6-6"/>',
    ChevronDown: '<path d="m6 9 6 6 6-6"/>',
    ChevronUp: '<path d="m18 15-6-6-6 6"/>',
    ExternalLink:
      '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    Package:
      '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><polyline points="3.29 7 12 12 20.71 7"/><path d="m7.5 4.27 9 5.15"/>',
    Truck:
      '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    CircleCheck: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    RotateCcw:
      '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    X: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    Flag: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
    FlagOff:
      '<path d="M16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/><path d="m2 2 20 20"/><path d="M4 22V4"/><path d="M7.656 2H8c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10.347"/>',
    Search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    Ellipsis:
      '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    SendHorizontal:
      '<path d="M3.714 3.048a.498.498 0 0 0-.683.627l2.843 7.627a2 2 0 0 1 0 1.396l-2.842 7.627a.498.498 0 0 0 .682.627l18-8.5a.5.5 0 0 0 0-.904z"/><path d="M6 12h16"/>',
    ImagePlus:
      '<path d="M16 5h6"/><path d="M19 2v6"/><path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/><circle cx="9" cy="9" r="2"/>',
    BookmarkPlus:
      '<path d="M12 7v6"/><path d="M15 10H9"/><path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/>',
    Bookmark:
      '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/>',
    ReceiptText:
      '<path d="M13 16H8"/><path d="M14 8H8"/><path d="M16 12H8"/><path d="M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z"/>',
    MoreHorizontal:
      '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    Info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    UserRound:
      '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    ShoppingBag:
      '<path d="M16 10a4 4 0 0 1-8 0"/><path d="M3.103 6.034h17.794"/><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"/>',
    Mail: '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',
    MailOpen:
      '<path d="M21.2 8.4c.5.38.8.97.8 1.6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 .8-1.6l8-6a2 2 0 0 1 2.4 0l8 6Z"/><path d="m22 10-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 10"/>',
    ArchiveRestore:
      '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h2"/><path d="M20 8v11a2 2 0 0 1-2 2h-2"/><path d="m9 15 3-3 3 3"/><path d="M12 12v9"/>',
    Archive:
      '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    Trash2:
      '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    MessageSquareText:
      '<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M7 11h10"/><path d="M7 15h6"/><path d="M7 7h8"/>',
    Plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    Upload:
      '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
    Download:
      '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
    PencilLine:
      '<path d="M13 21h8"/><path d="m15 5 4 4"/><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
    Share2:
      '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
    Copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    Save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
    Check: '<path d="M20 6 9 17l-5-5"/>',
  };
  const icon = (name) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    paths[name] +
    "</svg>";
  const glyph = (name) => {
    const span = make("span", "", "mr-glyph");
    span.innerHTML = icon(name);
    return span;
  };
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const normalize = (value) =>
    String(value || "")
      .trim()
      .toLowerCase();
  const small = window.matchMedia?.("(max-width: 760px)") || { matches: false };
  const life = new AbortController();
  const dateFormat = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const formatDay = (date) =>
    date && Number.isFinite(Date.parse(date))
      ? dateFormat.format(new Date(date))
      : "";
  function action(label, fn, name, show = false, cls = "mr-icon") {
    const btn = button(label, fn);
    btn.className = cls;
    btn.setAttribute("aria-label", label);
    if (!show) btn.replaceChildren();
    if (name) btn.prepend(glyph(name));
    return btn;
  }
  let active = null,
    readerAbort,
    surface,
    messageTimer,
    observer,
    storageBase = "";
  const flags = new Set();
  const orderRequests = new Map();
  let ownTemplates = [],
    storageError = true;
  const storageKey = (kind) => storageBase + ":" + kind;
  function readSaved() {
    if (!storageBase) return;
    try {
      const saved = JSON.parse(
        localStorage.getItem(storageKey("templates")) || "[]",
      );
      if (Array.isArray(saved))
        ownTemplates = saved
          .filter(
            (t) =>
              validTemplate(t) &&
              typeof t.id === "string" &&
              /^mine-[0-9a-z-]+$/.test(t.id),
          )
          .map(({ id, title, text }) => ({ id, title, text }));
      const savedFlags = JSON.parse(
        localStorage.getItem(storageKey("flags")) || "[]",
      );
      if (Array.isArray(savedFlags)) {
        flags.clear();
        savedFlags
          .filter((f) => typeof f === "string")
          .forEach((f) => flags.add(f));
      }
      storageError = false;
    } catch {
      storageError = true;
    }
    if (active) refreshFlag();
  }
  function persist(kind, value) {
    if (!storageBase) return false;
    try {
      localStorage.setItem(storageKey(kind), JSON.stringify(value));
      storageError = false;
      return true;
    } catch {
      storageError = true;
      return false;
    }
  }
  // Only IDs of flagged conversations and intentionally saved text persist.
  // Never put a draft, buyer profile or order response into local storage.
  async function loadSettings() {
    try {
      const user = (await client.auth?.getSession?.())?.data?.session?.user?.id;
      if (!user || !storeId || life.signal.aborted) return;
      storageBase = "sourcefy:messages:" + storeId + ":" + user;
      const inProgress = [...flags],
        typed = ownTemplates;
      readSaved();
      if (inProgress.length) {
        inProgress.forEach((id) => flags.add(id));
        persist("flags", [...flags]);
        if (active) refreshFlag();
      }
      if (typed.length) {
        ownTemplates = [
          ...typed,
          ...ownTemplates.filter(
            (t) => !typed.some((prev) => prev.id === t.id),
          ),
        ];
        persist("templates", ownTemplates);
      }
    } catch {
      storageError = true;
    }
  }
  window.addEventListener(
    "storage",
    (e) => {
      if (
        storageBase &&
        [storageKey("templates"), storageKey("flags")].includes(e.key)
      ) {
        readSaved();
        if (active?.refreshList) active.refreshList();
      }
    },
    { signal: life.signal },
  );
  function inform(text) {
    if (!active) return;
    const el = active.status;
    el.textContent = text;
    el.hidden = false;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => {
      el.hidden = true;
    }, 2300);
  }
  function closePopups(restore = false) {
    if (!active) return;
    active.menu.hidden = true;
    active.more.setAttribute("aria-expanded", "false");
    if (restore) active.more.focus({ preventScroll: true });
  }
  function positionSurface(el) {
    const bounds = thread.getBoundingClientRect();
    el.style.setProperty(
      "--pane-mid",
      Math.round(bounds.left + bounds.width / 2) + "px",
    );
    el.style.setProperty(
      "--pane-height",
      Math.round(window.visualViewport?.height || window.innerHeight) + "px",
    );
  }
  function place() {
    if (!active) return;
    const viewport = window.visualViewport;
    if (small.matches && viewport && viewport.scale === 1) {
      const room = Math.floor(
        viewport.height +
          viewport.offsetTop -
          thread.getBoundingClientRect().top -
          6,
      );
      thread.style.setProperty("--mr-room", Math.max(90, room) + "px");
    } else thread.style.removeProperty("--mr-room");
    thread.classList.toggle("mr-compact", thread.clientHeight < 390);
    thread.classList.toggle("mr-tight", thread.clientHeight < 490);
    thread.classList.toggle("mr-small-space", thread.clientHeight < 250);

    if (surface?.open) positionSurface(surface);
    if (active?.lib?.open) positionSurface(active.lib);
  }
  window.addEventListener("resize", place, { signal: life.signal });
  window.visualViewport?.addEventListener("resize", place, {
    signal: life.signal,
  });
  function details(title, back) {
    closePopups();
    const changed = !!surface?.open;
    if (!changed) {
      surface = make("dialog", "", "mr-dialog");
      const dialog = surface;
      thread.append(dialog);
      dialog.onclose = () => {
        if (dialog === surface) surface = null;
        dialog.remove();
      };
      dialog.onclick = (e) => {
        if (e.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (
          e.clientX < box.left ||
          e.clientX > box.right ||
          e.clientY < box.top ||
          e.clientY > box.bottom
        )
          dialog.close();
      };
    }
    surface.setAttribute("aria-label", title);
    const head = make("div", "", "mr-dialog-heading");
    if (back) head.append(action("Back", back, "ChevronLeft"));
    const close = action("Close details", () => surface.close(), "X");
    head.append(make("h2", title), close);
    const panel = make("div", "", "mr-details");
    surface.replaceChildren(head, panel);
    positionSurface(surface);
    if (!changed) surface.showModal();
    close.focus({ preventScroll: true });
    return panel;
  }
  function field(panel, label, value) {
    if (value == null || value === "") return;
    const line = make("div", "", "mr-field");
    line.append(
      make("span", label),
      value instanceof Node ? value : make("strong", String(value)),
    );
    panel.append(line);
  }
  function productLink(r) {
    if (!r.item) return make("span", r.name);
    const a = link(
      r.name || "Item " + r.item,
      "https://www.ebay.com/itm/" + encodeURIComponent(r.item),
    );
    const value = a.textContent.trim(),
      last = value.match(/\S+$/)?.[0] || "";
    if (last && last.length < 22) {
      const tail = make("span", last, "mr-title-end");
      tail.append(glyph("ExternalLink"));
      a.replaceChildren(value.slice(0, -last.length), tail);
    } else a.append(glyph("ExternalLink"));
    return a;
  }
  function orderLink(o) {
    return link(
      o.number,
      "https://www.ebay.com/ord/show?orderid=" + encodeURIComponent(o.number),
    );
  }
  function productImage(r) {
    const btn = action(
      "Enlarge product image",
      () => showImage(r.image, r.name || "Product", btn),
      null,
      false,
      "mr-product",
    );
    const picture = image(r.image, "", "message-context-image");
    picture.addEventListener("error", () => {
      btn.closest(".message-context")?.classList.add("mr-no-photo");
      btn.remove();
    });
    btn.append(picture);
    return btn;
  }
  function contextSummary(panel, r) {
    if (!r.name && !r.image && !r.item) return;
    const product = make("div", "", "mr-summary");
    if (r.image) product.append(productImage(r));
    product.append(productLink(r));
    panel.append(product);
  }
  function recipient(r) {
    const panel = details(
      r.platform ? "Notification details" : "Member details",
    );
    if (r.platform) field(panel, "From", "eBay");
    else
      field(
        panel,
        "Member",
        r.hasUser
          ? link(r.who, "https://www.ebay.com/usr/" + encodeURIComponent(r.who))
          : r.who,
      );
    field(
      panel,
      "Subject",
      r.x.row.latestMessage?.subject || r.x.row.conversationTitle,
    );
    field(panel, "Last message", formatDay(r.x.row.latestMessage?.createdDate));
    contextSummary(panel, r);
    if (r.orders.length)
      panel.append(
        action(
          "Order details",
          () => orderList(r),
          "ReceiptText",
          true,
          "mr-secondary",
        ),
      );
  }
  function productDetails(r) {
    const panel = details("Item details");
    contextSummary(panel, r);
    field(panel, "Item number", r.item);
    if (r.orders.length)
      panel.append(
        action(
          "Order details",
          () => orderList(r),
          "ReceiptText",
          true,
          "mr-secondary",
        ),
      );
  }
  function formatAmount(total) {
    if (
      !total?.currency ||
      total.value == null ||
      !Number.isFinite(Number(total.value))
    )
      return "";
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: total.currency,
      }).format(Number(total.value));
    } catch {
      return "";
    }
  }
  // Keep the existing order links. Enrich them from the authenticated Orders
  // view only for the store, listing and member already linked by Messages.
  function summarizeOrder(r, o, row) {
    const d = row?.data;
    if (
      !d ||
      String(row.id) !== o.number ||
      (d.orderId && d.orderId !== o.number)
    )
      return null;
    if (
      d.buyer?.username &&
      r.hasUser &&
      normalize(d.buyer.username) !== normalize(r.who)
    )
      return null;
    const items = Array.isArray(d.lineItems) ? d.lineItems : [];
    const hasIds = items.some((i) => i.legacyItemId);
    if (
      r.item &&
      hasIds &&
      !items.some((i) => String(i.legacyItemId) === r.item)
    )
      return null;
    let status = window.EbayPresentation?.orderStatus?.(row);
    if (d.cancelStatus?.cancelState === "CANCELED") status = "Cancelled";
    else if (d.orderPaymentStatus === "FULLY_REFUNDED") status = "Refunded";
    else if (d.orderPaymentStatus === "PARTIALLY_REFUNDED")
      status = "Partially refunded";
    else if (!status || status === "Pending" || status === "Ordered") {
      if (d.orderFulfillmentStatus === "FULFILLED") status = "Shipped";
      else if (
        d.orderPaymentStatus === "PAID" &&
        ["NOT_STARTED", "IN_PROGRESS"].includes(d.orderFulfillmentStatus)
      )
        status = "Awaiting shipment";
      else if (d.orderPaymentStatus === "PENDING") status = "Payment pending";
      else if (status === "Pending") status = "";
    }
    return {
      status,
      placed: d.creationDate || o.placed,
      amount: formatAmount(d.pricingSummary?.total),
      items: items.map((i) => ({ title: i.title, qty: i.quantity })),
      payment: String(d.orderPaymentStatus || "")
        .toLowerCase()
        .replaceAll("_", " "),
      shipBy: items.find((i) => i.lineItemFulfillmentInstructions?.shipByDate)
        ?.lineItemFulfillmentInstructions?.shipByDate,
      delivery: row.delivery?.deliveredAt,
    };
  }
  async function orderLookup(o) {
    if (!client.rpc || !storeId || !/^[a-z0-9-]{5,65}$/i.test(o.number))
      return null;
    const date = formatDay(o.placed);
    const params = {
      target: storeId,
      kind: "orders",
      query_text: o.number,
      page_size: 10,
      page_number: 1,
      status_filter: "",
    };
    const period = date
      ? new Intl.DateTimeFormat("en-US", {
          timeZone: "America/Los_Angeles",
          month: "numeric",
          year: "numeric",
        })
          .format(new Date(o.placed))
          .split("/")
          .map(Number)
      : null;
    const result = period
      ? await client.rpc("ebay_orders_period_page", {
          ...params,
          period_month: period[0],
          period_year: period[1],
        })
      : await client.rpc("ebay_workspace_page", params);
    if (result.error) return null;
    return result.data?.rows?.find((row) => String(row.id) === o.number);
  }
  function addStatus(node, o) {
    node.replaceChildren();
    node.hidden = !o.status;
    if (!o.status) return;
    const name =
      {
        Refunded: "RotateCcw",
        Cancelled: "X",
        Delivered: "CircleCheck",
        Shipped: "Truck",
        "Partially refunded": "RotateCcw",
      }[o.status] || "Package";
    node.append(glyph(name), document.createTextNode(o.status));
  }
  function fetchOrder(r, o) {
    if (o.loaded) return Promise.resolve();
    const id = r.id + ":" + o.number;
    let pending = orderRequests.get(id);
    if (!pending) {
      pending = orderLookup(o)
        .catch(() => null)
        .finally(() => orderRequests.delete(id));
      orderRequests.set(id, pending);
    }
    return pending.then((row) => {
      if (active !== r) return;
      if (row) {
        try {
          Object.assign(o, summarizeOrder(r, o, row));
        } catch {
          /* Leave original order information available. */
        }
      }
      o.loaded = true;
      if (o.badge) addStatus(o.badge, o);
      if (o.update) o.update();
      r.suggest?.();
    });
  }
  function orderDetail(r, o, back) {
    const panel = details("Order details", back);
    contextSummary(panel, r);
    field(panel, "Order number", orderLink(o));
    if (!r.platform) field(panel, "Buyer", r.who);
    const body = make("div", "", "mr-order-body");
    panel.append(body);
    const refresh = () => {
      if (!body.isConnected) return;
      body.replaceChildren();
      if (o.status) field(body, "Status", o.status);
      field(body, "Order date", formatDay(o.placed));
      field(
        body,
        "Payment",
        o.payment ? o.payment[0].toUpperCase() + o.payment.slice(1) : "",
      );
      field(body, "Ship by", formatDay(o.shipBy));
      field(body, "Delivered", formatDay(o.delivery));
      field(body, "Order total", o.amount);
      if (o.items?.length === 1) field(body, "Quantity", o.items[0].qty);
      else
        for (const item of o.items || [])
          field(
            body,
            item.title || "Item",
            item.qty == null ? "" : "Qty " + item.qty,
          );
      if (!o.status)
        body.append(
          make(
            "p",
            o.loaded
              ? "Status unavailable. Check the order on eBay."
              : "Loading order details…",
            "mr-note",
          ),
        );
    };
    o.update = refresh;
    refresh();
    const go = orderLink(o);
    go.className = "mr-external";
    go.replaceChildren("View order on eBay", glyph("ExternalLink"));
    panel.append(go);
    if (!o.loaded) fetchOrder(r, o);
  }
  function orderList(r) {
    if (r.orders.length === 1) return orderDetail(r, r.orders[0]);
    const panel = details("Linked orders");
    contextSummary(panel, r);
    r.orders.forEach((o) => {
      const btn = action(
        "Order " + o.number,
        () => orderDetail(r, o, () => orderList(r)),
        null,
        false,
        "mr-choice",
      );
      const text = make("span");
      text.append(
        make("b", o.number),
        make(
          "small",
          [formatDay(o.placed), o.status].filter(Boolean).join(" · "),
        ),
      );
      btn.append(text, glyph("ChevronRight"));
      panel.append(btn);
    });
  }
  function contextCard(r) {
    if (r.platform || !(r.item || r.orders.length || r.name)) return;
    const card = make("div", "", "message-context");
    if (r.image) card.append(productImage(r));
    else card.classList.add("mr-no-photo");
    const item = productLink(r);
    item.className = "mr-title";
    if (!item.textContent)
      item.textContent =
        r.orders.length > 1 ? "Linked orders" : "Order information";
    card.append(item);
    const refs = make("div", "", "mr-order-list");
    for (const o of r.orders.slice(0, 2)) {
      const line = make("div", "", "message-order-link");
      const label = make("span", "Order ", "mr-order-number");
      label.append(make("span", "number ", "mr-number-word"), orderLink(o));
      o.badge = make("span", "", "mr-order-status");
      addStatus(o.badge, o);
      line.append(label, o.badge);
      refs.append(line);
    }
    if (r.orders.length) card.append(refs);
    else card.classList.add("mr-without-order");
    const label =
      r.orders.length === 1
        ? "Order details"
        : r.orders.length
          ? "View orders (" + r.orders.length + ")"
          : "Item details";
    const btn = action(
      label,
      () => (r.orders.length ? orderList(r) : productDetails(r)),
      null,
      false,
      "mr-context-action",
    );
    btn.append(
      make("span", label),
      make("span", "Details", "mr-short-label"),
      glyph("ChevronDown"),
    );
    btn.setAttribute("aria-haspopup", "dialog");
    card.append(btn);
    thread.append(card);
  }

  function refreshFlag() {
    const yes = flags.has(active.id);
    active.flag.setAttribute("aria-pressed", String(yes));
    active.flag.setAttribute(
      "aria-label",
      yes ? "Remove from follow-up" : "Flag for follow-up",
    );
  }
  function toggleFlag(id) {
    const yes = !flags.has(id);
    if (yes) flags.add(id);
    else flags.delete(id);
    const saved = persist("flags", [...flags]);
    refreshFlag();
    inform(
      (yes ? "Added to follow-up list" : "Removed from follow-up list") +
        (saved ? "" : " in this tab"),
    );
  }
  function followList() {
    const panel = details("Follow-up list");
    const visible = rows().filter((x) => flags.has(key(x)));
    if (!flags.size) {
      panel.append(
        make("p", "No flagged conversations.", "mr-note"),
        action(
          "Flag this conversation",
          () => {
            surface.close();
            toggleFlag(active.id);
          },
          "Flag",
          true,
          "mr-secondary",
        ),
      );
    } else {
      if (flags.size > visible.length)
        panel.append(
          make(
            "p",
            "Showing flagged conversations loaded in this folder. Open another folder or load earlier messages to see more.",
            "mr-note",
          ),
        );
      for (const x of visible) {
        const who = party(x.row, x.seller, x.source);
        const line = make("div", "", "mr-follow-row");
        const item = action(
          "Open " + who,
          () => {
            surface.close();
            if (key(x) !== active.id) open(x);
          },
          null,
          false,
          "mr-choice",
        );
        const text = make("span");
        text.append(
          make("b", who),
          make(
            "small",
            x.row.context?.title ||
              x.row.latestMessage?.subject ||
              x.row.conversationTitle ||
              "Conversation",
          ),
        );
        item.append(
          avatar(who, x.row.context?.buyerAvatar, x.source === "FROM_EBAY"),
          text,
        );
        line.append(
          item,
          action(
            "Remove " + who + " from list",
            () => {
              toggleFlag(key(x));
              followList();
            },
            "FlagOff",
          ),
        );
        panel.append(line);
      }
    }
  }
  function moreMenu(r) {
    if (!r.menu.hidden) {
      closePopups(true);
      return;
    }
    r.status.hidden = true;
    const x = rows().find((item) => key(item) === r.id) || r.x;
    const location = locationOf(x);
    const add = (label, name, fn, danger = false) => {
      const opt = action(
        label,
        () => {
          closePopups(true);
          fn();
        },
        name,
        true,
        "mr-menu-action" + (danger ? " mr-danger" : ""),
      );
      opt.setAttribute("role", "menuitem");
      r.menu.append(opt);
    };
    r.menu.replaceChildren();
    add(
      r.platform ? "Notification details" : "Member details",
      r.platform ? "Info" : "UserRound",
      () => recipient(r),
    );
    if (!r.platform && (r.item || r.name))
      add("Item details", "ShoppingBag", () => productDetails(r));
    if (r.orders.length)
      add(
        r.orders.length === 1 ? "Order details" : "Linked orders",
        "ReceiptText",
        () => orderList(r),
      );
    add(
      "Follow-up list" + (flags.size ? " (" + flags.size + ")" : ""),
      "Flag",
      followList,
    );
    const change = async (action) => {
      const result = await update(r.id, action);
      if (active === r && result) inform(result);
    };
    if (isUnread(x)) add("Mark as read", "MailOpen", () => change("READ"));
    else add("Mark as unread", "Mail", () => change("UNREAD"));
    if (location !== "RESTORE")
      add(
        location === "DELETE" ? "Restore" : "Move to Inbox",
        "ArchiveRestore",
        () => change("RESTORE"),
      );
    if (location !== "ARCHIVE" && location !== "DELETE")
      add("Archive", "Archive", () => change("ARCHIVE"));
    if (location !== "DELETE")
      add("Delete", "Trash2", () => change("DELETE"), true);
    add("Close conversation", "X", closeThread);
    r.more.setAttribute("aria-expanded", "true");
    r.menu.hidden = false;
    r.menu.firstElementChild.focus({ preventScroll: true });
  }
  function bindMenu(r) {
    r.menu.onkeydown = (e) => {
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      const options = [...r.menu.children],
        i = options.indexOf(e.target);
      const index =
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? options.length - 1
            : (i + (e.key === "ArrowUp" ? -1 : 1) + options.length) %
              options.length;
      options[index].focus();
    };
    const outside = (e) => {
      if (
        active === r &&
        !r.menu.hidden &&
        !r.menu.contains(e.target) &&
        !r.more.contains(e.target)
      )
        closePopups();
    };
    document.addEventListener("pointerdown", outside, {
      capture: true,
      signal: readerAbort.signal,
    });
    document.addEventListener("focusin", outside, {
      capture: true,
      signal: readerAbort.signal,
    });
  }
  function searchControls(r) {
    const bar = make("div", "", "mr-find"),
      fieldBox = make("label", "", "mr-find-field");
    const query = make("input"),
      count = make("span", "", "mr-counter");
    const notice = make("div", "", "mr-snippet");
    notice.hidden = true;
    query.type = "text";
    query.autocomplete = "off";
    query.placeholder = "Find in conversation";
    query.setAttribute("aria-label", query.placeholder);
    query.setAttribute("enterkeyhint", "search");
    count.setAttribute("aria-live", "polite");
    fieldBox.append(glyph("Search"), query, count);
    const prev = action("Previous match", () => go(current - 1), "ChevronUp");
    const next = action("Next match", () => go(current + 1), "ChevronDown");
    const close = action("Close search", () => hide(), "X");
    bar.append(fieldBox, prev, next, close);
    bar.hidden = true;
    thread.append(bar, notice);
    let matches = [],
      current = 0,
      saved = 0,
      wasBottom = false;
    const timeline = () => thread.querySelector(".message-timeline");
    function clear() {
      for (const mark of timeline()?.querySelectorAll("mark.mr-match") || []) {
        const parent = mark.parentNode;
        mark.replaceWith(document.createTextNode(mark.textContent));
        parent.normalize();
      }
      matches = [];
      current = 0;
      notice.hidden = true;
      notice.replaceChildren();
    }
    function center() {
      const mark = matches[current]?.mark;
      if (!mark || !mark.isConnected || bar.hidden) return;
      const log = timeline(),
        frame = log.getBoundingClientRect(),
        at = mark.getBoundingClientRect();
      if (at.top < frame.top + 8 || at.bottom > frame.bottom - 8)
        log.scrollTop += at.top - frame.top - (frame.height - at.height) / 2;
    }
    function go(i) {
      matches[current]?.mark?.classList.remove("mr-current");
      current = matches.length ? (i + matches.length) % matches.length : 0;
      count.textContent = !query.value.trim()
        ? ""
        : matches.length
          ? current + 1 + " / " + matches.length
          : "No matches";
      prev.disabled = next.disabled = matches.length < 2;
      const hit = matches[current];
      notice.hidden = true;
      if (hit?.mark) {
        hit.mark.classList.add("mr-current");
        center();
      } else if (hit) {
        // eBay notifications stay sandboxed. Show a separate text excerpt and
        // leave the original HTML, its links and the sandbox policy untouched.
        const { start, end, text } = hit;
        notice.replaceChildren(
          (start > 55 ? "…" : "") + text.slice(Math.max(0, start - 55), start),
          make("mark", text.slice(start, end), "mr-match mr-current"),
          text.slice(end, end + 60) + (text.length > end + 60 ? "…" : ""),
        );
        notice.hidden = false;
      }
    }
    function find() {
      clear();
      const value = query.value.trim(),
        log = timeline();
      if (!value || !log) {
        go(0);
        return;
      }
      const re = new RegExp(
        value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "giu",
      );
      for (const bubble of log.querySelectorAll(".message-bubble")) {
        const walk = document.createTreeWalker(bubble, NodeFilter.SHOW_TEXT);
        const nodes = [];
        while (walk.nextNode()) nodes.push(walk.currentNode);
        for (const node of nodes) {
          const s = node.data,
            frag = document.createDocumentFragment();
          let offset = 0;
          for (const hit of s.matchAll(re)) {
            const mark = make("mark", hit[0], "mr-match");
            frag.append(s.slice(offset, hit.index), mark);
            matches.push({ mark });
            offset = hit.index + hit[0].length;
          }
          if (offset) {
            frag.append(s.slice(offset));
            node.replaceWith(frag);
          }
        }
      }
      for (const iframe of log.querySelectorAll(".message-email")) {
        const text = bodyText(iframe.srcdoc).replace(/\s+/g, " ");
        for (const hit of text.matchAll(re))
          matches.push({
            start: hit.index,
            end: hit.index + hit[0].length,
            text,
          });
      }
      go(0);
    }
    function hide(focus = true) {
      if (bar.hidden) return;
      clear();
      query.value = "";
      bar.hidden = true;
      r.find.setAttribute("aria-expanded", "false");
      const log = timeline();
      if (log) log.scrollTop = wasBottom ? log.scrollHeight : saved;
      if (focus) r.find.focus({ preventScroll: true });
    }
    query.oninput = find;
    query.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        go(current + (e.shiftKey ? -1 : 1));
      }
    };
    r.find.onclick = () => {
      r.status.hidden = true;
      if (!bar.hidden) {
        hide();
        return;
      }
      const log = timeline();
      if (!log) return;
      saved = log.scrollTop;
      wasBottom = log.scrollHeight - saved - log.clientHeight < 12;
      r.find.setAttribute("aria-expanded", "true");
      bar.hidden = false;
      go(0);
      query.focus({ preventScroll: true });
    };
    r.hideSearch = hide;
    r.searching = () => !bar.hidden;
    r.recenter = center;
    r.saveSearch = () =>
      bar.hidden
        ? null
        : {
            value: query.value,
            focus: document.activeElement === query,
            index: current,
          };
    r.resumeSearch = (state) => {
      r.find.click();
      query.value = state.value;
      find();
      go(Math.min(state.index, matches.length - 1));
      if (!state.focus) query.blur();
    };
  }
  function start(x, loading = false) {
    const id = key(x);
    const resume = active?.id === id && !loading ? active.saveSearch?.() : null;
    reset();
    readerAbort = new AbortController();
    const platform = x.source === "FROM_EBAY",
      who = party(x.row, x.seller, x.source);
    const meta = x.row.context || {};
    const item = platform ? "" : String(x.row.referenceId || "");
    const r = (active = {
      id,
      x,
      platform,
      who,
      hasUser: !platform && who !== "eBay member",
      item: item || null,
      name: platform
        ? ""
        : String(
            meta.title ||
              (item
                ? x.row.conversationTitle || x.row.latestMessage?.subject || ""
                : ""),
          ),
      image: safeUrl(meta.image, true),
      body: bodyText(x.row.latestMessage?.messageBody || ""),
      orders: platform
        ? []
        : (meta.orders || [])
            .filter((o) => o?.id)
            .map((o) => ({
              number: String(o.id),
              placed: o.createdDate,
              status: o.status || "",
            })),
      flag: action("Flag for follow-up", () => toggleFlag(id), "Flag"),
      find: action("Find in conversation", null, "Search"),
      more: action("More actions", () => moreMenu(r), "Ellipsis"),
      menu: make("div", "", "mr-menu"),
      status: make("div", "", "mr-status"),
      resume,
    });
    thread.classList.toggle("notification-thread", platform);
    const header = make("div", "", "message-thread-header");
    const back = action("Back to inbox", closeThread, "ChevronLeft");
    back.classList.add("mr-back");
    const person = action(
      who + " details",
      () => recipient(r),
      null,
      false,
      "mr-person",
    );
    const role = platform
      ? "Notification"
      : r.orders.length
        ? "Buyer"
        : "eBay member";
    const label = make("span", "", "mr-name");
    label.append(make("b", who), make("small", role));
    person.setAttribute("aria-haspopup", "dialog");
    person.append(avatar(who, meta.buyerAvatar, platform), label);
    refreshFlag();
    r.find.disabled = loading;
    r.menu.setAttribute("role", "menu");
    r.menu.setAttribute("aria-label", "More actions");
    r.menu.hidden = true;
    r.more.setAttribute("aria-haspopup", "menu");
    for (const btn of [r.find, r.more])
      btn.setAttribute("aria-expanded", "false");
    r.status.setAttribute("role", "status");
    r.status.hidden = true;
    const controls = make("div", "", "mr-tools");
    controls.append(r.find, r.flag, r.more);
    header.append(back, person, controls);
    thread.replaceChildren(header, r.menu, r.status);
    contextCard(r);
    searchControls(r);
    bindMenu(r);
    thread.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape" || e.isComposing || e.target.closest("dialog"))
          return;
        if (!r.menu.hidden) closePopups(true);
        else if (r.searching()) r.hideSearch();
        else if (e.target.matches("textarea")) e.target.blur();
        else closeThread();
        e.preventDefault();
        e.stopPropagation();
      },
      { signal: readerAbort.signal },
    );
    if (!loading) for (const o of r.orders.slice(0, 2)) fetchOrder(r, o);
  }
  function refreshOrders() {
    const r = active;
    if (!r) return;
    for (const o of r.orders.slice(0, 2)) {
      o.loaded = false;
      o.status = "";
      o.amount = "";
      o.payment = "";
      o.items = [];
      o.delivery = "";
      o.shipBy = "";
      fetchOrder(r, o);
    }
  }
  function finish(timeline) {
    const r = active;
    if (r.resume) r.resumeSearch(r.resume);
    let follow =
      timeline.scrollHeight - timeline.clientHeight - timeline.scrollTop < 24;
    timeline.addEventListener(
      "scroll",
      () => {
        if (!r.searching())
          follow =
            timeline.scrollHeight - timeline.clientHeight - timeline.scrollTop <
            24;
      },
      { passive: true },
    );
    function measure() {
      if (active !== r) return;
      place();
      thread.style.setProperty(
        "--mr-compose-space",
        (r.form?.offsetHeight || 0) + "px",
      );
      if (
        thread.classList.contains("mr-small-space") &&
        r.form?.contains(document.activeElement)
      )
        thread.scrollTop = thread.scrollHeight;
      else thread.scrollTop = 0;
      if (r.searching()) r.recenter();
      else if (follow && !r.platform)
        timeline.scrollTop = timeline.scrollHeight;
    }
    if (window.ResizeObserver) {
      observer = new ResizeObserver(measure);
      observer.observe(timeline);
      if (r.form) observer.observe(r.form);
    }
    measure();
  }
  function reset() {
    if (active?.lib?.open) active.lib.close();
    if (surface?.open) surface.close();
    readerAbort?.abort();
    observer?.disconnect();
    clearTimeout(messageTimer);
    active = null;
    surface = null;
    thread.style.removeProperty("--mr-compose-space");
    thread.style.removeProperty("--mr-room");
    thread.classList.remove("mr-compact", "mr-tight", "mr-small-space");
  }
  function destroy() {
    reset();
    life.abort();
    flags.clear();
    ownTemplates = [];
    orderRequests.clear();
  }

  function composer({
    form,
    reply,
    send,
    attach,
    picker,
    previews,
    feedback,
    locked,
  }) {
    const opened = active;
    opened.form = form;
    const $ = (name) =>
      thread.querySelector("#mr-" + name) || lib.querySelector("#mr-" + name);
    const canReply = (r) => r === active && !locked();
    const top = make("div", "", "mr-quick");
    top.innerHTML = `<label for="mr-reply-text">Quick Message</label>
   <div class="mr-options">
    <button type="button" id="mr-save-draft-template" aria-label="Save as template" hidden>${icon("BookmarkPlus")}<span>Save as template</span></button>
    <span id="mr-length" hidden></span>
    <button type="button" id="mr-quick-suggest" hidden></button>
    <button type="button" id="mr-quick-reply" aria-controls="mr-templates" aria-haspopup="dialog" aria-expanded="false">${icon("Bookmark")}<span>Templates</span>${icon("ChevronDown")}</button>
   </div>`;
    form.setAttribute("aria-label", "Quick Message");
    const box = make("div", "", "mr-write"),
      tools = make("div", "", "mr-line");
    reply.id = "mr-reply-text";
    const area = make("label", "", "mr-area");
    area.htmlFor = reply.id;
    area.append(reply);
    send.replaceChildren(make("span", "Send"), glyph("SendHorizontal"));
    send.setAttribute("aria-keyshortcuts", "Control+Enter Meta+Enter");
    attach.replaceChildren(glyph("ImagePlus"));
    const help = make(
      "span",
      "Up to five images, 5 MB each. Include a message.",
      "mr-visually-hidden",
    );
    help.id = "mr-photo-help";
    attach.setAttribute("aria-describedby", help.id);
    tools.append(attach, help, picker, area, send);
    box.append(previews, tools);
    form.append(top, feedback, box);
    thread.append(form);
    const lib = make("dialog", "", "mr-dialog mr-library");
    lib.id = "mr-templates";
    lib.setAttribute("aria-labelledby", "mr-template-heading");
    lib.innerHTML = `<div class="lib-head">
   <button type="button" class="r-icon" id="mr-lib-back" hidden aria-label="Back to templates">${icon("ChevronLeft")}</button>
   <h2 id="mr-template-heading">Message templates</h2>
   <button type="button" id="mr-lib-new" class="lib-primary">${icon("Plus")}New</button>
   <button type="button" class="r-icon" id="mr-lib-close" aria-label="Close templates">${icon("X")}</button>
  </div>
  <div id="mr-lib-view"></div><div id="mr-lib-status" role="status" hidden></div>`;
    opened.lib = lib;
    const libView = $("lib-view");
    box.addEventListener("click", (e) => {
      if ([tools, box, previews].includes(e.target) && !reply.readOnly)
        reply.focus({ preventScroll: true });
    });
    function sync() {
      if (active !== opened) return;
      const n = reply.value.length,
        filled = !!reply.value.trim(),
        block = locked();
      const log = thread.querySelector(".message-timeline");
      const follow =
        log &&
        !opened.searching() &&
        log.scrollHeight - log.scrollTop - log.clientHeight < 30;
      $("save-draft-template").hidden = !filled || n >= 1800;
      $("quick-suggest").hidden = filled || !$("quick-suggest").dataset.key;
      $("length").hidden = n < 1800;
      $("length").textContent = n + " / 2000";
      for (const el of top.querySelectorAll("button")) el.disabled = block;
      for (const el of previews.querySelectorAll("[data-remove-preview]"))
        el.disabled = block;
      const topPos = reply.scrollTop;
      reply.style.height = "auto";
      reply.style.height = Math.max(23, reply.scrollHeight) + "px";
      reply.scrollTop =
        reply.selectionEnd === reply.value.length ? reply.scrollHeight : topPos;
      feedback.classList.toggle(
        "mr-hint",
        feedback.textContent === "Add a message to send with your images.",
      );
      if (follow) log.scrollTop = log.scrollHeight;
    }
    opened.sync = sync;
    const copyText = async (value) => {
      try {
        await navigator.clipboard.writeText(value);
        return true;
      } catch {
        return false;
      }
    };
    function storePersonal() {
      persist("templates", ownTemplates);
    }
    let libMode = "",
      libState = null,
      libFilter = "",
      libOrigin = null,
      libTimer = 0,
      libBack = null,
      libRemote = null,
      editingDirty = false;
    readerAbort.signal.addEventListener("abort", () => clearTimeout(libTimer), {
      once: true,
    });
    const templateByID = (id) =>
      ownTemplates.find((t) => t.id === id) ||
      builtIns.find((t) => t.id === id);
    const own = (t) => !!t && t.id?.startsWith("mine-");
    function suggestion(r) {
      if (!canReply(r)) return null;
      const status = r.orders.length === 1 ? r.orders[0].status : "";
      const id =
        status === "Delivered"
          ? "delivered"
          : status === "Awaiting shipment"
            ? "tracking"
            : status
              ? "thank"
              : r.item != null && /photo/i.test(r.body)
                ? "photo"
                : "check";
      return templateByID(id);
    }
    function updateSuggested(r) {
      const t = suggestion(r),
        button = $("quick-suggest");
      button.hidden = !t;
      if (!t) {
        delete button.dataset.key;
        return;
      }
      button.dataset.key = t.id;
      button.innerHTML =
        icon("MessageSquareText") + "<span>" + esc(t.title) + "</span>";
      button.setAttribute("aria-label", "Insert " + t.title);
    }
    function resolveText(text, r = opened, order = null) {
      return text.replace(
        /\{(username|order_id|item)\}/g,
        (_, key) =>
          ({
            username: r.who,
            item: r.name,
            order_id:
              order?.number ||
              (r.orders.length === 1 ? r.orders[0].number : null),
          })[key] || "{" + key + "}",
      );
    }
    function unavailable(t) {
      if (!opened) return "Select a conversation first.";
      if (t.text.includes("{order_id}") && !opened.orders.length)
        return "This conversation has no linked order.";
      if (t.text.includes("{item}") && !opened.name)
        return "This conversation has no linked item.";
      return "";
    }
    function insertReplyText(value) {
      if (!canReply(opened)) return false;
      const d = reply.value;
      const start = reply.selectionStart ?? d.length,
        end = reply.selectionEnd ?? start;
      const before = d.slice(0, start),
        after = d.slice(end);
      const text =
        (before && !/\s$/.test(before) && !/^\s/.test(value) ? " " : "") +
        value +
        (after && !/^\s|^[,.!?:]/.test(after) && !/\s$/.test(value) ? " " : "");
      if ((before + text + after).length > 2000) {
        const error =
          "This reply would exceed 2,000 characters. Shorten your draft first.";
        if (lib.open) libNotice(error);
        else {
          feedback.textContent = error;
          sync();
        }
        return false;
      }
      if (lib.open) {
        libOrigin = null;
        lib.close();
      }
      reply.setRangeText(text, start, end, "end");
      reply.oninput();
      reply.focus({ preventScroll: true });
      reply.scrollTop = reply.scrollHeight;

      return true;
    }
    function applyTemplate(t, order) {
      if (!t || !canReply(opened)) return;
      const error = unavailable(t);
      if (error) {
        libNotice(error);
        return;
      }
      if (t.text.includes("{order_id}") && opened.orders.length > 1 && !order) {
        updateLib("Choose an order", "choose", () => libraryList());
        libView.innerHTML = `<div class="lib-section"><h3>${esc(t.title)}</h3><p class="lib-caption">Choose the order number to include in your reply.</p>
   ${opened.orders.map((o, i) => `<button class="mr-choice" type="button" data-use-order="${i}"><span><b>${esc(o.number)}</b><small>${esc([formatDay(o.placed), o.status].filter(Boolean).join(" · "))}</small></span>${icon("ChevronRight")}</button>`).join("")}</div>`;
        libView
          .querySelectorAll("[data-use-order]")
          .forEach(
            (btn) =>
              (btn.onclick = () =>
                applyTemplate(t, opened.orders[+btn.dataset.useOrder])),
          );
        return;
      }
      insertReplyText(resolveText(t.text, opened, order));
    }
    function libNotice(text, undo = null) {
      clearTimeout(libTimer);
      const feedback = $("lib-status");
      feedback.replaceChildren(document.createTextNode(text));
      feedback.hidden = false;
      if (undo) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "Undo";
        button.onclick = () => {
          feedback.hidden = true;
          undo();
        };
        feedback.append(button);
      }
      libTimer = setTimeout(
        () => {
          feedback.hidden = true;
        },
        undo ? 7300 : 3400,
      );
    }
    function updateLib(title, mode, back = null) {
      const previous = lib.open;
      closePopups();
      if (!previous) {
        libOrigin = document.activeElement;
        libFilter = "";
        libRemote = opened?.id;
        thread.append(lib);
        positionSurface(lib);
        lib.showModal();
      }
      $("quick-reply").setAttribute("aria-expanded", "true");
      libMode = lib.dataset.mode = mode;
      $("template-heading").textContent = title;
      $("lib-new").hidden = mode !== "list";
      $("lib-back").hidden = !back;
      libBack = back;
      editingDirty = false;
      $("lib-status").hidden = true;
      libView.scrollTop = 0;
    }
    function libraryList(focusKey) {
      if (!canReply(opened)) return;
      updateLib("Message templates", "list");
      libView.innerHTML = `<div class="lib-search"><label>${icon("Search")}<input id="mr-template-search" type="search" aria-label="Search templates" placeholder="Search templates" value="${esc(libFilter)}" autocomplete="off"></label></div>
 <div class="lib-scroll" id="mr-template-rows"></div>
 <div class="lib-footer"><button id="mr-import-template" class="qm-text" type="button">${icon("Upload")}Import</button>
 <span>${storageError ? "Saved in this tab only" : "Saved on this device"}</span><input id="mr-import-file" aria-label="Import template file" type="file" hidden accept=".json,application/json"></div>`;
      renderTemplateRows();
      const search = $("template-search");
      search.oninput = () => {
        libFilter = search.value;
        renderTemplateRows();
      };
      search.onkeydown = (e) => {
        if (e.key === "Enter" && !e.isComposing) {
          e.preventDefault();
          libView.querySelector("[data-use-template]:enabled")?.click();
        }
        if (e.key === "ArrowDown") {
          e.preventDefault();
          libView.querySelector("[data-use-template]:enabled")?.focus();
        }
      };
      $("import-template").onclick = () => $("import-file").click();
      $("import-file").onchange = importTemplate;
      if (
        focusKey &&
        typeof focusKey === "string" &&
        libView.querySelector('[data-use-template="' + focusKey + '"]')
      ) {
        libView.querySelector('[data-use-template="' + focusKey + '"]').focus();
      } else if (!small.matches) search.focus({ preventScroll: true });
      else $("lib-close").focus({ preventScroll: true });
    }
    function renderTemplateRows() {
      const q = normalize(libFilter);
      const hit = (t) =>
        !q ||
        normalize(t.title + " " + t.text + " " + resolveText(t.text)).includes(
          q,
        );
      const group = (name, items) =>
        items.length
          ? `<section class="template-group"><h3>${name}</h3>${items.map(row).join("")}</section>`
          : "";
      function row(t) {
        const error = unavailable(t);
        const sample = resolveText(t.text);
        const multi = opened.orders.length > 1 && sample.includes("{order_id}");
        return `<div class="template-row">
   <button type="button" class="use-template" data-use-template="${t.id}" aria-label="Insert ${esc(t.title)}" ${error ? "disabled" : ""}>
    <strong>${esc(t.title)}</strong><span>${esc(sample)}</span>${error || multi ? `<small>${esc(error || "Choose an order when inserting.")}</small>` : ""}
   </button>
   <div class="template-tools"><button type="button" data-edit-template="${t.id}" class="r-icon" aria-label="${own(t) ? "Edit" : "Customize"} ${esc(t.title)}">${icon("PencilLine")}</button><button type="button" data-share-template="${t.id}" class="r-icon" aria-label="Share ${esc(t.title)}">${icon("Share2")}</button></div>
  </div>`;
      }
      const suggested = suggestion(opened);
      const relevant = builtIns
        .filter(
          (t) =>
            ((t.scope !== "order" && t.scope !== "purchase") ||
              opened.orders.length) &&
            (t.scope !== "item" || opened.item != null) &&
            hit(t),
        )
        .sort(
          (a, b) =>
            Number(suggested?.id === b.id) - Number(suggested?.id === a.id),
        );
      const custom = ownTemplates.filter(hit);
      const html =
        group("My templates", custom) + group("Ready to use", relevant);
      $("template-rows").innerHTML =
        html ||
        `<div class="lib-empty"><b>No matching templates</b><button class="lib-secondary" type="button" data-clear-filter>Clear search</button></div>`;
    }
    function saveAsTemplate(source) {
      if (!canReply(opened)) return;
      const r = opened;
      let text = source;
      const mentions = r.orders.filter((order) =>
        source.includes(order.number),
      );
      if (mentions.length === 1)
        text = text.replaceAll(mentions[0].number, "{order_id}");
      if (r.name) text = text.replaceAll(r.name, "{item}");
      const handle = r.who.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      text = text.replace(
        new RegExp("(?<![\\w@-])" + handle + "(?![\\w-])", "gi"),
        "{username}",
      );
      editTemplate({
        text,
        converted: text !== source,
        multiple: mentions.length > 1,
      });
    }
    function editTemplate(t = {}, fromList = false, fromFile = false) {
      const editing = own(t) && !fromFile;
      const title = editing ? "Edit template" : "New template";
      const back = fromList ? () => libraryList(t.id) : null;
      updateLib(title, "edit", back);
      libState = { id: editing ? t.id : "", fromList };
      const name = t.title || "",
        text = t.text || "";
      libView.innerHTML = `<form id="mr-lib-form" autocomplete="off">
  <div class="lib-scroll lib-section">
   <label class="lib-label" for="mr-template-name">Template name</label>
   <input id="mr-template-name" maxlength="60" spellcheck="false" placeholder="e.g. Shipping update" value="${esc(name)}" required>
   <div class="lib-line"><label class="lib-label" for="mr-template-text">Message</label><span id="mr-template-count"></span></div>
   <textarea rows="4" id="mr-template-text" maxlength="2000" placeholder="Write a reusable reply…" required>${esc(text)}</textarea>
   <div class="insert-fields">${[
     ["username", "Username"],
     ["item", "Item"],
     ["order_id", "Order ID"],
   ]
     .map(
       ([key, label]) =>
         `<button type="button" data-placeholder="${key}">${icon("Plus")}${label}</button>`,
     )
     .join("")}</div>
   ${t.converted ? '<p class="field-tip">We replaced details from this conversation with fields you can reuse.</p>' : ""}
   ${t.multiple ? '<p class="field-tip">This reply includes multiple order numbers. Review them before sharing.</p>' : ""}
   <div id="mr-lib-preview" hidden><b>Preview</b><p></p></div>
   <p class="lib-error" role="alert" hidden></p>
  </div>
  <div class="lib-footer">
   ${editing ? `<button type="button" class="lib-delete" id="mr-lib-delete">${icon("Trash2")}Delete</button>` : ""}
   <span class="flex-space"></span><button type="button" id="mr-lib-cancel" class="lib-secondary">Cancel</button><button class="lib-primary" id="mr-lib-save" type="submit">Save template</button>
  </div>
 </form>`;
      const input = $("template-name"),
        box = $("template-text"),
        save = $("lib-save"),
        alert = libView.querySelector(".lib-error");
      function change() {
        editingDirty = input.value !== name || box.value !== text;
        $("template-count").textContent = box.value.length + " / 2000";
        save.disabled =
          !input.value.trim() || !box.value.trim() || box.value.length > 2000;
        alert.hidden = true;
        const preview = $("lib-preview");
        preview.hidden = !/\{(username|order_id|item)\}/.test(box.value);
        const why = unavailable({ text: box.value });
        preview.querySelector("p").textContent =
          why ||
          (box.value.includes("{order_id}") && opened.orders.length > 1
            ? "Choose an order when inserting."
            : resolveText(box.value));
      }
      input.oninput = box.oninput = change;
      libView.querySelectorAll("[data-placeholder]").forEach(
        (el) =>
          (el.onclick = () => {
            const token = "{" + el.dataset.placeholder + "}";
            if (
              box.value.length +
                token.length -
                (box.selectionEnd - box.selectionStart) >
              2000
            ) {
              libNotice("Not enough space for this field.");
              return;
            }
            const suffix =
              box.selectionStart &&
              !/\s$/.test(box.value.slice(0, box.selectionStart))
                ? " "
                : "";
            if (
              box.value.length +
                token.length +
                suffix.length -
                (box.selectionEnd - box.selectionStart) >
              2000
            ) {
              libNotice("Not enough space for this field.");
              return;
            }
            box.setRangeText(
              suffix + token,
              box.selectionStart,
              box.selectionEnd,
              "end",
            );
            change();
            box.focus();
          }),
      );
      $("lib-form").onsubmit = (e) => {
        e.preventDefault();
        if (save.disabled) return;
        const title = input.value.trim(),
          body = box.value.trim();
        if (
          ownTemplates.some(
            (x) =>
              x.id !== libState.id && normalize(x.title) === normalize(title),
          )
        ) {
          alert.textContent = "You already have a template with this name.";
          alert.hidden = false;
          input.focus();
          input.select();
          return;
        }
        const id =
          libState.id ||
          "mine-" +
            Date.now().toString(36) +
            "-" +
            Math.random().toString(36).slice(2, 7);
        ownTemplates = [
          { id, title, text: body },
          ...ownTemplates.filter((t) => t.id !== id),
        ];
        storePersonal();
        libFilter = "";
        editingDirty = false;
        libraryList(id);
        libNotice(
          storageError
            ? "Saved for this tab only."
            : editing
              ? "Changes saved"
              : "Template saved",
        );
      };
      if (editing)
        $("lib-delete").onclick = () => {
          const deleted = ownTemplates.find((x) => x.id === t.id);
          ownTemplates = ownTemplates.filter((x) => x.id !== t.id);
          storePersonal();
          libFilter = "";
          libraryList();
          libNotice("Template deleted", () => {
            if (!deleted || ownTemplates.some((x) => x.id === deleted.id))
              return;
            ownTemplates.unshift(deleted);
            storePersonal();
            libraryList(deleted.id);
            libNotice("Template restored");
          });
        };
      $("lib-cancel").onclick = () => {
        editingDirty = false;
        back ? back() : lib.close();
      };
      change();
      if (editing || fromFile) {
        input.focus({ preventScroll: true });
        input.select();
      } else input.focus({ preventScroll: true });
    }
    function shareTemplate(t) {
      updateLib("Share template", "share", () => libraryList(t.id));
      libView.innerHTML = `<div class="lib-scroll lib-section"><h3>${esc(t.title)}</h3>
  <p class="share-content">${esc(t.text)}</p>
  <p class="lib-caption">The file contains the name and text above. Another person can import it from Templates.</p>
  <div class="share-options">
   <button type="button" class="lib-secondary" id="mr-lib-copy">${icon("Copy")}Copy text</button>
   <button type="button" class="lib-primary" id="mr-lib-download">${icon("Download")}Download file</button>
  </div></div>`;
      $("lib-copy").onclick = async () => {
        const ok = await copyText(t.text, lib);
        libNotice(
          ok
            ? "Template text copied"
            : "Select the message text above to copy it.",
        );
      };
      $("lib-download").onclick = () => {
        const body = JSON.stringify(
          { format: "sourcefy-message-v1", title: t.title, text: t.text },
          null,
          2,
        );
        const url = URL.createObjectURL(
          new Blob([body], { type: "application/json" }),
        );
        const a = document.createElement("a");
        a.href = url;
        a.download =
          (t.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "") || "message") + ".json";
        libView.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      };
      $("lib-copy").focus({ preventScroll: true });
    }
    async function importTemplate(e) {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      try {
        if (file.size > 42000) throw Error("size");
        const data = JSON.parse(await file.text());
        if (
          active !== opened ||
          !lib.open ||
          libMode !== "list" ||
          opened?.id !== libRemote
        )
          return;
        if (data?.format !== "sourcefy-message-v1" || !validTemplate(data))
          throw Error("format");
        editTemplate({ title: data.title, text: data.text }, true, true);
      } catch {
        libNotice("Choose a valid Sourcefy template JSON file.");
      }
    }
    function exitLibrary(back = false) {
      const exit = () => (back && libBack ? libBack() : lib.close());
      if (editingDirty && libMode === "edit") {
        const status = $("lib-status");
        clearTimeout(libTimer);
        status.hidden = false;
        status.innerHTML =
          '<span>Discard changes?</span><button type="button" id="mr-stay-editing">Keep editing</button><button type="button" id="mr-give-up">Discard</button>';
        $("give-up").onclick = () => {
          editingDirty = false;
          exit();
        };
        $("stay-editing").onclick = () => {
          status.hidden = true;
          $("template-text").focus();
        };
        $("stay-editing").focus({ preventScroll: true });
        return;
      }
      exit();
    }
    libView.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const a = btn.dataset;
      if (a.useTemplate) applyTemplate(templateByID(a.useTemplate));
      if (a.editTemplate) editTemplate(templateByID(a.editTemplate), true);
      if (a.shareTemplate) shareTemplate(templateByID(a.shareTemplate));
      if (a.clearFilter != null) {
        $("template-search").value = libFilter = "";
        renderTemplateRows();
        $("template-search").focus();
      }
    });
    $("lib-new").onclick = () => editTemplate({}, true);
    $("lib-close").onclick = () => exitLibrary(false);
    $("lib-back").onclick = () => exitLibrary(true);
    $("quick-reply").onclick = () => libraryList();
    $("quick-suggest").onclick = (e) =>
      applyTemplate(templateByID(e.currentTarget.dataset.key));
    $("save-draft-template").onclick = () => saveAsTemplate(reply.value);
    lib.addEventListener("cancel", (e) => {
      e.preventDefault();
      exitLibrary(true);
    });
    lib.addEventListener("click", (e) => {
      if (e.target !== lib) return;
      const b = lib.getBoundingClientRect();
      if (
        e.clientX < b.left ||
        e.clientX > b.right ||
        e.clientY < b.top ||
        e.clientY > b.bottom
      )
        exitLibrary();
    });
    lib.addEventListener("close", () => {
      if (lib.open) return;
      lib.remove();
      if (active !== opened) return;
      $("quick-reply").setAttribute("aria-expanded", "false");
      libView.replaceChildren();
      if (
        document.activeElement === document.body &&
        libOrigin?.isConnected &&
        opened?.id === libRemote &&
        libOrigin.offsetWidth
      )
        libOrigin.focus({ preventScroll: true });
      libOrigin = libState = null;
      libMode = "";
      editingDirty = false;
    });

    opened.suggest = () => {
      if (active === opened) {
        updateSuggested(opened);
        sync();
      }
    };
    opened.refreshList = () => {
      if (lib.open && libMode === "list") renderTemplateRows();
    };
    opened.suggest();
  }
  const builtIns = [
    {
      id: "tracking",
      title: "Tracking update",
      text: "I’ll send you the tracking number as soon as your package ships.",
      scope: "purchase",
    },
    {
      id: "received",
      title: "Order confirmation",
      text: "Thanks for your order, {username}! I’ve received order {order_id} and will let you know when it’s on its way.",
      scope: "order",
    },
    {
      id: "photo",
      title: "More photos",
      text: "Of course! I’ll take a few more photos of the {item} and send them here.",
      scope: "item",
    },
    {
      id: "check",
      title: "Checking details",
      text: "Hi {username}, thanks for reaching out. I’ll check that for you and get back to you shortly.",
    },
    {
      id: "issue",
      title: "Request a photo",
      text: "I’m sorry about that. Could you send me a photo of the issue so I can take a closer look?",
    },
    {
      id: "delivered",
      title: "Delivery follow-up",
      text: "I’m glad your package arrived! Please let me know if you have any questions.",
      scope: "purchase",
    },
    {
      id: "thank",
      title: "Thank you",
      text: "Thank you, {username}! Please let me know if there’s anything else I can help with.",
    },
  ];
  const validTemplate = (t) =>
    !!(
      t &&
      typeof t.title === "string" &&
      t.title.trim() &&
      t.title.length <= 60 &&
      typeof t.text === "string" &&
      t.text.trim() &&
      t.text.length <= 2000
    );

  loadSettings();
  return {
    start,
    finish,
    composer,
    reset,
    destroy,
    inform,
    refreshOrders,
    searching: () => active?.searching() || false,
    sync: (form) => {
      if (active?.form === form) active.sync?.();
    },
    endSearch: () => active?.hideSearch(false),
  };
};
