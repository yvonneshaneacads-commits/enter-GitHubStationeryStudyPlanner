export function normaliseUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function displayHost(url: string): string {
  const normalised = normaliseUrl(url);
  if (!normalised) return url;
  try {
    return new URL(normalised).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
