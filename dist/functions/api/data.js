import { edgeHandle } from '../../lib/feishu.mjs';

export async function onRequest(context) {
  return edgeHandle('data', context.request, context.env);
}
