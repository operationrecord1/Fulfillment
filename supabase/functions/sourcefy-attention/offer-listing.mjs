// Both eBay adapters read these from GetItem. GetBestOffers.Quantity is
// the buyer's requested quantity, not the number the seller has left.
const scalar = value => value?.['#text'] ?? value;
function units(value) {
  const raw = scalar(value);
  return /^\d+$/.test(String(raw)) && Number.isSafeInteger(Number(raw)) ? Number(raw) : null;
}

export function listingFacts(item) {
  const total = units(item?.Quantity);
  const sold = units(item?.SellingStatus?.QuantitySold);
  const start = scalar(item?.ListingDetails?.StartTime);
  return {
    listedAt: typeof start === 'string' && Number.isFinite(Date.parse(start))
      ? new Date(start).toISOString() : null,
    available: total != null && sold != null && total >= sold ? total - sold : null
  };
}
