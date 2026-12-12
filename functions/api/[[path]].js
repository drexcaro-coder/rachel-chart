/* Cloudflare Pages Functions entry (only used if you deploy with Pages instead of Workers) */
import { handleApi } from '../../api.js';
export const onRequest = ctx => handleApi(ctx.request, ctx.env, ctx);
