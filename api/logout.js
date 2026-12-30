import { clearCookie, send } from './_lib.js';
export default async function handler(req, res) {
  return send(res, 200, { ok: true }, { 'Set-Cookie': clearCookie() });
}
