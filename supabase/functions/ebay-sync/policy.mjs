// eBay Trading API 1331+. Never infer a violation from zero stock, an
// unavailable page, or a generic item error. All requests below are reads.
const array = value => value == null ? [] : Array.isArray(value) ? value : [value];
const validId = id => /^\d{1,24}$/.test(id);
const yes = value => value === true || value === 'true' || value === '1';
const violationCodes = new Set(['21920396', '21920397', '21920398']);

export function sellingHold(item) {
  const id = String(item?.ItemID || '');
  return validId(id) && (yes(item.SellingStatus?.ListingOnHold) || String(item.Title || '').trim() === id);
}

export function itemPolicy(id, reply) {
  const item = reply?.Item;
  if (item?.ItemID != null && String(item.ItemID) !== id) return 'unknown';
  if (array(reply?.Errors).some(e => violationCodes.has(String(e?.ErrorCode)))) return 'get_item';
  if (!item || String(item.ItemID) !== id || !['Success','Warning'].includes(reply.Ack)) return 'unknown';
  if (yes(item.SellingStatus?.ListingOnHold)) return 'get_item';
  // GetItem omits ListingOnHold when resolved. Only trust an intact, active,
  // matching seller response, never a missing field in a bulk catalog.
  if (reply.Ack !== 'Success' || item.SellingStatus?.ListingStatus !== 'Active' ||
      !String(item.Title || '').trim() || sellingHold(item) || /^\*+$/.test(item.Title) ||
      (yes(item.HideFromSearch) && item.ReasonHideFromSearch !== 'OutOfStock')) return 'unknown';
  const flag = item.SellingStatus?.ListingOnHold;
  if (flag == null) return 'active';
  return [false, 'false', '0'].includes(flag) ? 'explicit_clear' : 'unknown';
}

async function request(name, body, token, fetcher, parseXML) {
  const requestName = name + 'Request';
  const response = await fetcher('https://api.ebay.com/ws/api.dll', {
    method:'POST',
    headers:{
      'Content-Type':'text/xml', 'X-EBAY-API-IAF-TOKEN':token,
      'X-EBAY-API-CALL-NAME':name, 'X-EBAY-API-SITEID':'0',
      'X-EBAY-API-COMPATIBILITY-LEVEL':'1489'
    },
    body:'<?xml version="1.0" encoding="utf-8"?><' + requestName +
      ' xmlns="urn:ebay:apis:eBLBaseComponents">' + body + '</' + requestName + '>',
    signal:AbortSignal.timeout(7000)
  });
  if (!response.ok) return null;
  return parseXML(await response.text())?.[name + 'Response'];
}

async function recentHolds(job, end, token, fetcher, parseXML) {
  // eBay recommends a two-minute overlap and a two-minute processing buffer.
  const until = Date.parse(end) - 120000;
  const last = Date.parse(job.last_full_scan || job.last_success);
  const start = Math.max(until - 24*3600000, Math.min(until - 3600000, last - 600000 || 0));
  const reply = await request('GetSellerEvents',
    '<ModTimeFrom>' + new Date(start).toISOString() + '</ModTimeFrom><ModTimeTo>' +
    new Date(until).toISOString() + '</ModTimeTo><NewItemFilter>true</NewItemFilter>' +
    '<OutputSelector>ItemArray.Item.ItemID</OutputSelector><OutputSelector>ItemArray.Item.Title</OutputSelector>',
    token, fetcher, parseXML);
  if (!['Success','Warning'].includes(reply?.Ack)) return [];
  return array(reply.ItemArray?.Item)
    .filter(item => validId(item?.ItemID) && /^\*{17}$/.test(item.Title))
    .map(item => String(item.ItemID));
}

// Reuse the existing durable scan cursor. Limit calls per page and per
// full snapshot. A failed optional check cannot discard catalog inventory.
export async function checkPolicy(job, items, end, token, fetcher, parseXML) {
  const cursor = job.cursor?.policy;
  if (!cursor && !Array.isArray(job.policy_checks)) return null;
  const probes = {...cursor?.probes};
  const due = cursor?.due || job.policy_checks.filter(validId).slice(0,12);
  let remaining = cursor?.remaining ?? 12;
  const ids = new Set(due);
  for (const item of items) {
    const id = String(item?.ItemID || '');
    if (validId(id) && yes(item.HideFromSearch) && item.ReasonHideFromSearch !== 'OutOfStock' &&
        !(id in probes) && ids.size < 12) ids.add(id);
  }
  const batch = [...ids].slice(0, Math.min(3, remaining));
  const events = !cursor ? recentHolds(job,end,token,fetcher,parseXML).catch(() => []) : [];
  const checked = await Promise.all(batch.map(async id => {
    try {
      const reply = await request('GetItem','<ItemID>' + id + '</ItemID><DetailLevel>ReturnAll</DetailLevel>' +
        ['ItemID','Title','SellingStatus','HideFromSearch','ReasonHideFromSearch']
          .map(field => '<OutputSelector>Item.'+field+'</OutputSelector>').join(''),token,fetcher,parseXML);
      return [id, itemPolicy(id, reply)];
    } catch { return [id, 'unknown']; }
  }));
  for (const id of await events) probes[id]='seller_events';
  for (const [id,status] of checked) {
    if (probes[id] !== 'seller_events' || status === 'get_item') probes[id]=status;
  }
  return {probes, due:[...ids].slice(batch.length), remaining:remaining-batch.length};
}
