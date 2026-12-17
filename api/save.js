import { handleSave } from '../lib/feishu.mjs';

export default function handler(req, res) {
  return handleSave(req, res);
}
