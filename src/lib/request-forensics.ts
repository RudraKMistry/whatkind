import type { NextRequest } from "next/server";
import type { ParsedDeviceInfo } from "@/types/dossier";

/**
 * Extracts coarse country/region headers provided by Vercel/Cloudflare edge proxies.
 * Zero external GeoIP network calls.
 */
export function extractGeoHeaders(request: NextRequest): {
  country: string | null;
  region: string | null;
} {
  const rawCountry =
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    request.headers.get("x-country-code") ||
    null;

  const rawRegion =
    request.headers.get("x-vercel-ip-country-region") ||
    request.headers.get("cf-region-code") ||
    request.headers.get("x-region-code") ||
    null;

  const country = rawCountry ? rawCountry.trim().slice(0, 16).toUpperCase() : null;
  const region = rawRegion ? rawRegion.trim().slice(0, 32) : null;

  return {
    country: country && country !== "XX" ? country : null,
    region: region || null,
  };
}

/**
 * Safely extracts and truncates the Accept-Language header (max 128 chars).
 */
export function extractAcceptLanguage(request: NextRequest): string | null {
  const header = request.headers.get("accept-language");
  if (!header) return null;
  const trimmed = header.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 128);
}

/**
 * Deterministic, zero-dependency User-Agent parser for admin forensics.
 */
export function parseUserAgent(ua: string | null | undefined): ParsedDeviceInfo {
  if (!ua || typeof ua !== "string" || !ua.trim()) {
    return {
      browser: "Unknown",
      browserVersion: null,
      os: "Unknown",
      osVersion: null,
      deviceType: "Unknown",
      raw: ua ?? null,
    };
  }

  const raw = ua.trim();
  const lower = raw.toLowerCase();

  // 1. Bot detection
  const botMatch = raw.match(
    /(bot|crawler|spider|slurp|curl|wget|python-requests|postman|insomnia|headlesschrome|lighthouse)/i
  );
  if (botMatch) {
    return {
      browser: botMatch[1],
      browserVersion: null,
      os: "Automated",
      osVersion: null,
      deviceType: "Bot",
      raw,
    };
  }

  // 2. Device Type
  let deviceType: ParsedDeviceInfo["deviceType"] = "Desktop";
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(raw)) {
    deviceType = "Tablet";
  } else if (/mobile|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(raw)) {
    deviceType = "Mobile";
  }

  // 3. OS & OS Version
  let os = "Unknown";
  let osVersion: string | null = null;

  if (/windows nt/i.test(raw)) {
    os = "Windows";
    const m = raw.match(/Windows NT (\d+\.\d+)/i);
    if (m) {
      osVersion = m[1] === "10.0" ? "10/11" : m[1];
    }
  } else if (/iphone os|cpu os|ipad/i.test(raw)) {
    os = "iOS";
    const m = raw.match(/(?:iPhone|CPU) OS (\d+[._]\d+(?:[._]\d+)?)/i);
    if (m) osVersion = m[1].replace(/_/g, ".");
  } else if (/mac os x/i.test(raw)) {
    os = "macOS";
    const m = raw.match(/Mac OS X (\d+[._]\d+(?:[._]\d+)?)/i);
    if (m) osVersion = m[1].replace(/_/g, ".");
  } else if (/android/i.test(raw)) {
    os = "Android";
    const m = raw.match(/Android (\d+(?:\.\d+)?)/i);
    if (m) osVersion = m[1];
  } else if (/cros/i.test(raw)) {
    os = "ChromeOS";
  } else if (/linux/i.test(raw)) {
    os = "Linux";
  }

  // 4. Browser & Browser Version (order matters: Edge/Opera/Samsung before Chrome/Safari)
  let browser = "Unknown";
  let browserVersion: string | null = null;

  const browserMatchers: Array<{ name: string; regex: RegExp }> = [
    { name: "Edge", regex: /Edg(?:A|iOS)?\/(\d+(?:\.\d+)?)/i },
    { name: "Opera", regex: /(?:OPR|Opera)\/(\d+(?:\.\d+)?)/i },
    { name: "Samsung Internet", regex: /SamsungBrowser\/(\d+(?:\.\d+)?)/i },
    { name: "Firefox", regex: /(?:Firefox|FxiOS)\/(\d+(?:\.\d+)?)/i },
    { name: "Chrome", regex: /(?:Chrome|CriOS)\/(\d+(?:\.\d+)?)/i },
    { name: "Safari", regex: /Version\/(\d+(?:\.\d+)?).*Safari/i },
  ];

  for (const matcher of browserMatchers) {
    const m = raw.match(matcher.regex);
    if (m) {
      browser = matcher.name;
      browserVersion = m[1] || null;
      break;
    }
  }

  if (browser === "Unknown" && lower.includes("safari")) {
    browser = "Safari";
  }

  return {
    browser,
    browserVersion,
    os,
    osVersion,
    deviceType,
    raw,
  };
}
