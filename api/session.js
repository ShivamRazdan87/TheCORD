import { isEditor, send } from './_lib.js';
export default async function handler(req, res) {
  return send(res, 200, { editor: isEditor(req) });
}
