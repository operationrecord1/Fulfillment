// All eBay reads are fixed here. A caller cannot specify URLs, filters or headers.
const stores = 'https://api.ebay.com/sell/stores/v1/store';
const subscriptions = 'https://api.ebay.com/sell/account/v1/subscription';
const finances = 'https://apiz.ebay.com/sell/finances/v1/';
// Finances OpenAPI gives /billing_activity its own server, unlike /transaction.
const billingActivity = 'https://api.ebay.com/sell/finances/v1/billing_activity';
const analytics = 'https://api.ebay.com/sell/analytics/v1/traffic_report';
const metrics = ['TOTAL_IMPRESSION_TOTAL', 'LISTING_VIEWS_TOTAL', 'TRANSACTION'];
const day = 86400000;

export class HubError extends Error {
  constructor(code, status = 502) {
    super(code);
    this.status = status;
  }
}

function dateStamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const n = Date.parse(value);
  return Number.isFinite(n) && new Date(n).toISOString().slice(0, 10) === value ? n : NaN;
}

export function readInput(body, now = Date.now()) {
  if (!body || typeof body !== 'object' ||
      !['store', 'profile', 'subscription', 'billing', 'traffic', 'funds', 'transactions', 'payouts', 'holds'].includes(body.action) ||
      typeof body.store_id !== 'string' ||
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.store_id)) {
    throw new HubError('invalid_request', 400);
  }
  const input = { action: body.action, store_id: body.store_id };
  if (body.action === 'billing') {
    const date = dateStamp(body.date);
    if (!Number.isFinite(date) || date < now - 119 * day || date > now) throw new HubError('invalid_range',400);
    return { ...input, date: body.date };
  }
  if (['store', 'subscription', 'profile', 'funds'].includes(body.action)) return input;
  const offset = body.offset ?? 0;
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000 || offset % 100) throw new HubError('invalid_range',400);
  if (body.action === 'holds') return {...input,offset};
  const start = dateStamp(body.from), end = dateStamp(body.to);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end ||
      end - start >= 90 * day || start < now - 729 * day || end > now) {
    throw new HubError('invalid_range', 400);
  }
  return { ...input, from: body.from, to: body.to, offset };
}

const text = (v, limit = 120) => typeof v === 'string' || typeof v === 'number'
  ? String(v).trim().slice(0, limit) : '';
const list = v => Array.isArray(v) ? v : [];
const amount = v => {
  if (!/^[A-Z]{3}$/.test(v?.currency) || !/^-?\d+(\.\d+)?$/.test(text(v?.value))) return null;
  return { currency: v.currency, value: text(v.value) };
};
const count = v => Number.isSafeInteger(v) && v >= 0 ? v : null;
function ebayUrl(value, logo = false) {
  try {
    const url = new URL(value);
    const valid = logo ? /(^|\.)ebayimg\.com$/i : /(^|\.)ebay\.com$/i;
    if (!valid.test(url.hostname) || !['http:', 'https:'].includes(url.protocol) ||
        url.username || url.password || url.port) return '';
    return 'https://' + url.hostname + url.pathname;
  } catch { return ''; }
}

function categories(nodes, depth = 0) {
  if (depth > 4) return [];
  return list(nodes).map(node => ({
    name: text(node?.categoryName), id: text(node?.categoryId),
    children: categories(node?.childrenCategories, depth + 1)
  })).filter(node => node.name);
}

async function get(url, token, fetcher) {
  const response = await fetcher(url, {
    method: 'GET', redirect: 'error', signal: AbortSignal.timeout(16000),
    headers: { Authorization: 'Bearer ' + token, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US', Accept: 'application/json' }
  });
  if (response.status === 204) return null;
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.errors?.length) {
    // Only numerical status codes are safe in diagnostics. Never log a date,
    // an upstream message, the request URL, or a seller's billing payload.
    if (url.startsWith(billingActivity + '?')) {
      const code = text(body?.errors?.[0]?.errorId);
      console.warn('Store billing check', response.status, /^\d{1,9}$/.test(code) ? code : 'unknown');
    }
    if (body?.errors?.some(e => String(e.errorId) === '225002')) throw new HubError('no_subscription');
    if (response.status === 401 || response.status === 403) throw new HubError('ebay_access');
    if (response.status === 429) throw new HubError('rate_limit', 429);
    throw new HubError('ebay_unavailable');
  }
  if (!body || typeof body !== 'object') throw new HubError('invalid_response');
  return body;
}

function trafficReport(data) {
  if (!Array.isArray(data?.records) || !Array.isArray(data?.header?.metrics)) {
    throw new HubError('invalid_response');
  }
  const positions = metrics.map(key => data.header.metrics.findIndex(m => m.key === key));
  const rows = data.records.map(record => {
    const stamp = text(record?.dimensionValues?.[0]?.value);
    const date = stamp.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3').slice(0, 10);
    if (!Number.isFinite(dateStamp(date))) throw new HubError('invalid_response');
    const [impressions, views, transactions] = positions.map(index => {
      const metric = record.metricValues?.[index];
      if (metric?.applicable === false || !/^\d+$/.test(text(metric?.value))) return null;
      return count(Number(metric.value));
    });
    return { date, impressions, views, transactions };
  });
  return { rows: rows.sort((a,b) => b.date.localeCompare(a.date)), updated: text(data.lastUpdatedDate) };
}

function paymentPage(data, payouts, offset) {
  if (data === null) return { rows: [], total: 0, next: null };
  const items = payouts ? data.payouts : data.transactions;
  if (!Array.isArray(items) && data.total !== 0) throw new HubError('invalid_response');
  // Never return bank references, instruments, buyer data or unfiltered response objects.
  const rows = list(items).map(item => payouts ? {
    id: text(item.payoutId), date: text(item.payoutDate || item.lastAttemptedPayoutDate),
    status: text(item.payoutStatus), amount: amount(item.amount), count: count(item.transactionCount),
    lastAttempt: text(item.lastAttemptedPayoutDate),
    note: text(item.payoutStatusDescription, 300)
  } : {
    id: text(item.transactionId), date: text(item.transactionDate), type: text(item.transactionType),
    order: text(item.orderId), status: text(item.transactionStatus), amount: amount(item.amount),
    note: item.transactionStatus === 'FUNDS_ON_HOLD' ? text(item.transactionMemo, 300) : '',
    entry: text(item.bookingEntry), fee: amount(item.totalFeeAmount), payout: text(item.payoutId)
  });
  const total = count(data.total);
  const more = total === null ? !!data.next : offset + rows.length < total;
  if (more && rows.length !== 100) throw new HubError('incomplete_page');
  return { rows, total, next: more ? offset + rows.length : null };
}

function usSubscription(account) {
  if (account !== null && !Array.isArray(account?.subscriptions)) throw new HubError('invalid_response');
  const plan = list(account?.subscriptions).find(p => p?.subscriptionType === 'STORE_PLAN' && p.marketplaceId === 'EBAY_US');
  if (!plan) return { subscribed: false, plan: null };
  if (!plan.subscriptionLevel) throw new HubError('invalid_response');
  return { subscribed: true, plan: {
    level:text(plan.subscriptionLevel,50), unit:text(plan.term?.unit,16), duration:count(plan.term?.value)
  } };
}

// Only return explicitly named Store fees. The transaction feed sometimes reports
// OTHER_FEES for these charges. A matching amount alone cannot identify a fee.
function billingLines(data, date) {
  if (data === null) return { rows: [], partial: false };
  if (!Array.isArray(data.billingActivities) && data.total !== 0 && data.count !== 0) {
    console.warn('Store billing check unexpected response');
    throw new HubError('invalid_response');
  }
  const rows = [];
  for (const line of list(data.billingActivities)) {
    const key = text(line?.feeType).toLowerCase().replace(/[^a-z]/g, '');
    const description = text(line?.feeTypeDescription).toLowerCase().replace(/[^a-z]+/g,' ').trim();
    const type = /stores?subscription|subscription(?:fee)?(?:ebay)?stores?/.test(key) ||
      /\bstores? (?:premium |basic |starter |anchor |enterprise )?subscription\b/.test(description) ||
      /\bsubscription (?:fee )?(?:for )?(?:ebay )?(?:premium |basic |starter |anchor |enterprise )?stores?\b/.test(description) ||
      /^(?:ebay )?(?:premium|basic|starter|anchor|enterprise) store(?: billed at (?:monthly|yearly) rate| monthly fee| yearly fee)?$/.test(description);
    if (!type) continue;
    const value = amount(line.amount);
    const at = text(line.billingTransactionDate);
    const entry = line.bookingEntry;
    if (!value || !['DEBIT','CREDIT'].includes(entry) || !at.startsWith(date+'T') || !Number.isFinite(Date.parse(at))) continue;
    const termination = key.includes('termination') || /termination/.test(description);
    rows.push({ at, entry, ...value, kind: termination?'STORE_SUBSCRIPTION_EARLY_TERMINATION_FEE':'EBAY_STORE_SUBSCRIPTION_FEE' });
  }
  return { rows, partial: !!data.next || data.total > list(data.billingActivities).length };
}

export async function readHub(input, token, fetcher = fetch) {
  const read = url => get(url, token, fetcher);
  switch (input.action) {
    case 'subscription':
      return usSubscription(await read(subscriptions));
    case 'billing': {
      // One bounded day, only when the user asks for billing details. Do not scan
      // a seller's transaction history or forward any item or account identifiers.
      const end = new Date(Math.min(Date.now(),dateStamp(input.date)+day-1)).toISOString();
      const filter = 'transactionDate:['+input.date+'T00:00:00.000Z..'+end+']';
      const params = new URLSearchParams({ limit:'200',filter });
      return billingLines(await read(billingActivity + '?' + params), input.date);
    }
    case 'profile':
    case 'store': {
      const [info, tree, account] = await Promise.allSettled([
        read(stores), read(stores + '/categories'), input.action === 'store' ? read(subscriptions) : null
      ]);
      if (info.status === 'rejected' && info.reason?.message === 'no_subscription') {
        return { subscribed: false, store: null, categories: [] };
      }
      if (info.status === 'rejected' && tree.status === 'rejected') throw info.reason;
      const s = info.value;
      const subscription = Array.isArray(account.value?.subscriptions) ? usSubscription(account.value) : null;
      return {
        subscribed: true,
        plan: subscription?.plan ?? null,
        store: s ? { name: text(s.name), description: text(s.description, 4000), url: ebayUrl(s.url),
          logo: ebayUrl(s.logo?.url, true), opened: text(s.lastOpenedTime) } : null,
        categories: tree.status === 'fulfilled' ? categories(tree.value?.storeCategories) : null
      };
    }
    case 'traffic': {
      const dates = [input.from, input.to].map(s => s.replaceAll('-', '')).join('..');
      const params = new URLSearchParams({
        dimension: 'DAY', filter: 'marketplace_ids:{EBAY_US},date_range:[' + dates + ']',
        metric: metrics.join(',')
      });
      return trafficReport(await read(analytics + '?' + params));
    }
    case 'funds': {
      const funds = await read(finances + 'seller_funds_summary');
      return { total: amount(funds?.totalFunds), available: amount(funds?.availableFunds),
        processing: amount(funds?.processingFunds), held: amount(funds?.fundsOnHold) };
    }
    case 'holds': {
      // A sale may be held before it has a payout ID. Ask for held sales across dates only on demand.
      const offset = input.offset ?? 0;
      const params = new URLSearchParams({limit:'100',offset:String(offset),filter:'transactionStatus:{FUNDS_ON_HOLD}'});
      const result = paymentPage(await read(finances + 'transaction?' + params),false,offset);
      if (result.rows.some(r => r.status !== 'FUNDS_ON_HOLD')) throw new HubError('invalid_response');
      return result;
    }
    case 'transactions':
    case 'payouts': {
      const kind = input.action === 'payouts' ? 'payout' : 'transaction';
      const offset = input.offset ?? 0;
      const params = new URLSearchParams({ limit: '100', offset: String(offset),
        filter: kind + 'Date:[' + input.from + 'T00:00:00.000Z..' + input.to + 'T23:59:59.999Z]' });
      return paymentPage(await read(finances + kind + '?' + params), kind === 'payout', offset);
    }
    default: throw new HubError('invalid_request', 400);
  }
}
