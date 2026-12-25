import { buildLiveIntelPayload } from '../intel.js';

export default async function handler(_req, res) {
  try {
    const payload = await buildLiveIntelPayload(true);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(200).json(payload);
  } catch (err) {
    res.status(500).json({ error: String(err?.message || err) });
  }
}
