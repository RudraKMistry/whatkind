import assert from "node:assert/strict";
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";
import { computeTermsChecksum } from "../src/lib/terms-server.ts";
import {
  DEFAULT_TC_VERSION,
  DEFAULT_TERMS_AND_CONDITIONS,
  CANONICAL_TC_CHECKSUM,
} from "../src/lib/terms.ts";
import { checkRateLimit } from "../src/lib/rate-limit.ts";
import {
  AcceptTermsSchema,
  RegisterAccountSchema,
  SurveySubmissionSchema,
} from "../src/lib/schema.ts";

const prisma = new PrismaClient();

function hashTestSecret(value) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(value, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function runPhase2Tests() {
  console.log("=== RUNNING PHASE 2 END-TO-END INTEGRATION TESTS ===");

  const campaignSlug = "integration-test-campaign";
  const testEmail = `integration.test.${Date.now()}@example.org`;
  let createdProfileId = null;
  let createdResponseId = null;

  try {
    // 1. Test Terms & Conditions Version & Hash Determinism
    assert.strictEqual(DEFAULT_TC_VERSION, "2.1.0", "DEFAULT_TC_VERSION must be 2.1.0");
    const hash = computeTermsChecksum(DEFAULT_TERMS_AND_CONDITIONS);
    console.log("Test 1 - T&C SHA-256 Checksum Computed:", hash.substring(0, 16) + "...");
    if (hash !== CANONICAL_TC_CHECKSUM) {
      throw new Error("Canonical checksum mismatch!");
    }
    console.log("Test 1 - Checksum Integrity: PASSED");

    // 2. Test Rate Limiter Guard
    const testIp = "192.168.1.100";
    let allowedCount = 0;
    for (let i = 0; i < 12; i++) {
      const rl = checkRateLimit(testIp, 10, 60000);
      if (rl.allowed) allowedCount++;
    }
    console.log(`Test 2 - Rate Limiting: ${allowedCount} allowed out of 12 requests.`);
    if (allowedCount !== 10) {
      throw new Error(`Rate limit expected exactly 10 allowed, got ${allowedCount}`);
    }
    console.log("Test 2 - Rate Limiting Guard: PASSED");

    // 3. Test TOS-Free SurveySubmissionSchema + Profile-Based ConsentLog Transaction
    const answers = {
      q1: 5,
      q2: 4,
      q3: "choice_a",
    };
    const completionSec = 112;
    const tosFreePayload = {
      campaignSlug,
      answers,
      completionSec,
    };

    const validation = SurveySubmissionSchema.safeParse(tosFreePayload);
    if (!validation.success) {
      throw new Error("Validation failed for valid TOS-free payload!");
    }

    const clientIp = "127.0.0.1";
    const ipHash = crypto.createHash("sha256").update(clientIp).digest("hex");
    const tosAgreedAt = new Date();

    const profile = await prisma.respondentProfile.create({
      data: {
        profileToken: crypto.randomUUID(),
        firstName: "Evelyn",
        middleName: "Claire",
        lastName: "Reed",
        fullName: "Evelyn Claire Reed",
        email: testEmail,
        birthDate: "1990-05-14",
        gender: "Female",
        notes: "Integration test profile",
        passwordHash: hashTestSecret("IntegrationPass123"),
        recoveryCodeHash: hashTestSecret("REC-TEST-9999"),
        tosAccepted: true,
        tosVersion: DEFAULT_TC_VERSION,
        tosChecksum: CANONICAL_TC_CHECKSUM,
        tosIpHash: ipHash,
        tosUserAgent: "IntegrationTestAgent/1.0",
        tosAgreedAt,
      },
    });
    createdProfileId = profile.id;

    let campaign = await prisma.campaign.findUnique({ where: { slug: campaignSlug } });
    if (!campaign) {
      campaign = await prisma.campaign.create({
        data: {
          slug: campaignSlug,
          title: "Integration Test Research Campaign",
          description: "Automated verification campaign.",
          isActive: true,
          tcVersion: DEFAULT_TC_VERSION,
          tcContent: DEFAULT_TERMS_AND_CONDITIONS,
          schemaJson: "{}",
        },
      });
    }

    const respondentRef = "RESP-TEST-" + crypto.randomBytes(3).toString("hex").toUpperCase();

    const result = await prisma.$transaction(async (tx) => {
      const resp = await tx.response.create({
        data: {
          campaignId: campaign.id,
          profileId: profile.id,
          answersJson: JSON.stringify(answers),
          respondentRef,
          completionSec,
        },
      });

      const consentLog = await tx.consentLog.create({
        data: {
          campaignId: campaign.id,
          responseId: resp.id,
          tcVersion: profile.tosVersion,
          tcChecksum: CANONICAL_TC_CHECKSUM,
          ipHash,
          userAgent: "IntegrationTestAgent/1.0",
          agreedAt: profile.tosAgreedAt,
        },
      });

      return { resp, consentLog };
    });
    createdResponseId = result.resp.id;

    console.log("Test 3 - Response Persisted with ID:", result.resp.id);
    console.log("Test 3 - Consent Log Persisted with ID:", result.consentLog.id);
    console.log("Test 3 - Reference ID Generated:", result.resp.respondentRef);

    const verified = await prisma.response.findUnique({
      where: { id: result.resp.id },
      include: { consent: true, campaign: true, profile: true },
    });

    if (!verified || !verified.consent || !verified.profile) {
      throw new Error("Failed to query persisted response with linked consent log and profile!");
    }
    if (verified.consent.tcVersion !== DEFAULT_TC_VERSION) {
      throw new Error(`Expected ConsentLog tcVersion ${DEFAULT_TC_VERSION}, got ${verified.consent.tcVersion}`);
    }
    if (verified.consent.tcChecksum !== CANONICAL_TC_CHECKSUM) {
      throw new Error("Consent log checksum does not match canonical terms hash!");
    }
    if (verified.profile.email !== testEmail) {
      throw new Error("Linked RespondentProfile email mismatch!");
    }

    console.log("Test 3 - Atomic Transaction & Profile-Based Consent Integrity: PASSED");

    // 4. Test Upfront Consent Rejection Gates
    const unconsentedRegister = RegisterAccountSchema.safeParse({
      firstName: "Evelyn",
      middleName: "Claire",
      lastName: "Reed",
      email: "reject@example.org",
      birthDate: "1990-05-14",
      gender: "Female",
      password: "Password123",
      confirmPassword: "Password123",
      tosAccepted: false,
      tcVersion: DEFAULT_TC_VERSION,
      tcChecksum: CANONICAL_TC_CHECKSUM,
    });
    const unconsentedTerms = AcceptTermsSchema.safeParse({
      agreed: false,
      tcVersion: DEFAULT_TC_VERSION,
      tcChecksum: CANONICAL_TC_CHECKSUM,
    });
    if (unconsentedRegister.success || unconsentedTerms.success) {
      throw new Error("Unconsented upfront registration or terms update should have been rejected!");
    }
    console.log("Test 4 - Upfront Unconsented Rejection Gate: PASSED (Strictly Rejected)");

    console.log(">>> ALL PHASE 2 GATES VERIFIED AND OPERATIONAL <<<");
  } catch (err) {
    console.error("Test failure:", err);
    process.exitCode = 1;
  } finally {
    // Clean up all temporary integration test records
    try {
      if (createdResponseId) {
        await prisma.consentLog.deleteMany({ where: { responseId: createdResponseId } });
        await prisma.response.deleteMany({ where: { id: createdResponseId } });
      }
      if (createdProfileId) {
        await prisma.respondentProfile.deleteMany({ where: { id: createdProfileId } });
      }
      await prisma.campaign.deleteMany({ where: { slug: campaignSlug } });
      console.log("Cleanup: Removed temporary integration-test-campaign and test profile/response rows.");
    } catch (cleanupErr) {
      console.error("Cleanup warning:", cleanupErr);
    }
    await prisma.$disconnect();
  }
}

runPhase2Tests();
