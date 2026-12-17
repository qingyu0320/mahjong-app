import { handleData } from '../lib/feishu.mjs';

export default function handler(req, res) {
  return handleData(req, res);
}
