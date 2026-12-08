import crypto from "crypto";

const SHARE_TOKEN_PREFIX = "whatkind-share-v1:";
const SIGNATURE_HEX_LENGTH = 32;

function getShareSecret(): string {
  return (
    process.env.RESPONDENT_SESSION_SECRET ||
    process.env.ADMIN_SECRET ||
    "dev-respondent-secret-change-in-prod"
  );
}

function signResponseId(responseId: string): string {
  return crypto
    .createHmac("sha256", getShareSecret())
    .update(`${SHARE_TOKEN_PREFIX}${responseId}`)
    .digest("hex")
    .slice(0, SIGNATURE_HEX_LENGTH);
}

/**
 * Mints a tamper-proof share token binding a specific Response row ID
 * to an HMAC-SHA256 signature without storing extra DB state.
 */
export function createShareToken(responseId: string): string {
  const sig = signResponseId(responseId);
  return `${responseId}.${sig}`;
}

/**
 * Verifies a share token in constant time and returns the underlying
 * Response ID, or null if malformed/forged.
 */
export function verifyShareToken(token: string): string | null {
  if (typeof token !== "string") return null;
  const trimmed = token.trim();
  const dotIdx = trimmed.indexOf(".");
  if (dotIdx <= 0) return null;

  const responseId = trimmed.slice(0, dotIdx);
  const providedSig = trimmed.slice(dotIdx + 1);
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(responseId)) return null;
  if (!/^[a-f0-9]{32}$/.test(providedSig)) return null;

  const expectedSig = signResponseId(responseId);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) return null;

  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  return responseId;
}
