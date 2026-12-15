// Exact owned origins during the Sourcefy domain migration. No wildcard access.
const siteOrigins = new Set(['https://sourcefy.site', 'https://www.sourcefy.site', 'https://fulfilment.site', 'https://www.fulfilment.site']);
export function isSiteOrigin(origin) { return siteOrigins.has(origin); }
export function withSiteCors(handler) {
  return async (request) => {
    const response = await handler(request);
    const headers = new Headers(response.headers);
    if (headers.has('Access-Control-Allow-Origin')) {
      const origin = request.headers.get('Origin');
      headers.set('Access-Control-Allow-Origin', isSiteOrigin(origin) ? origin : 'https://sourcefy.site');
      const vary = headers.get('Vary');
      if (!vary || !vary.split(',').some(value => value.trim().toLowerCase() === 'origin')) headers.set('Vary', vary ? vary + ', Origin' : 'Origin');
    }
    return new Response(response.body, {status: response.status, statusText: response.statusText, headers});
  };
}
