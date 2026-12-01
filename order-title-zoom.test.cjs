const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

test('Orders title tooltip ignores compact widths and touch and closes on pinch', () => {
  const viewport = new EventTarget();
  viewport.scale = 1;
  const media = new EventTarget();
  media.matches = true;
  const handlers = new Map();
  const container = {
    addEventListener(name, callback) { handlers.set(name, callback); },
    removeEventListener() {},
    querySelectorAll() { return []; },
    contains() { return true; },
  };
  const elements = [];
  const bounds = { left: 20, right: 120, top: 200, bottom: 220, width: 100 };
  const makeElement = () => ({
    addEventListener() {}, append() {}, setAttribute() {}, removeAttribute() {}, remove() {},
    getBoundingClientRect() { return bounds; },
    style: { setProperty() {} }, dataset: {}, offsetWidth: 100, offsetHeight: 20,
    scrollHeight: 20, clientHeight: 20,
  });
  const document = {
    body: { append() {} },
    createElement() { const element = makeElement(); elements.push(element); return element; },
    addEventListener() {}, removeEventListener() {},
  };
  const window = new EventTarget();
  window.visualViewport = viewport;
  window.matchMedia = () => media;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'order-title-tooltip.js'), 'utf8'), {
    window, document, innerWidth: 1440, innerHeight: 800, clearTimeout, setTimeout,
  });
  const tooltip = window.OrderTitleTooltip.mount(container);
  const title = makeElement();
  title.dataset.fullTitle = 'Example product title';
  title.closest = selector => selector === '[data-full-title]' ? title : null;
  const over = pointerType => handlers.get('pointerover')({ target: title, pointerType });
  const [tip] = elements;
  over('mouse');
  assert.equal(tip.hidden, true);
  media.matches = false;
  over('touch');
  assert.equal(tip.hidden, true);
  over('mouse');
  assert.equal(tip.hidden, false);
  viewport.scale = 2;
  viewport.dispatchEvent(new Event('resize'));
  assert.equal(tip.hidden, true);
  over('mouse');
  assert.equal(tip.hidden, true);
  viewport.scale = 1;
  over('mouse');
  assert.equal(tip.hidden, false);
  media.matches = true;
  media.dispatchEvent(new Event('change'));
  assert.equal(tip.hidden, true);
  over('mouse');
  assert.equal(tip.hidden, true);
  tooltip.dispose();
});
