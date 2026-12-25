// EdgeOne Pages Edge Function: POST/GET /api/intel/sync
import { buildEdgeIntelPayload, jsonResponse, onRequestOptions } from '../intel.js';

export { onRequestOptions };

export async function onRequestPost(context) {
  try {
    const payload = await buildEdgeIntelPayload(context.request?.url);
    return jsonResponse(payload, 200, 'no-store');
  } catch (err) {
    return jsonResponse({ error: String(err?.message || err) }, 500);
  }
}

export async function onRequestGet(context) {
  try {
    const payload = await buildEdgeIntelPayload(context.request?.url);
    return jsonResponse(payload, 200, 'no-store');
  } catch (err) {
    return jsonResponse({ error: String(err?.message || err) }, 500);
  }
}
