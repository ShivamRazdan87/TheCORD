// Shared helpers: storage (Vercel Blob, private), login cookie, request checks.
import crypto from 'node:crypto';
import SEED from './_seed.json' with { type: 'json' };

/* ---------- storage ---------- */
const mem = new Map(); // local development only (CORD_STORE=memory)
const useMem = () => process.env.CORD_STORE === 'memory';

async function blob() { return import('@vercel/blob'); }

async function readText(pathname) {
  if (useMem()) { const v = mem.get(pathname); return v ? { text: v.body.toString('utf8'), etag: v.etag } : null; }
  const { get } = await blob();
  const r = await get(pathname, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) return null;
  return { text: await new Response(r.stream).text(), etag: r.blob.etag };
}

async function writeBuf(pathname, buf, contentType, etag) {
  if (useMem()) {
    const cur = mem.get(pathname);
    if (etag && cur && cur.etag !== etag) { const e = new Error('Precondition failed'); e.name = 'BlobPreconditionFailedError'; throw e; }
    mem.set(pathname, { body: buf, type: contentType, etag: crypto.randomBytes(6).toString('hex') });
    return;
  }
  const { put } = await blob();
  const opts = { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType };
  if (etag) opts.ifMatch = etag;
  await put(pathname, buf, opts);
}

export async function readCollection(c) {
  const r = await readText('docs/' + c + '.json');
  // First run: show the starter blogs until the owner changes anything.
  if (!r) return { map: c === 'posts' ? JSON.parse(JSON.stringify(SEED)) : {}, etag: null };
  try { return { map: JSON.parse(r.text) || {}, etag: r.etag }; } catch { return { map: {}, etag: r.etag }; }
}

// Read-modify-write with a retry if two saves collide.
export async function updateCollection(c, fn) {
  for (let i = 0; i < 4; i++) {
    const { map, etag } = await readCollection(c);
    const next = fn(map);
    try { await writeBuf('docs/' + c + '.json', Buffer.from(JSON.stringify(next)), 'application/json', etag); return; }
    catch (e) { if (!/Precondition/i.test(e && e.name || '') || i === 3) throw e; }
  }
}

export async function putImage(id, buf, type) { await writeBuf('img/' + id, buf, type, null); }

export async function getImage(id) {
  if (useMem()) { const v = mem.get('img/' + id); return v ? { buf: v.body, type: v.type } : null; }
  const { get } = await blob();
  const r = await get('img/' + id, { access: 'private' });
  if (!r || r.statusCode !== 200) return null;
  return { buf: Buffer.from(await new Response(r.stream).arrayBuffer()), type: r.blob.contentType };
}

/* ---------- login cookie ---------- */
const COOKIE = 'cord_session';
const DAYS = 7;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 24) return s;
  // No SESSION_SECRET set: derive one from the private storage token (never sent to the browser).
  const t = process.env.BLOB_READ_WRITE_TOKEN;
  if (!t) throw new Error('Storage is not connected yet (BLOB_READ_WRITE_TOKEN is missing).');
  return crypto.createHash('sha256').update('cord-session:' + t).digest('hex');
}
const sign = (v) => crypto.createHmac('sha256', secret()).update(v).digest('base64url');

function safeEqual(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

export function checkLogin(email, password) {
  const e = process.env.ADMIN_EMAIL, p = process.env.ADMIN_PASSWORD;
  if (!e || !p) throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are not set.');
  const okE = safeEqual(String(email || '').trim().toLowerCase(), e.trim().toLowerCase());
  const okP = safeEqual(password || '', p);
  return okE && okP;
}

export function sessionCookie() {
  const exp = String(Date.now() + DAYS * 864e5);
  const secure = process.env.CORD_INSECURE_COOKIE === '1' ? '' : '; Secure';
  return `${COOKIE}=${exp}.${sign(exp)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${DAYS * 86400}${secure}`;
}
export const clearCookie = () => `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`;

export function isEditor(req) {
  try {
    const m = /(?:^|;\s*)cord_session=([^;]+)/.exec(req.headers.cookie || '');
    if (!m) return false;
    const [exp, sig] = m[1].split('.');
    if (!exp || !sig || Number(exp) < Date.now()) return false;
    return safeEqual(sig, sign(exp));
  } catch { return false; }
}

/* ---------- request helpers ---------- */
export function send(res, status, obj, extra = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const k in extra) res.setHeader(k, extra[k]);
  res.end(JSON.stringify(obj));
}

export async function readBody(req) {
  if (req.body !== undefined && req.body !== null && req.body !== '') {
    if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return null; } }
    if (Buffer.isBuffer(req.body)) { try { return JSON.parse(req.body.toString('utf8')); } catch { return null; } }
    return req.body;
  }
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > 6e6) return null; chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return null; }
}

// Writes must be JSON requests from this same site.
export function writeAllowed(req) {
  if (!/^application\/json/i.test(req.headers['content-type'] || '')) return false;
  const o = req.headers.origin;
  if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch { return false; }
}

export const COLLECTIONS = ['posts', 'drafts', 'site'];
export const idOk = (c, id) => c === 'site' ? id === 'content' : /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id || '') && id.length <= 90;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
