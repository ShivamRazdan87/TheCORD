import { checkLogin, sessionCookie, send, readBody, writeAllowed, sleep } from './_lib.js';
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!writeAllowed(req)) return send(res, 400, { error: 'Bad request' });
  try {
    const b = (await readBody(req)) || {};
    if (checkLogin(b.email, b.password)) return send(res, 200, { editor: true }, { 'Set-Cookie': sessionCookie() });
    await sleep(900);
    return send(res, 401, { error: 'Wrong email or password' });
  } catch (e) { return send(res, 500, { error: 'The admin is not set up yet. ' + (e.message || '') }); }
}
