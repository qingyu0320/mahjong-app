import { edgeHandle } from '../../lib/feishu.mjs';

export async function onRequest(context) {
  return edgeHandle('save', context.request, context.env);
}
