export const DEFAULT_LOCALTEST_ORIGIN = "http://localtest.me:3000";
export const DEFAULT_TIKFINITY_WS_URL = "ws://localtest.me:21213/";

/**
 * Resolves the base HTTP origin for copyable links, webhooks, and overlay URLs.
 * Automatically rewrites localhost / 127.0.0.1 / 0.0.0.0 to http://localtest.me:<port>
 * so TikFinity's localhost security filter never blocks local webhooks.
 */
export function getLocaltestOrigin(): string {
  if (typeof window === "undefined") {
    return DEFAULT_LOCALTEST_ORIGIN;
  }

  const { protocol, hostname, port } = window.location;
  const resolvedPort = port || (protocol === "https:" ? "" : "3000");
  const isLocalHost =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "0.0.0.0" ||
    hostname === "[::1]";

  if (isLocalHost) {
    return `http://localtest.me${resolvedPort ? `:${resolvedPort}` : ":3000"}`;
  }

  return `${protocol}//${hostname}${port ? `:${port}` : ""}`;
}

export function isOpenedViaLocalhost(): boolean {
  if (typeof window === "undefined") return false;
  const h = window.location.hostname;
  return h === "localhost" || h === "127.0.0.1" || h === "0.0.0.0";
}

export function buildOverlayUrl(options?: { audio?: boolean }): string {
  const base = getLocaltestOrigin();
  return options?.audio ? `${base}/overlay?audio=1` : `${base}/overlay`;
}

export function buildTikFinityWebhookUrls() {
  const base = `${getLocaltestOrigin()}/api/tiktok/event`;
  return {
    comment: `${base}?type=comment&uniqueId={uniqueId}&nickname={nickname}&comment={comment}&avatarUrl={profilePictureUrl}`,
    like: `${base}?type=like&uniqueId={uniqueId}&nickname={nickname}&likeCount={likeCount}&avatarUrl={profilePictureUrl}`,
    follow: `${base}?type=follow&uniqueId={uniqueId}&nickname={nickname}&avatarUrl={profilePictureUrl}`,
    gift: `${base}?type=gift&uniqueId={uniqueId}&nickname={nickname}&giftName={giftName}&repeatCount={repeatCount}&diamonds={diamonds}&avatarUrl={profilePictureUrl}`,
    universalPost: base,
  };
}
