import { withSiteCors } from './site-origin.mjs';
import { HubError, readHub, readInput } from './provider.mjs';

const headers = {
  'Access-Control-Allow-Origin': 'https://sourcefy.site',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'private, no-store'
};
const reply = (body, status = 200) => Response.json(body, { status, headers });

export function makeHandler(base, key, fetcher = fetch) {
  async function rpc(name, body) {
    const r = await fetcher(base + '/rest/v1/rpc/' + name, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!r.ok) {
      if (body.action === 'context' && r.status < 500) throw new HubError('store_unavailable', 403);
      throw new HubError('connection_unavailable', 503);
    }
    return r.json();
  }
  return withSiteCors(async request => {
    if (request.method === 'OPTIONS') return new Response('ok', { headers });
    if (request.method !== 'POST') return reply({ error: 'method' }, 405);
    try {
      const auth = request.headers.get('Authorization') || '';
      if (!/^Bearer \S+$/i.test(auth)) throw new HubError('sign_in', 401);
      const input = readInput(await request.json().catch(() => null));
      const validated = await fetcher(base + '/auth/v1/user', {
        headers: { apikey: key, Authorization: auth }, redirect: 'error', signal: AbortSignal.timeout(12000)
      });
      if (!validated.ok) throw new HubError('sign_in', 401);
      const user = await validated.json();
      if (!user?.id || user.is_anonymous) throw new HubError('sign_in', 401);
      // The existing worker checks active staff membership and store ownership server-side.
      const identity = { actor: user.id, store_id: input.store_id };
      const worker = (action, values = {}) => rpc('listing_builder_worker', {
        action, payload: { ...values, ...identity }
      });
      const context = await worker('context');
      if (context?.store_id !== input.store_id || !context.tokens?.access_token) {
        throw new HubError('store_unavailable', 403);
      }
      let token = context.tokens.access_token;
      if (Date.parse(context.access_expires_at) <= Date.now() + 60000) {
        const config = await rpc('ebay_connection_worker', { action: 'credentials', payload: {} });
        const r = await fetcher('https://api.ebay.com/identity/v1/oauth2/token', {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
          headers: {
            Authorization: 'Basic ' + btoa(config.ebay_client_id + ':' + config.ebay_client_secret),
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: context.tokens.refresh_token })
        });
        const fresh = await r.json();
        if (!r.ok || !fresh.access_token || !Number.isFinite(fresh.expires_in) || fresh.expires_in <= 0) {
          throw new HubError('ebay_access');
        }
        token = fresh.access_token;
        await worker('token', { tokens: { access_token: token, expires_in: fresh.expires_in } });
      }
      const data = await readHub(input, token, fetcher);
      return reply({ ...data, asOf: new Date().toISOString() });
    } catch (error) {
      return error instanceof HubError ? reply({ error: error.message }, error.status)
        : reply({ error: 'connection_unavailable' }, 503);
    }
  });
}
