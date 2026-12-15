/** IndexNow key file and submit payload. The key lives in INDEXNOW_KEY and is never hard-coded. */

export function indexNowKey(value = process.env.INDEXNOW_KEY) {
  const key = value?.trim() ?? "";
  if (!/^[a-zA-Z0-9-]{8,128}$/.test(key)) return "";
  return key;
}

/** Plain-text body of /{key}.txt. Empty when the env var is unset or the path does not match. */
export function indexNowKeyBody(requested: string | null | undefined, configured = process.env.INDEXNOW_KEY) {
  const key = indexNowKey(configured);
  if (!key || !requested || requested !== key) return "";
  return key;
}

export function indexNowPayload(host: string, key: string, urls: readonly string[]) {
  return {
    host,
    key,
    keyLocation: `https://${host}/${key}.txt`,
    urlList: [...urls],
  };
}
