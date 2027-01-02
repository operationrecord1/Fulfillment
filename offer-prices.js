// Display only. The desk owns the selected buyer, pricing, timers and responses.
const SourcefyOfferPrices = (() => {
  'use strict';

  const amount = value => {
    const n = Math.round(Number(value) * 100);
    return n > 0 && Number.isSafeInteger(n) ? n : null;
  };
  const count = n => Number.isSafeInteger(Number(n)) && Number(n) > 0 ? Number(n) : null;
  const items = n => n === 1 ? 'item' : 'items';
  const idOrder = (a,b) => a.length - b.length || a.localeCompare(b);
  function currency(code) {
    if (!code || code === 'USD') return n => '$' + (n / 100).toFixed(2);
    const validCode = /^[A-Z]{3}$/.test(code) ? code + ' ' : '';
    return n => validCode + (n / 100).toFixed(2);
  }
  function previousOffer(b, demo) {
    if (demo) {
      const previous = b.events.filter(e => e[0] === 'Buyer made an offer')[b.negotiated?0:1];
      return previous ? { price: previous[1], qty: previous[3] || b.qty } : null;
    }
    const row = b.raw;
    if(b.negotiated)return {price:amount(row.price),qty:count(row.qty)};
    if (row.error || !Array.isArray(row.history) || !row.buyer) return undefined;
    // Use the same newest-first eBay ID ordering as Offer History. Comparing
    // decimal strings also handles IDs that cannot safely fit in a JS number.
    const current = String(row.id);
    if (!/^\d+$/.test(current)) return undefined;
    let prior = null;
    for (const h of row.history) {
      if (!h || h.sent || h.buyer !== row.buyer || (h.item && String(h.item) !== String(row.item))) continue;
      const id = String(h.id);
      if (!/^\d+$/.test(id) || idOrder(id,current) >= 0) continue;
      if (!prior || idOrder(id,String(prior.id)) > 0) prior = h;
    }
    if (!prior) return null;
    if (prior.currency && prior.currency !== (row.currency || 'USD')) return undefined;
    const price = amount(prior.price), qty = count(prior.qty);
    return price && qty ? {price,qty} : undefined;
  }
  function compare(b, total, demo) {
    const list = demo ? demo.listPrice : amount(b.raw.current);
    const stock = demo ? demo.available : b.raw.available;
    const available = stock != null && stock !== '' && Number.isSafeInteger(+stock) && +stock >= 0 ? +stock : null;
    const previous = previousOffer(b, demo);
    const listTotal = list == null ? null : list * b.qty;
    const delta = list == null ? null : listTotal - total;
    const percent = listTotal ? Math.abs(delta) * 100 / listTotal : null;
    const relation = delta === 0 ? 'At list price' : delta > 0 ? 'below list' : 'above list';
    const discount = percent === null ? 'Compare prices' : delta === 0 ? relation :
      (percent < 0.05 ? '&lt;0.1' : percent.toFixed(1)) + '% ' + relation;
    return {list,available,previous,delta,listTotal,discount,relation};
  }

  const symbols = {
    offer:'<path d="M4 5.5h12.5a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H10l-5 3v-3H4a2.5 2.5 0 0 1-2.5-2.5V8A2.5 2.5 0 0 1 4 5.5Z" transform="translate(1 -1)"/><path d="M8 10.5h8"/>',
    previous:'<path d="M3.5 11a8.5 8.5 0 1 1 2 6.5M3.5 5.5v5.7h5.7M12 7.7V12l3 1.8"/>',
    list:'<path d="M3.5 4.5a1 1 0 0 1 1-1h7.1a2 2 0 0 1 1.4.6l7.2 7.2a1.9 1.9 0 0 1 0 2.7L14 20.2a1.9 1.9 0 0 1-2.7 0L4.1 13a2 2 0 0 1-.6-1.4Z"/><circle cx="8.3" cy="8.3" r="1.2"/>'
  };
  function icon(type) {
    return `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${symbols[type]}</svg>`;
  }
  function details(b,total,terms,money,open) {
    const {list,listTotal,delta,relation,previous} = terms;
    const multiple = b.qty > 1 || previous?.qty > 1;
    const difference = delta == null ? 'Price comparison' : !delta ? relation :
      `<strong>${money(Math.abs(delta))}</strong> ${relation}`;
    const perItem = b.qty > 1 && delta ? `<span class="sf-per-item">${money(Math.abs(list - b.price))} per item</span>` : '';
    const bar = listTotal ? `<div class="sf-list-bar" aria-hidden="true" style="--share:${(100 * Math.min(total,listTotal) / Math.max(total,listTotal)).toFixed(4)}%"><span></span></div>` : '';
    const label = (type,title,n) => `<th scope="row"><span>${icon(type)}<span>${title}${n && n !== b.qty ? `<small>${n} ${items(n)}</small>` : ''}</span></span></th>`;
    function row(type,title,unit,qty,sum,empty) {
      const cells = unit == null ? `<td class="sf-empty" colspan="${multiple?2:1}">${empty}</td>` :
        `${multiple ? `<td>${money(unit)}</td>` : ''}<td>${money(sum)}</td>`;
      return `<tr>${label(type,title,qty)}${cells}</tr>`;
    }
    return `<div id="price-reveal" role="region" aria-label="Price comparison" aria-hidden="${!open}"${open?'':' inert'}>
      <div class="reveal-clip">
        <div class="sf-price-detail">
          <div class="sf-difference"><span>${difference}</span>${perItem}</div>
          ${bar}
          <table aria-label="Offer and listing prices">
            ${multiple ? '<thead><tr><td></td><th scope="col">Per item</th><th scope="col">Total</th></tr></thead>' : ''}
            <tbody>
              ${row('offer',b.negotiated||'Buyer’s offer',b.price,b.qty,total)}
              ${row('previous',b.negotiated?'Buyer’s offer':'Previous offer',previous?.price,previous?.qty,previous && previous.price * previous.qty,previous === null ? 'No prior offer' : 'Unavailable')}
              ${row('list','List price',list,b.qty,listTotal,'Unavailable')}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;
  }
  function render(b,total,demo,open=false) {
    const terms = compare(b,total,demo);
    const {list,available,discount} = terms;
    const money = currency(demo ? 'USD' : b.raw.currency);
    const qty = b.qty;
    const wide = money(total).length > 8 || (list && money(list).length > 8) || qty > 999;
    const availability = available === null ? '' : available === qty ? 'All available' :
      available < qty ? `Only ${available} available` : `${available} available`;
    return `<section class="offer-terms sf-offer-prices" aria-label="${b.negotiated||'Buyer’s offer'}">
      <dl class="offer-figures${wide?' wide-amounts':''}">
        <div class="offer-each">
          <dt>${b.perItem||'Offer per item'}</dt>
          <dd class="figure">${money(b.price)}</dd>
          <dd class="context">List price <span>${list ? money(list) : 'unavailable'}</span></dd>
        </div>
        <div class="offer-count">
          <dt>Quantity</dt>
          <dd class="figure">${qty} <span>${items(qty)}</span></dd>
          ${availability ? `<dd class="context">${availability}</dd>` : ''}
        </div>
        <div class="offer-sum">
          <dt>${b.totalLabel||'Total offer'}</dt>
          <dd class="figure">${money(total)}</dd>
          <dd class="context">
            <button type="button" class="compare-list" aria-label="${discount}${list ? ', compare prices' : ''}" aria-expanded="${open}" aria-controls="price-reveal">
              <span>${discount}</span>
              <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" class="fold-icon"><path d="M4 6l4 4 4-4"/></svg>
            </button>
          </dd>
        </div>
      </dl>
      ${details(b,total,terms,money,open)}
    </section>`;
  }
  // Desktop and mobile share the same motion. Embedded offer pages resize
  // through the dashboard's own observer, so scroll only the nearest page.
  function fit(trigger,reveal) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clip = reveal.firstElementChild;
    const frame = window.frameElement;
    const page = frame ? window.parent : window;
    const offset = frame ? frame.getBoundingClientRect().top : 0;
    const view = page.visualViewport;
    const bottom = view ? view.offsetTop + view.height : page.innerHeight;
    const overflow = Math.ceil(offset + reveal.getBoundingClientRect().top + clip.scrollHeight + 8 - bottom);
    if (overflow <= 0) return;
    const header = document.querySelector('.versions-bar');
    const top = header ? header.getBoundingClientRect().bottom : 0;
    const room = Math.max(0,Math.floor(offset + trigger.getBoundingClientRect().top - top - 16));
    const distance = Math.min(overflow,room);
    if (distance > 0) page.scrollBy({top:distance,behavior:reduced?'instant':'smooth'});
  }
  function mount(desk) {
    let last;
    const button = () => desk.querySelector('.compare-list');
    const expanded = () => button()?.getAttribute('aria-expanded') === 'true';
    function setOpen(open,scroll=false) {
      const toggle = button(), panel = desk.querySelector('#price-reveal');
      if (!toggle || !panel) return;
      toggle.setAttribute('aria-expanded',String(open));
      panel.setAttribute('aria-hidden',String(!open));
      panel.toggleAttribute('inert',!open);
      if (open && scroll) fit(toggle,panel);
    }
    desk.addEventListener('click',e=>{
      if (e.target.closest('.compare-list')) setOpen(!expanded(),true);
    });
    document.addEventListener('keydown',e=>{
      if(e.key !== 'Escape' || e.defaultPrevented || !expanded() || document.querySelector('dialog[open]')) return;
      setOpen(false);
      button().focus({preventScroll:true});
    });
    function view(b,total,demo) {
      const key = demo ? b : `${b.raw.item}/${b.raw.id}`;
      const keep = key === last && expanded();
      last = key;
      return render(b,total,demo,keep);
    }
    return {view,setOpen,expanded};
  }
  return {render,compare,mount};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SourcefyOfferPrices;
