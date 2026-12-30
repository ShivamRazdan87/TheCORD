import { readCollection, updateCollection, isEditor, send, readBody, writeAllowed, COLLECTIONS, idOk } from './_lib.js';

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET') {
      const c = url.searchParams.get('collection');
      if (!COLLECTIONS.includes(c)) return send(res, 400, { error: 'Unknown collection' });
      if (c === 'drafts' && !isEditor(req)) return send(res, 401, { error: 'Sign in required' });
      const { map } = await readCollection(c);
      return send(res, 200, { rows: Object.keys(map).map((id) => ({ id, data: map[id] })) });
    }
    if (req.method === 'PUT' || req.method === 'DELETE') {
      if (!writeAllowed(req)) return send(res, 400, { error: 'Bad request' });
      if (!isEditor(req)) return send(res, 401, { error: 'Sign in required' });
      const b = (await readBody(req)) || {};
      const { collection: c, id } = b;
      if (!COLLECTIONS.includes(c) || !idOk(c, id)) return send(res, 400, { error: 'Bad collection or id' });
      if (req.method === 'PUT') {
        const d = b.data;
        if (!d || typeof d !== 'object' || Array.isArray(d)) return send(res, 400, { error: 'Bad data' });
        if (JSON.stringify(d).length > 400000) return send(res, 413, { error: 'Too large' });
        await updateCollection(c, (m) => { m[id] = d; return m; });
      } else {
        await updateCollection(c, (m) => { delete m[id]; return m; });
      }
      return send(res, 200, { ok: true });
    }
    return send(res, 405, { error: 'Method not allowed' });
  } catch (e) { return send(res, 500, { error: 'Storage error: ' + (e.message || 'unknown') }); }
}
