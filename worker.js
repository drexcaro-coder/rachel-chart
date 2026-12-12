/* RACHEL CHART — Cloudflare Worker: serves the app (static assets in ./public) and the /api data routes */
import { handleApi } from './api.js';
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return handleApi(request, env, ctx);
    return env.ASSETS.fetch(request);
  }
};
