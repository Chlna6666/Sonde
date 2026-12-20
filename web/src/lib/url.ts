/**
 * Absolute http(s) URL without embedded credentials, or null. Anything else (javascript:,
 * data:, relative paths, user:pass@host) is never rendered as a link.
 */
export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** True for an empty value or a URL `safeHttpUrl` accepts, for optional link fields. */
export function isOptionalHttpUrl(value: string): boolean {
  return value.trim() === "" || safeHttpUrl(value) !== null;
}
