import crypto from 'node:crypto';
import { putImage, isEditor, send, readBody, writeAllowed } from './_lib.js';

function kind(b) {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (b.length > 8 && b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 12 && b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  if (b.length > 6 && /^GIF8[79]a/.test(b.slice(0, 6).toString())) return 'image/gif';
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!writeAllowed(req)) return send(res, 400, { error: 'Bad request' });
  if (!isEditor(req)) return send(res, 401, { error: 'Sign in required' });
  try {
    const b = (await readBody(req)) || {};
    const buf = Buffer.from(String(b.data || ''), 'base64');
    if (!buf.length) return send(res, 400, { error: 'No image' });
    if (buf.length > 3.5e6) return send(res, 413, { error: 'Image is too large (3.5 MB max)' });
    const type = kind(buf);
    if (!type) return send(res, 415, { error: 'Use a JPG, PNG, WebP or GIF image' });
    const id = crypto.randomBytes(16).toString('hex');
    await putImage(id, buf, type);
    return send(res, 200, { id });
  } catch (e) { return send(res, 500, { error: 'Upload failed: ' + (e.message || 'unknown') }); }
}
