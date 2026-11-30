import type {} from './protocol';

/** The native host is authoritative. This utility only manages the WebView message transport. */
type Host = NonNullable<NonNullable<Window['chrome']>['webview']>;
export function subscribeWebViewMessage(listener: (event: MessageEvent) => void,
    host: Host | undefined = window.chrome?.webview): () => void {
  host?.addEventListener('message', listener);
  return () => host?.removeEventListener('message', listener);
}

/** Preserve existing V1 command names, revision checks, request IDs and intent fields. */
export function sendVersionedIntent(type: string, session: string, revision: number, intent: object): string {
  const requestId = crypto.randomUUID();
  window.chrome?.webview?.postMessage({
    type, version: 1, session, expectedRevision: revision, requestId, ...intent,
  });
  return requestId;
}
