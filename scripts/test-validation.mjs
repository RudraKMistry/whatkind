import assert from "node:assert/strict";
import {
  AcceptTermsSchema,
  LoginAccountSchema,
  RecoverAccountSchema,
  RegisterAccountSchema,
  SurveySubmissionSchema,
  UpdateProfileSchema,
} from "../src/lib/schema.ts";
import { CANONICAL_TC_CHECKSUM, DEFAULT_TC_VERSION } from "../src/lib/terms.ts";

console.log("=== RUNNING AUTH & TOS-FREE SURVEY VALIDATION SUITE ===");

const validRegistration = {
  firstName: "Marcus",
  middleName: "Elliot",
  lastName: "Chen",
  email: "marcus.chen@example.org",
  birthDate: "1994-07-19",
  gender: "Male",
  password: "SecurePassword123!",
  confirmPassword: "SecurePassword123!",
  notes: "Software engineer interested in cognitive testing.",
  staySignedIn: true,
  tosAccepted: true,
  tcVersion: DEFAULT_TC_VERSION,
  tcChecksum: CANONICAL_TC_CHECKSUM,
};

// 1. RegisterAccountSchema checks
assert.equal(RegisterAccountSchema.safeParse(validRegistration).success, true, "Valid registration must pass");

assert.equal(
  RegisterAccountSchema.safeParse({ ...validRegistration, middleName: "" }).success,
  false,
  "Missing middleName must be rejected"
);

assert.equal(
  RegisterAccountSchema.safeParse({
    ...validRegistration,
    password: "123",
    confirmPassword: "123",
  }).success,
  false,
  "Password shorter than 6 characters must be rejected"
);

assert.equal(
  RegisterAccountSchema.safeParse({
    ...validRegistration,
    confirmPassword: "DifferentPassword",
  }).success,
  false,
  "Mismatched confirmPassword must be rejected"
);

assert.equal(
  RegisterAccountSchema.safeParse({ ...validRegistration, tosAccepted: false }).success,
  false,
  "tosAccepted: false must be rejected"
);

assert.equal(
  RegisterAccountSchema.safeParse({ ...validRegistration, birthDate: "2099-01-01" }).success,
  false,
  "Future birthDate must be rejected"
);

console.log("✔ RegisterAccountSchema checks passed");

// 2. LoginAccountSchema checks
assert.equal(
  LoginAccountSchema.safeParse({
    email: "marcus.chen@example.org",
    password: "SecurePassword123!",
    staySignedIn: false,
  }).success,
  true,
  "Valid login payload must pass"
);

assert.equal(
  LoginAccountSchema.safeParse({
    email: "not-an-email",
    password: "SecurePassword123!",
  }).success,
  false,
  "Invalid login email must be rejected"
);

assert.equal(
  LoginAccountSchema.safeParse({
    email: "marcus.chen@example.org",
    password: "",
  }).success,
  false,
  "Empty login password must be rejected"
);

console.log("✔ LoginAccountSchema checks passed");

// 3. RecoverAccountSchema checks
assert.equal(
  RecoverAccountSchema.safeParse({
    email: "marcus.chen@example.org",
    recoveryCode: "REC-ABCD-EFGH",
    newPassword: "NewPassword123!",
    confirmPassword: "NewPassword123!",
  }).success,
  true,
  "Valid recovery code reset must pass"
);

assert.equal(
  RecoverAccountSchema.safeParse({
    email: "marcus.chen@example.org",
    recoveryCode: "REC-ABCD-EFGH",
    newPassword: "NewPassword123!",
    confirmPassword: "MismatchPassword",
  }).success,
  false,
  "Mismatched recovery passwords must be rejected"
);

console.log("✔ RecoverAccountSchema checks passed");

// 4. AcceptTermsSchema & UpdateProfileSchema checks
assert.equal(
  AcceptTermsSchema.safeParse({
    agreed: true,
    tcVersion: DEFAULT_TC_VERSION,
    tcChecksum: CANONICAL_TC_CHECKSUM,
  }).success,
  true,
  "Valid AcceptTermsSchema must pass"
);

assert.equal(
  AcceptTermsSchema.safeParse({
    agreed: false,
    tcVersion: DEFAULT_TC_VERSION,
    tcChecksum: CANONICAL_TC_CHECKSUM,
  }).success,
  false,
  "AcceptTermsSchema with agreed: false must be rejected"
);

assert.equal(
  UpdateProfileSchema.safeParse({
    firstName: "Marcus",
    middleName: "Elliot",
    lastName: "Chen",
    email: "marcus.chen@example.org",
    birthDate: "1994-07-19",
    gender: "Male",
    notes: "",
    newPassword: "NewPassword123",
  }).success,
  false,
  "Changing password without currentPassword must be rejected"
);

assert.equal(
  UpdateProfileSchema.safeParse({
    firstName: "Marcus",
    middleName: "Elliot",
    lastName: "Chen",
    email: "marcus.chen@example.org",
    birthDate: "1994-07-19",
    gender: "Male",
    notes: "Updated note",
    currentPassword: "OldPassword123",
    newPassword: "NewPassword123",
  }).success,
  true,
  "UpdateProfileSchema with currentPassword and valid newPassword must pass"
);

console.log("✔ AcceptTermsSchema & UpdateProfileSchema checks passed");

// 5. TOS-free SurveySubmissionSchema checks
const tosFreeSubmission = {
  campaignSlug: "mbti-16-personality",
  answers: {
    q_mbti_ei1: 5,
    q_mbti_ei2: 2,
  },
  completionSec: 84,
  psychometrics: {
    archetypeTitle: "The Architect (INTJ)",
  },
};

assert.equal(
  SurveySubmissionSchema.safeParse(tosFreeSubmission).success,
  true,
  "TOS-free SurveySubmissionSchema without consent or profile must pass"
);

assert.equal(
  SurveySubmissionSchema.safeParse({ ...tosFreeSubmission, campaignSlug: "" }).success,
  false,
  "Empty campaignSlug must be rejected"
);

console.log("✔ SurveySubmissionSchema (TOS-free) checks passed");
console.log(">>> ALL VALIDATION GATES VERIFIED SUCCESSFULLY <<<");
