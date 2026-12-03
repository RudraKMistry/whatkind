import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { CANONICAL_TC_CHECKSUM, DEFAULT_TC_VERSION } from "../src/lib/terms.ts";

function loadEnvFallback() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFallback();

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";
const ADMIN_SECRET = process.env.ADMIN_SECRET || "";
const prisma = new PrismaClient();

function extractCookieByName(res, cookieName) {
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie")].filter(Boolean);

  const escaped = cookieName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`${escaped}=([^;]+)`);
  for (const raw of setCookies) {
    const match = raw.match(regex);
    if (match && match[1]) {
      return `${cookieName}=${match[1]}`;
    }
  }
  return null;
}

function extractSessionCookie(res) {
  return extractCookieByName(res, "survey_respondent_session");
}

async function runAuthFlowSmokeTest() {
  console.log(`=== RUNNING LIVE AUTH & TOS-FREE QUIZ SMOKE TEST (${BASE_URL}) ===`);

  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const testEmail = `smoke.test.${uniqueSuffix}@example.org`;
  const initialPassword = "InitialPassword123!";
  const secondPassword = "SecondPassword456!";
  const fullName = "Avery Jordan Vance";

  let registeredProfileId = null;

  try {
    // 1. GET / unauthenticated -> 200 with Login/Create Account gate and NO "Available Quizzes"
    {
      const res = await fetch(`${BASE_URL}/`);
      assert.strictEqual(res.status, 200, `Expected GET / 200, got ${res.status}`);
      const html = await res.text();
      assert(html.includes("Sign In") && html.includes("Create Account"), "GET / must show Sign In / Create Account gate");
      assert(!html.includes("Available Quizzes"), "Unauthenticated GET / must NOT reveal Available Quizzes");
      console.log("✔ 1. GET / unauthenticated gate verified");
    }

    // 2. GET /s/cognitive-iq unauthenticated -> 307 redirect to /login?next=/s/cognitive-iq
    {
      const res = await fetch(`${BASE_URL}/s/cognitive-iq`, { redirect: "manual" });
      assert.strictEqual(res.status, 307, `Expected GET /s/cognitive-iq 307 redirect, got ${res.status}`);
      const location = res.headers.get("location") || "";
      assert(
        location.includes("/login?next=/s/cognitive-iq"),
        `Expected redirect to /login?next=/s/cognitive-iq, got "${location}"`
      );
      console.log("✔ 2. GET /s/cognitive-iq unauthenticated 307 redirect verified");
    }

    // 3. GET /terms -> 200 containing 2.1.0
    {
      const res = await fetch(`${BASE_URL}/terms`);
      assert.strictEqual(res.status, 200, `Expected GET /terms 200, got ${res.status}`);
      const html = await res.text();
      assert(html.includes(DEFAULT_TC_VERSION), `GET /terms must contain version ${DEFAULT_TC_VERSION}`);
      console.log("✔ 3. GET /terms version 2.1.0 verified");
    }

    // 4. POST /api/auth/register validation rejections + 201 success
    const baseRegPayload = {
      firstName: "Avery",
      middleName: "Jordan",
      lastName: "Vance",
      email: testEmail,
      birthDate: "1995-04-12",
      gender: "Non-binary",
      password: initialPassword,
      confirmPassword: initialPassword,
      notes: "Live smoke test respondent",
      staySignedIn: true,
      tosAccepted: true,
      tcVersion: DEFAULT_TC_VERSION,
      tcChecksum: CANONICAL_TC_CHECKSUM,
    };

    // 4a. Missing middleName -> 400
    {
      const res = await fetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...baseRegPayload, middleName: "" }),
      });
      assert.strictEqual(res.status, 400, `Missing middleName must return 400, got ${res.status}`);
    }

    // 4b. Password < 6 chars -> 400
    {
      const res = await fetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...baseRegPayload, password: "123", confirmPassword: "123" }),
      });
      assert.strictEqual(res.status, 400, `Short password must return 400, got ${res.status}`);
    }

    // 4c. tosAccepted: false -> 400
    {
      const res = await fetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...baseRegPayload, tosAccepted: false }),
      });
      assert.strictEqual(res.status, 400, `tosAccepted: false must return 400, got ${res.status}`);
    }

    // 4d. Valid registration -> 201 + recoveryCode + session cookie
    let sessionCookie = null;
    let recoveryCode = null;
    {
      const res = await fetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(baseRegPayload),
      });
      assert.strictEqual(res.status, 201, `Valid registration must return 201, got ${res.status}`);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert(data.profile?.id, "Registered profile must return id");
      registeredProfileId = data.profile.id;
      recoveryCode = data.recoveryCode;
      assert(
        typeof recoveryCode === "string" && /^REC-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/.test(recoveryCode),
        `Invalid recoveryCode format: ${recoveryCode}`
      );
      sessionCookie = extractSessionCookie(res);
      assert(sessionCookie, "Registration must set survey_respondent_session cookie");

      const regProfile = await prisma.respondentProfile.findUnique({
        where: { id: registeredProfileId },
      });
      assert.strictEqual(regProfile.loginCount, 1, "Initial registration must set loginCount = 1");
      assert(regProfile.lastLoginAt instanceof Date, "Initial registration must set lastLoginAt");
      assert.strictEqual(regProfile.lastRecoveredAt, null, "Initial registration must have lastRecoveredAt = null");
      console.log(`✔ 4. POST /api/auth/register rejections, 201 success, & initial loginCount=1 verified (code: ${recoveryCode})`);
    }

    // 5. GET / authenticated with cookie -> 200 containing "Available Quizzes" and full name
    {
      const res = await fetch(`${BASE_URL}/`, {
        headers: { Cookie: sessionCookie },
      });
      assert.strictEqual(res.status, 200, `Authenticated GET / must return 200, got ${res.status}`);
      const html = await res.text();
      assert(html.includes("Pick WhatKind of Quiz Calls to You"), "Authenticated GET / must contain WhatKind quiz grid heading");
      assert(html.includes(fullName), `Authenticated GET / must contain user's full name (${fullName})`);
      console.log("✔ 5. Authenticated GET / verified");
    }

    // 6. POST /api/auth/recover -> reset via recoveryCode + rotation + login
    {
      const codeResetRes = await fetch(`${BASE_URL}/api/auth/recover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: testEmail,
          recoveryCode,
          newPassword: secondPassword,
          confirmPassword: secondPassword,
        }),
      });
      assert.strictEqual(codeResetRes.status, 200, `Recovery code reset must return 200, got ${codeResetRes.status}`);
      const codeResetData = await codeResetRes.json();
      assert.strictEqual(codeResetData.success, true);
      assert(
        typeof codeResetData.newRecoveryCode === "string" &&
        /^REC-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/.test(codeResetData.newRecoveryCode) &&
        codeResetData.newRecoveryCode !== recoveryCode,
        "Recovery code reset must rotate and return a new recoveryCode"
      );

      const loginAfterCode = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: testEmail, password: secondPassword, staySignedIn: true }),
      });
      assert.strictEqual(loginAfterCode.status, 200, `Login after code reset must return 200, got ${loginAfterCode.status}`);
      sessionCookie = extractSessionCookie(loginAfterCode) || sessionCookie;

      const updatedProfile = await prisma.respondentProfile.findUnique({
        where: { id: registeredProfileId },
      });
      assert.strictEqual(updatedProfile.loginCount, 2, "Login after recovery must increment loginCount to 2");
      assert(updatedProfile.lastRecoveredAt instanceof Date, "Recovery must set lastRecoveredAt");
      assert(updatedProfile.lastLoginAt instanceof Date, "Login must update lastLoginAt");

      console.log("✔ 6. POST /api/auth/recover & login (lastRecoveredAt, loginCount=2, lastLoginAt) verified");
    }

    // 7. POST /api/surveys/mbti-16-personality/submit
    let submittedResponseId = null;
    {
      // 7a. Unauthenticated -> 401 AUTH_REQUIRED
      const unauthRes = await fetch(`${BASE_URL}/api/surveys/mbti-16-personality/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignSlug: "mbti-16-personality",
          answers: {},
          completionSec: 42,
        }),
      });
      assert.strictEqual(unauthRes.status, 401, `Unauthenticated submit must return 401, got ${unauthRes.status}`);
      const unauthData = await unauthRes.json();
      assert.strictEqual(unauthData.code, "AUTH_REQUIRED");

      // 7b. Authenticated WITH cookie, WITHOUT client consent, WITH tampered _psychometrics + telemetry -> 201 + server recomputation
      const startedAtIso = new Date(Date.now() - 67_000).toISOString();
      const authRes = await fetch(`${BASE_URL}/api/surveys/mbti-16-personality/submit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({
          campaignSlug: "mbti-16-personality",
          answers: {
            q_mbti_ei1: 5,
            q_mbti_sn1: 4,
            _psychometrics: {
              testType: "mbti_16",
              archetypeTitle: "TAMPERED_CLIENT_ARCHETYPE",
              primaryMetricValue: "HACKED",
            },
          },
          psychometrics: {
            testType: "mbti_16",
            archetypeTitle: "TAMPERED_CLIENT_ARCHETYPE",
            primaryMetricValue: "HACKED",
          },
          completionSec: 67,
          telemetry: {
            startedAt: startedAtIso,
            stepDurations: { mbti_step_1: 67 },
          },
        }),
      });
      assert.strictEqual(authRes.status, 201, `Authenticated TOS-free submit must return 201, got ${authRes.status}`);
      const authData = await authRes.json();
      assert.strictEqual(authData.success, true);
      assert(authData.submissionId, "Submit must return submissionId");
      submittedResponseId = authData.submissionId;

      const dbResponse = await prisma.response.findUnique({
        where: { id: submittedResponseId },
        include: { consent: true, profile: true },
      });
      assert(dbResponse, "Submitted Response must exist in DB");
      assert.strictEqual(dbResponse.profileId, registeredProfileId, "Response must link to authenticated RespondentProfile");
      assert.strictEqual(dbResponse.attemptNumber, 1, "First submission must have attemptNumber = 1");
      assert(dbResponse.consent, "ConsentLog must be created automatically from profile upfront consent");
      assert.strictEqual(dbResponse.consent.tcVersion, DEFAULT_TC_VERSION);
      assert(
        dbResponse.consent.agreedAt >= dbResponse.profile.tosAgreedAt,
        "ConsentLog.agreedAt must reflect submission verification timestamp"
      );

      const savedAnswers = JSON.parse(dbResponse.answersJson);
      assert.notStrictEqual(
        savedAnswers._psychometrics?.archetypeTitle,
        "TAMPERED_CLIENT_ARCHETYPE",
        "Server must recompute _psychometrics and override tampered client payload"
      );
      assert(savedAnswers._psychometrics?.archetypeTitle, "Server-recomputed _psychometrics must be present");
      const integrityFlags = JSON.parse(dbResponse.integrityFlagsJson || "{}");
      assert.strictEqual(integrityFlags.clientMismatch, true, "Tampered client _psychometrics must flag clientMismatch = true");
      console.log("✔ 7. POST /api/surveys/mbti-16-personality/submit (attemptNumber=1, server _psychometrics override, ConsentLog.agreedAt) verified");
    }

    // 7c. Harry Potter zero-leak & server-only admin insight verification
    {
      const hpPageRes = await fetch(`${BASE_URL}/s/harry-potter-character`, {
        headers: { Cookie: sessionCookie },
      });
      assert.strictEqual(hpPageRes.status, 200, `Authenticated GET /s/harry-potter-character must return 200, got ${hpPageRes.status}`);
      const hpHtml = await hpPageRes.text();
      assert(hpHtml.includes("Mirror of Erised"), "Harry Potter page must render updated Mirror of Erised question");
      assert(hpHtml.includes("Boggart"), "Harry Potter page must render updated Boggart question");
      assert(!hpHtml.includes("hiddenSignal"), "Public quiz HTML/RSC payload must NEVER expose hiddenSignal");
      assert(!hpHtml.includes("High trust skepticism"), "Public quiz HTML/RSC payload must NEVER expose admin insight text");
      assert(!hpHtml.includes("Attachment-driven"), "Public quiz HTML/RSC payload must NEVER expose admin insight text");

      const hpSubmitRes = await fetch(`${BASE_URL}/api/surveys/harry-potter-character/submit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({
          campaignSlug: "harry-potter-character",
          answers: {
            q_hp_a1: 5,
            q_hp_s2: "opt_b",
            q_hp_s4: "opt_b",
            q_hp_s11: "opt_a",
          },
          completionSec: 91,
        }),
      });
      assert.strictEqual(hpSubmitRes.status, 201, `Harry Potter submit must return 201, got ${hpSubmitRes.status}`);
      const hpSubmitRaw = await hpSubmitRes.text();
      assert(!hpSubmitRaw.includes("hiddenSignal"), "Submit API response must NEVER leak hiddenSignal to client");
      assert(!hpSubmitRaw.includes("High trust skepticism"), "Submit API response must NEVER leak admin insight text");

      const latestRes = await fetch(`${BASE_URL}/api/profile/latest`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({}),
      });
      assert.strictEqual(latestRes.status, 200);
      const latestRaw = await latestRes.text();
      assert(!latestRaw.includes("hiddenSignal"), "/api/profile/latest must NEVER leak hiddenSignal");
      assert(!latestRaw.includes("answerLogs"), "/api/profile/latest must NEVER leak answerLogs");
      assert(!latestRaw.includes("schemaJson"), "/api/profile/latest must NEVER leak schemaJson");
      const latestJson = JSON.parse(latestRaw);
      const hpLatestAnalysis = latestJson.results?.["harry-potter-character"]?.result?.detailedAnalysis;
      assert(
        typeof hpLatestAnalysis === "string" && hpLatestAnalysis.includes("\n\n"),
        "/api/profile/latest must return enriched multi-paragraph detailedAnalysis for harry-potter-character"
      );

      console.log("✔ 7c. Harry Potter zero-leak verification on public quiz page, submit, and /api/profile/latest passed");
    }

    // 7d. Big Five, Moral Alignment, & Dark Triad zero-leak verification
    const upgradedQuizChecks = [
      {
        slug: "mbti-16-personality",
        expectedPromptSnippet: "unexpected weekend social plans get canceled",
        leakedInsightSnippet: "Strong solitude preference",
        answers: { q_mbti_ei8: 5 },
        verifyQuestionId: "q_mbti_ei8",
        expectedSignalSnippet: "Strong solitude preference",
      },
      {
        slug: "moral-alignment",
        expectedPromptSnippet: "hands you $40 too much in change",
        leakedInsightSnippet: "Exploitative ethics toward individuals",
        answers: { q_morality_3: 5 },
        verifyQuestionId: "q_morality_3",
        expectedSignalSnippet: "Exploitative ethics toward individuals",
      },
      {
        slug: "dark-triad-traits",
        expectedPromptSnippet: "weak spots or insecurities",
        leakedInsightSnippet: "Strategic intelligence-gatherer",
        answers: { q_dt_m2: 5 },
        verifyQuestionId: "q_dt_m2",
        expectedSignalSnippet: "Strategic intelligence-gatherer",
      },
    ];
    const upgradedSubmissionIds = {};
    {
      for (const quiz of upgradedQuizChecks) {
        const pageRes = await fetch(`${BASE_URL}/s/${quiz.slug}`, {
          headers: { Cookie: sessionCookie },
        });
        assert.strictEqual(pageRes.status, 200, `Authenticated GET /s/${quiz.slug} must return 200, got ${pageRes.status}`);
        const html = await pageRes.text();
        assert(html.includes(quiz.expectedPromptSnippet), `/s/${quiz.slug} must render upgraded projective prompt`);
        assert(!html.includes("hiddenSignal"), `/s/${quiz.slug} HTML/RSC payload must NEVER expose hiddenSignal`);
        assert(!html.includes(quiz.leakedInsightSnippet), `/s/${quiz.slug} HTML/RSC payload must NEVER expose admin insight text`);

        const submitRes = await fetch(`${BASE_URL}/api/surveys/${quiz.slug}/submit`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: sessionCookie,
          },
          body: JSON.stringify({
            campaignSlug: quiz.slug,
            answers: quiz.answers,
            completionSec: 84,
          }),
        });
        assert.strictEqual(submitRes.status, 201, `${quiz.slug} submit must return 201, got ${submitRes.status}`);
        const submitRaw = await submitRes.text();
        assert(!submitRaw.includes("hiddenSignal"), `${quiz.slug} submit response must NEVER leak hiddenSignal`);
        assert(!submitRaw.includes(quiz.leakedInsightSnippet), `${quiz.slug} submit response must NEVER leak admin insight text`);
        const submitJson = JSON.parse(submitRaw);
        assert(submitJson.submissionId, `${quiz.slug} submit must return submissionId`);
        upgradedSubmissionIds[quiz.slug] = submitJson.submissionId;
      }

      const latestAfterUpgrades = await fetch(`${BASE_URL}/api/profile/latest`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({}),
      });
      assert.strictEqual(latestAfterUpgrades.status, 200);
      const latestAfterRaw = await latestAfterUpgrades.text();
      assert(!latestAfterRaw.includes("hiddenSignal"), "/api/profile/latest must NEVER leak hiddenSignal");
      assert(!latestAfterRaw.includes("answerLogs"), "/api/profile/latest must NEVER leak answerLogs");
      assert(!latestAfterRaw.includes("schemaJson"), "/api/profile/latest must NEVER leak schemaJson");
      const latestAfterJson = JSON.parse(latestAfterRaw);
      for (const quiz of upgradedQuizChecks) {
        const analysis = latestAfterJson.results?.[quiz.slug]?.result?.detailedAnalysis;
        assert(
          typeof analysis === "string" && analysis.includes("\n\n"),
          `/api/profile/latest must return enriched multi-paragraph detailedAnalysis for ${quiz.slug}`
        );
      }

      // Verify attemptNumber incremented to 2 on retake of mbti-16-personality
      const mbtiRetakeDb = await prisma.response.findUnique({
        where: { id: upgradedSubmissionIds["mbti-16-personality"] },
      });
      assert.strictEqual(mbtiRetakeDb.attemptNumber, 2, "Second submission on mbti-16-personality must have attemptNumber = 2");

      console.log("✔ 7d. MBTI 16 (attemptNumber=2 retake), Moral Alignment, & Dark Triad zero-leak verification passed");
    }

    // 8. GET /api/export?format=json with x-admin-key -> safe fields present, zero secret hashes, admin insights decoded
    {
      assert(ADMIN_SECRET, "ADMIN_SECRET must be set in env/.env to test /api/export");
      const exportRes = await fetch(`${BASE_URL}/api/export?format=json`, {
        headers: { "x-admin-key": ADMIN_SECRET },
      });
      assert.strictEqual(exportRes.status, 200, `Admin JSON export must return 200, got ${exportRes.status}`);
      const rawText = await exportRes.text();
      assert(!rawText.includes("passwordHash"), "Export must NEVER contain passwordHash");
      assert(!rawText.includes("recoveryCodeHash"), "Export must NEVER contain recoveryCodeHash");

      const records = JSON.parse(rawText);
      assert(Array.isArray(records), "JSON export must be an array");
      const mine = records.find((r) => r.profile?.email === testEmail && r.campaignSlug === "harry-potter-character");
      assert(mine, "JSON export must include the Harry Potter smoke test record");
      assert.strictEqual(mine.profile.firstName, "Avery");
      assert.strictEqual(mine.profile.middleName, "Jordan");
      assert.strictEqual(mine.profile.lastName, "Vance");
      assert.strictEqual(mine.profile.tosVersion, DEFAULT_TC_VERSION);
      assert(mine.profile.tosAgreedAt, "Export profile must include tosAgreedAt");
      assert(Array.isArray(mine.answerLogs), "Export must include answerLogs array");
      const s2Log = mine.answerLogs.find((l) => l.questionId === "q_hp_s2");
      const a1Log = mine.answerLogs.find((l) => l.questionId === "q_hp_a1");
      assert(s2Log?.hiddenSignal?.includes("recognition"), "Admin export must decode q_hp_s2 hiddenSignal");
      assert(a1Log?.hiddenSignal?.includes("status sensitivity"), "Admin export must decode q_hp_a1 hiddenSignal");

      for (const quiz of upgradedQuizChecks) {
        const rec = records.find(
          (r) =>
            r.id === upgradedSubmissionIds[quiz.slug] &&
            r.profile?.email === testEmail &&
            r.campaignSlug === quiz.slug
        );
        assert(rec, `JSON export must include ${quiz.slug} smoke test record`);
        assert(Array.isArray(rec.answerLogs), `Export must include answerLogs array for ${quiz.slug}`);
        const targetLog = rec.answerLogs.find((l) => l.questionId === quiz.verifyQuestionId);
        assert(
          targetLog?.hiddenSignal?.includes(quiz.expectedSignalSnippet),
          `Admin export must decode ${quiz.verifyQuestionId} hiddenSignal for ${quiz.slug}`
        );
      }

      console.log("✔ 8. GET /api/export?format=json safe fields, zero secret leakage, & decoded admin insights verified");
    }

    // 8b. Admin login HMAC cookie, /api/admin/profiles/[id] GET/PATCH, zero-leak on /api/auth/me & /api/profile/latest, CSV export, and /api/admin/logout 303 redirect
    {
      const adminLoginRes = await fetch(`${BASE_URL}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret: ADMIN_SECRET }),
      });
      assert.strictEqual(adminLoginRes.status, 200, `POST /api/admin/login must return 200, got ${adminLoginRes.status}`);
      const adminCookie = extractCookieByName(adminLoginRes, "survey_admin_token");
      assert(adminCookie, "POST /api/admin/login must set survey_admin_token cookie");
      assert(
        !adminCookie.includes(ADMIN_SECRET),
        "Admin session cookie must be HMAC-signed and never contain raw ADMIN_SECRET"
      );

      // GET /api/admin/profiles/[id]
      const dossierGetRes = await fetch(`${BASE_URL}/api/admin/profiles/${registeredProfileId}`, {
        headers: { Cookie: adminCookie },
      });
      assert.strictEqual(dossierGetRes.status, 200, `GET /api/admin/profiles/[id] must return 200, got ${dossierGetRes.status}`);
      const dossierData = await dossierGetRes.json();
      assert.strictEqual(dossierData.profile?.id, registeredProfileId, "Dossier GET must return target profile");
      assert(Array.isArray(dossierData.responses) && dossierData.responses.length >= 4, "Dossier GET must include responses");
      assert(dossierData.synthesis?.executiveBrief?.length > 0, "Dossier GET must include synthesized executiveBrief");

      // PATCH /api/admin/profiles/[id]
      const dossierPatchRes = await fetch(`${BASE_URL}/api/admin/profiles/${registeredProfileId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          status: "FLAGGED",
          isVerified: true,
          adminTags: ["smoke-verified", "telemetry-check"],
          adminNotes: "Confidential analyst smoke note - never expose publicly",
        }),
      });
      assert.strictEqual(dossierPatchRes.status, 200, `PATCH /api/admin/profiles/[id] must return 200, got ${dossierPatchRes.status}`);
      const patchData = await dossierPatchRes.json();
      assert.strictEqual(patchData.profile?.status, "FLAGGED");
      assert.strictEqual(patchData.profile?.isVerified, true);

      // Verify zero leakage of adminNotes, adminTags, lastLoginIpHash, hiddenSignal on /api/auth/me and /api/profile/latest
      const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
        headers: { Cookie: sessionCookie },
      });
      assert.strictEqual(meRes.status, 200, `GET /api/auth/me must return 200, got ${meRes.status}`);
      const meRaw = await meRes.text();
      for (const forbidden of ["adminNotes", "adminTags", "lastLoginIpHash", "hiddenSignal", "Confidential analyst smoke note", "smoke-verified"]) {
        assert(!meRaw.includes(forbidden), `/api/auth/me must NEVER leak "${forbidden}"`);
      }

      const latestPostPatchRes = await fetch(`${BASE_URL}/api/profile/latest`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({}),
      });
      assert.strictEqual(latestPostPatchRes.status, 200);
      const latestPostPatchRaw = await latestPostPatchRes.text();
      for (const forbidden of ["adminNotes", "adminTags", "lastLoginIpHash", "hiddenSignal", "Confidential analyst smoke note", "smoke-verified"]) {
        assert(!latestPostPatchRaw.includes(forbidden), `/api/profile/latest must NEVER leak "${forbidden}"`);
      }

      // GET /api/export?format=csv -> zero [object Object] cells
      const csvRes = await fetch(`${BASE_URL}/api/export?format=csv&profileId=${registeredProfileId}`, {
        headers: { Cookie: adminCookie },
      });
      assert.strictEqual(csvRes.status, 200, `GET /api/export?format=csv must return 200, got ${csvRes.status}`);
      const csvText = await csvRes.text();
      assert(!csvText.includes("[object Object]"), "CSV export must contain ZERO [object Object] cells");
      assert(csvText.includes("Attempt Number") && csvText.includes("Archetype Title"), "CSV export must include structured psychometric columns");

      // POST /api/admin/logout -> 303 redirect to /admin/login
      const adminLogoutRes = await fetch(`${BASE_URL}/api/admin/logout`, {
        method: "POST",
        headers: { Cookie: adminCookie },
        redirect: "manual",
      });
      assert.strictEqual(adminLogoutRes.status, 303, `POST /api/admin/logout must return 303, got ${adminLogoutRes.status}`);
      const logoutLoc = adminLogoutRes.headers.get("location") || "";
      assert(logoutLoc.includes("/admin/login"), `Admin logout must redirect to /admin/login, got "${logoutLoc}"`);

      console.log("✔ 8b. Admin HMAC login, /api/admin/profiles/[id] GET/PATCH, zero-leak /api/auth/me & /api/profile/latest, CSV export, & 303 logout verified");
    }

    // 9. POST /api/auth/logout
    {
      const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
        method: "POST",
        headers: { Cookie: sessionCookie },
      });
      assert.strictEqual(logoutRes.status, 200);
      console.log("✔ 9. POST /api/auth/logout verified");
    }

    console.log(">>> ALL LIVE AUTH & TOS-FREE QUIZ SMOKE CHECKS PASSED <<<");
  } finally {
    // Cleanup test records in Neon DB
    try {
      const targetProfile = await prisma.respondentProfile.findFirst({
        where: registeredProfileId ? { id: registeredProfileId } : { email: testEmail },
        select: { id: true, responses: { select: { id: true } } },
      });
      if (targetProfile) {
        await prisma.adminAuditLog.deleteMany({ where: { targetId: targetProfile.id } });
        const respIds = targetProfile.responses.map((r) => r.id);
        if (respIds.length > 0) {
          await prisma.consentLog.deleteMany({ where: { responseId: { in: respIds } } });
          await prisma.response.deleteMany({ where: { id: { in: respIds } } });
        }
        await prisma.respondentProfile.delete({ where: { id: targetProfile.id } });
        console.log("Cleanup: Removed smoke test RespondentProfile, Response, ConsentLog, and AdminAuditLog rows.");
      }
    } catch (cleanupErr) {
      console.error("Cleanup error:", cleanupErr);
      process.exitCode = 1;
    }
    await prisma.$disconnect();
  }
}

runAuthFlowSmokeTest().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});
