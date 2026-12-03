// The home server as a Cloudflare Worker (home 0.1): the routes are in routes.js; this file only hands the Worker's
// requests and its cron to them. See README.md for how she starts her own (nothing here is deployed by Modu).
import { handle, tick } from './routes.js';

export default {
  fetch(request, env){ return handle(request, env); },
  // the cron trigger in wrangler.toml: one wake round
  scheduled(event, env, ctx){ ctx.waitUntil(tick(env, { now: () => Number(event.scheduledTime) || Date.now() })); },
};
