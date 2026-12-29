// A single clock for the offer detail, its queue, and both sandbox data sources.
const SourcefyOfferClock = (() => {
  'use strict';
  const minute = 60000, hour = 60 * minute;
  const pad = n => String(n).padStart(2, '0');

  // The dashboard samples server time and the offer iframe draws the clock.
  // Their time origins differ. Use a shared monotonic timeline so an OS clock
  // adjustment between two syncs cannot extend or end an eBay offer.
  function now(clock = performance) {
    return Math.floor(clock.timeOrigin + clock.now());
  }

  function serverOffset(serverTime, observedAt = now()) {
    return Number.isFinite(serverTime) && serverTime > 0 ? serverTime - observedAt : 0;
  }

  function deadline(offer) {
    const expiry = typeof offer.expires === 'string' ? Date.parse(offer.expires) : NaN;
    return expiry - (Number.isFinite(offer.offset) ? offer.offset : 0);
  }

  // Clamp at the actual deadline. Rounding changes the label only, never the colour or eligibility.
  function state(end, now = Date.now(), status = 'Needs Response') {
    if (status !== 'Needs Response') {
      return { label: String(status || 'Unavailable'), tone: status === 'Expired' ? 'idle' : 'closed', active: false };
    }
    if (!Number.isFinite(end) || !Number.isFinite(now)) {
      return { label: 'Expiry Unavailable', tone: 'closed', active: false };
    }
    const ms = end - now;
    if (ms <= 0) return { label: 'Expired', tone: 'idle', active: false };
    const tone = ms <= 15 * minute ? 'last' : ms <= 2 * hour ? 'soon' : ms <= 6 * hour ? 'watch' : 'open';
    const minutes = Math.ceil(ms / minute), seconds = Math.ceil(ms / 1000);
    const label = tone === 'last'
      ? (seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${pad(seconds % 60)}s`)
      : (minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${pad(minutes % 60)}m`);
    return { label: `${label} left`, tone, active: true };
  }

  function markup(view, compact = false) {
    const label = view.label.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    return `<span class="sf-offer-clock" data-tone="${view.tone}"${compact ? ' data-compact' : ''} role="timer" aria-live="off"><span class="sf-clock-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path class="sf-clock-hands" d="M12 6.5V12l3.8 2.1"/><path class="sf-clock-stop" d="M8 12h8"/></svg></span><span class="sf-clock-label">${label}</span></span>`;
  }

  function paint(element, view) {
    if (element.dataset.tone !== view.tone) element.dataset.tone = view.tone;
    const label = element.querySelector('.sf-clock-label');
    if (label.textContent !== view.label) label.textContent = view.label;
  }
  return { state, markup, paint, now, serverOffset, deadline };
})();
if (typeof module === 'object' && module.exports) module.exports = SourcefyOfferClock;
