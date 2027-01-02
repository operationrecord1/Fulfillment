'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const sidebar = fs.readFileSync(path.join(__dirname, '..', 'workspace-sidebar.js'), 'utf8');

function fixture(t, { compact = false, mobile = false } = {}) {
  const dom = new JSDOM(`<div class="om">
    <header class="om-head"></header><div class="om-profile"></div>
    <nav><a data-page="commerce-dashboard" href="#workspace/dashboard">Dashboard</a>
    <a data-page="orders" href="#workspace/orders" aria-current="page">Orders</a>
    <a data-page="messages" href="#workspace/messages">Messages</a></nav>
  </div>`, { url: 'https://example.invalid/#workspace/orders', runScripts: 'outside-only' });
  const { window: w } = dom;
  const root = w.document.querySelector('.om');
  const find = selector => root.querySelector(selector);
  const nav = find('nav'), navigations = [];
  let update;
  w.matchMedia = query => ({ matches: query.includes('min-width') && !mobile, addEventListener() {} });
  w.WorkspaceSearch = { mount: () => ({ close() {}, dispose() {} }) };
  w.CommerceDashboard = { subscribe(_, __, listener) { update = listener; return () => {}; } };
  if (compact) w.localStorage.setItem('fulfilment.sidebar.viewer', 'closed');
  w.eval(sidebar);
  const session = w.WorkspaceSidebar.mount({
    root, nav, profile: find('.om-profile'), userId: 'viewer', store: 'shop', client: {},
    onTask: route => navigations.push(route)
  });
  t.after(() => { session.dispose(); w.close(); });
  nav.addEventListener('click', e => {
    const link = e.target.closest('a');
    if (!link) return;
    e.preventDefault();
    navigations.push(link.getAttribute('href'));
  });
  session.start();
  const feed = (count, partial = false) => update({
    entries: count ? [{ key: 2, route: 'return-requests', count, partial }] : [], messageCount: 0
  });
  feed(2);
  const toggle = find('.ws-disclosure'), link = find('a[data-page="commerce-dashboard"]');
  const click = selector => find(selector).dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  return { w, root, find, click, toggle, link, navigations, feed, update };
}

test('Dashboard text, whitespace and icon navigate without changing the open or closed state', t => {
  const { click, toggle, link, navigations, find } = fixture(t);
  const task = find('.ws-task');
  for (const open of [true, false]) {
    if (!open) click('.ws-disclosure .ws-count');
    click('.ws-branch a .ws-link-label');
    link.click();
    click('.ws-branch a svg');
    assert.equal(toggle.getAttribute('aria-expanded'), String(open));
    assert.equal(find('.ws-tasks').hidden, !open);
    assert.equal(find('.ws-task'), task);
  }
  assert.deepEqual(navigations, Array(6).fill('#workspace/dashboard'));
});

test('return page titles survive a split queue and an empty refresh', t => {
  const { w, find, link, feed } = fixture(t);
  find('a[data-page="orders"]').removeAttribute('aria-current');
  link.setAttribute('aria-current', 'page');
  for (const [route, title] of [['returns', 'Open returns & replacements'],
    ['return-requests', 'Return Requests'], ['due-returns', 'Due Returns']]) {
    w.history.replaceState({}, '', '#workspace/dashboard/' + route);
    for (const n of [2, 0]) {
      feed(n);
      assert.equal(find('.ws-current-page').textContent, title);
    }
  }
});

test('count and arrow only toggle the mounted task list, including after store updates', t => {
  const { click, toggle, navigations, feed, find } = fixture(t);
  const first = find('.ws-task');
  for (let i = 0; i < 30; i++) {
    click(i % 2 ? '.ws-disclosure svg' : '.ws-disclosure .ws-count');
    assert.equal(find('.ws-tasks').hidden, i % 2 === 0);
    assert.equal(toggle.getAttribute('aria-expanded'), String(i % 2 !== 0));
    assert.equal(find('.ws-task'), first);
  }
  toggle.click();
  feed(11, true);
  assert.equal(toggle.firstChild.textContent, '11+');
  assert.equal(find('.ws-tasks').hidden, true);
  feed(0);
  assert.equal(toggle.hidden, true);
  feed(1);
  assert.equal(toggle.hidden, false);
  assert.equal(find('.ws-tasks').hidden, true);
  assert.deepEqual(navigations, []);
  toggle.click();
  find('.ws-task').click();
  assert.deepEqual(navigations, ['return-requests']);
});

test('compact dot and popup count control only the menu, while the tile goes directly to Dashboard', t => {
  const { link, toggle, navigations, find, click } = fixture(t, { compact: true });
  assert.equal(toggle.getAttribute('aria-controls'), find('.ws-fly').id);
  toggle.click();
  assert.equal(find('.ws-fly').hidden, false);
  click('.ws-fly .ws-count');
  assert.equal(find('.ws-fly').hidden, true);
  assert.deepEqual(navigations, []);
  link.click();
  assert.equal(find('.ws-fly').hidden, true);
  toggle.click();
  find('.ws-fly-title').click();
  assert.deepEqual(navigations, ['#workspace/dashboard', '#workspace/dashboard']);
});

test('the mobile Sandbox dropdown stays in place and never navigates to the connected store', t => {
  const { w, root, find, toggle, click, navigations } = fixture(t, { mobile: true });
  const tabs = [];
  const side = w.WorkspaceSidebar.enterSandbox(root, { select: tab => tabs.push(tab) });
  side.activate('orders');
  side.update({ entries: [{ key: 4, count: 3 }], messageCount: 0 });
  find('.ws-mobile').click();
  click('.ws-disclosure svg');
  assert.equal(find('.ws-mobile').getAttribute('aria-expanded'), 'true');
  assert.deepEqual(tabs, []);
  click('.ws-branch a');
  assert.deepEqual(tabs, ['dashboard']);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(find('.ws-mobile').getAttribute('aria-expanded'), 'false');
  assert.equal(w.localStorage.getItem('fulfilment.sidebar.viewer.updates'), null);
  assert.deepEqual(navigations, []);
});

test('clicking the current Dashboard returns to the top without mounting a second dashboard', t => {
  const { w, root, link, navigations } = fixture(t);
  const page = w.document.createElement('section');
  page.className = 'commerce-dashboard';
  root.append(page);
  page.scrollTop = 120;
  w.history.replaceState(null, '', '#workspace/dashboard');
  link.setAttribute('aria-current', 'page');
  link.click();
  assert.equal(page.scrollTop, 0);
  assert.deepEqual(navigations, []);
  w.history.replaceState(null, '', '#workspace/dashboard/refunds');
  link.click();
  assert.deepEqual(navigations, ['#workspace/dashboard']);
});

const updates = [2, 11, 4, 12, 0, 8].map((key, i) => ({
  key, route: ['return-requests', 'due-returns', 'refunds', 'due-tracking', 'ship', 'buyer-offers'][i], count: i + 1
}));

test('V7 keeps four rows above Show more and uses the full live total through refreshes', t => {
  const { find, update, toggle, navigations } = fixture(t);
  const more = find('.ws-more'), extra = find('#workspace-updates-extra');
  update({ entries: updates, messageCount: 2 });
  assert.equal(find('.ws-queue .ws-branch').nextElementSibling, find('.ws-tasks'));
  assert.equal(find('.ws-top-tasks').childElementCount, 4);
  assert.equal(extra.hidden, true);
  assert.equal(more.textContent, 'Show 2 more');
  assert.equal(toggle.firstChild.textContent, '21');
  const row = find('[data-ws-task="8"]');
  more.click();
  assert.equal(more.textContent, 'Show fewer');
  assert.equal(extra.hidden, false);
  toggle.click();
  toggle.click();
  update({ entries: [...updates.slice(1), { ...updates[0], count: 3, partial: true }], messageCount: 0 });
  assert.equal(toggle.firstChild.textContent, '23+');
  assert.equal(extra.hidden, false);
  assert.equal(find('[data-ws-task="8"]'), row);
  more.click();
  assert.equal(extra.hidden, true);
  update({ entries: updates.slice(0, 4), messageCount: 0 });
  assert.equal(more.hidden, true);
  assert.equal(extra.childElementCount, 0);
  update({ entries: [], messageCount: 0 });
  assert.equal(toggle.hidden, true);
  assert.equal(find('.ws-tasks').hidden, true);
  assert.deepEqual(navigations, []);
});

test('only returns and refunds have eye buttons, using the current task route', t => {
  const { root, update, navigations, find } = fixture(t);
  update({ entries: updates, messageCount: 0 });
  const eyes = Array.from(root.querySelectorAll('.ws-tasks .ws-peek'));
  assert.deepEqual(eyes.map(b => b.getAttribute('aria-label')),
    ['View return in Return Requests', 'View return in Due Returns', 'View refund in Due Refunds']);
  eyes.forEach(b => b.click());
  update({ entries: [{ ...updates[0], route: 'returns' }], messageCount: 0 });
  find('.ws-peek').click();
  assert.deepEqual(navigations, ['return-requests', 'due-returns', 'refunds', 'returns']);
});

test('a selected later group is revealed and Show fewer restores the Dashboard highlight', t => {
  const { root, find, w, navigations, click } = fixture(t);
  const chosen = [];
  const side = w.WorkspaceSidebar.enterSandbox(root, { onTask: key => chosen.push(key) });
  side.activate('dashboard');
  side.update({ entries: updates, active: 8, messageCount: 0 });
  const more = find('.ws-more');
  assert.equal(more.getAttribute('aria-expanded'), 'true');
  assert.equal(find('[data-ws-task="8"]').getAttribute('aria-current'), 'page');
  assert.ok(find('.ws-branch.ws-child-selected'));
  more.click();
  side.update({ entries: updates, active: 8, messageCount: 0 });
  assert.equal(more.getAttribute('aria-expanded'), 'false');
  assert.equal(find('.ws-branch.ws-child-selected'), null);
  click('[aria-label="View refund in Due Refunds"]');
  assert.deepEqual(chosen, [4]);
  assert.deepEqual(navigations, []);
});

test('the compact menu shows all groups and retains the independent count control', t => {
  const { root, find, toggle, update, navigations } = fixture(t, { compact: true });
  update({ entries: updates, messageCount: 0 });
  toggle.click();
  assert.equal(root.querySelectorAll('.ws-fly .ws-task').length, updates.length);
  assert.equal(find('.ws-fly .ws-more'), null);
  assert.equal(find('.ws-fly .ws-count').textContent, '21');
  find('.ws-fly .ws-peek').click();
  assert.equal(find('.ws-fly').hidden, true);
  assert.deepEqual(navigations, ['return-requests']);
});
