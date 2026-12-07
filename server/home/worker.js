

import { handle, tick } from './routes.js';

export default {
  fetch(request, env){ return handle(request, env); },
  
  scheduled(event, env, ctx){ ctx.waitUntil(tick(env, { now: () => Number(event.scheduledTime) || Date.now() })); },
};
