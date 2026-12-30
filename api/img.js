import { getImage, send } from './_lib.js';
export default async function handler(req, res) {
  try {
    const id = new URL(req.url, 'http://x').searchParams.get('id') || '';
    if (!/^[a-f0-9]{32}$/.test(id)) return send(res, 400, { error: 'Bad id' });
    const img = await getImage(id);
    if (!img) return send(res, 404, { error: 'Not found' });
    res.statusCode = 200;
    res.setHeader('Content-Type', img.type || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.end(img.buf);
  } catch (e) { send(res, 500, { error: 'Could not load image' }); }
}
