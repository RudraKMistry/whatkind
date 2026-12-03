import { z } from "zod";
import type { SurveyQuestion, SurveyStep, SurveySchemaDefinition } from "../types/survey";

const namePartSchema = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Please enter your ${label}.`)
    .max(60, `${label} must be 60 characters or fewer.`);

const emailFieldSchema = z
  .string()
  .trim()
  .email("Please enter a valid email address.")
  .max(180, "Email address must be 180 characters or fewer.");

const birthDateFieldSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Please pick your birth date.")
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) return false;
    const todayIso = new Date().toISOString().slice(0, 10);
    return val <= todayIso;
  }, "Birth date cannot be in the future.");

const genderFieldSchema = z
  .string()
  .trim()
  .min(1, "Please select your gender.")
  .max(64, "Gender selection must be 64 characters or fewer.");

const notesFieldSchema = z.string().trim().max(1000).optional().default("");

export const ConsentSubmissionSchema = z.object({
  agreed: z.literal(true, {
    errorMap: () => ({ message: "Please check the box to agree to our rules and privacy notice before continuing." }),
  }),
  tcVersion: z.string().min(1, "The rules version number is missing."),
  tcChecksum: z.string().min(8, "The security check code for the rules is missing or invalid."),
  timestamp: z.string().datetime({ message: "The time format is not valid." }),
});

export const AcceptTermsSchema = z.object({
  agreed: z.literal(true, {
    errorMap: () => ({ message: "Please check the box to agree to our Terms & Conditions before continuing." }),
  }),
  tcVersion: z.string().trim().min(1, "The rules version number is missing."),
  tcChecksum: z.string().trim().min(8, "The security check code for the rules is missing or invalid."),
});

export type AcceptTermsInput = z.infer<typeof AcceptTermsSchema>;

export const RegisterAccountSchema = z
  .object({
    firstName: namePartSchema("first name"),
    middleName: namePartSchema("middle name"),
    lastName: namePartSchema("last name"),
    email: emailFieldSchema,
    birthDate: birthDateFieldSchema,
    gender: genderFieldSchema,
    password: z
      .string()
      .min(6, "Password must be at least 6 characters.")
      .max(128, "Password must be 128 characters or fewer."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
    notes: notesFieldSchema,
    staySignedIn: z.boolean().optional().default(true),
    tosAccepted: z.literal(true, {
      errorMap: () => ({ message: "You must accept the Terms & Conditions and Privacy Policy to create an account." }),
    }),
    tcVersion: z.string().trim().min(1, "The rules version number is missing."),
    tcChecksum: z.string().trim().min(8, "The security check code for the rules is missing or invalid."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type RegisterAccountInput = z.infer<typeof RegisterAccountSchema>;

export const LoginAccountSchema = z.object({
  email: emailFieldSchema,
  password: z.string().min(1, "Please enter your password."),
  staySignedIn: z.boolean().optional().default(true),
});

export type LoginAccountInput = z.infer<typeof LoginAccountSchema>;

export const RecoverAccountSchema = z
  .object({
    email: emailFieldSchema,
    recoveryCode: z.string().trim().min(4, "Please enter your backup recovery code."),
    newPassword: z
      .string()
      .min(6, "New password must be at least 6 characters.")
      .max(128, "Password must be 128 characters or fewer."),
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match.",
    path: ["confirmPassword"],
  });

export type RecoverAccountInput = z.infer<typeof RecoverAccountSchema>;

export const UpdateProfileSchema = z
  .object({
    firstName: namePartSchema("first name"),
    middleName: namePartSchema("middle name"),
    lastName: namePartSchema("last name"),
    email: emailFieldSchema,
    birthDate: birthDateFieldSchema,
    gender: genderFieldSchema,
    notes: notesFieldSchema,
    currentPassword: z.string().optional(),
    newPassword: z.string().max(128, "Password must be 128 characters or fewer.").optional(),
  })
  .superRefine((data, ctx) => {
    const newPass = data.newPassword ?? "";
    if (newPass.length > 0) {
      if (newPass.length < 6) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "New password must be at least 6 characters.",
          path: ["newPassword"],
        });
      }
      if (!data.currentPassword || data.currentPassword.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please enter your current password to set a new password.",
          path: ["currentPassword"],
        });
      }
    }
  });

export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const ProfileSubmissionSchema = z.object({
  profileToken: z.string().trim().min(8, "Your profile ID is missing."),
  fullName: z.string().trim().min(2, "Please enter your full name (at least 2 characters).").max(120),
  email: emailFieldSchema,
  birthDate: birthDateFieldSchema,
  gender: genderFieldSchema,
  notes: notesFieldSchema,
});

export type ProfileSubmissionInput = z.infer<typeof ProfileSubmissionSchema>;

export const SurveySubmissionSchema = z.object({
  campaignSlug: z.string().min(1, "The survey link name is missing."),
  answers: z.record(z.any()),
  completionSec: z.number().int().min(0, "The time taken must be a whole number of seconds (0 or more)."),
  consent: ConsentSubmissionSchema.optional(),
  profile: z.any().optional(),
  psychometrics: z.any().optional(),
  telemetry: z
    .object({
      startedAt: z.string().datetime().optional(),
      stepDurations: z.record(z.string(), z.number().min(0).max(86400)).optional(),
    })
    .optional(),
});

export type SurveySubmissionInput = z.infer<typeof SurveySubmissionSchema>;

/**
 * Validates a single question answer against its schema definition.
 * Returns an error string or null if valid.
 */
export function validateQuestionAnswer(
  question: SurveyQuestion,
  answer: unknown
): string | null {
  const isProvided =
    answer !== undefined &&
    answer !== null &&
    answer !== "" &&
    (!Array.isArray(answer) || answer.length > 0);

  if (question.required && !isProvided) {
    return `Please answer "${question.title}" before moving on.`;
  }

  if (!isProvided) {
    return null; // Optional and empty
  }

  switch (question.type) {
    case "text":
    case "textarea":
    case "demographic_select":
      if (typeof answer !== "string" || answer.trim().length === 0) {
        return "Please type an answer here.";
      }
      break;

    case "single_choice":
      if (typeof answer !== "string" || !question.options?.some((opt) => opt.id === answer)) {
        return "Please pick one of the choices.";
      }
      break;

    case "multi_choice":
      if (!Array.isArray(answer) || answer.length === 0) {
        return "Please pick at least one choice.";
      }
      if (question.options) {
        const validIds = new Set(question.options.map((opt) => opt.id));
        const hasInvalid = answer.some((id) => !validIds.has(id));
        if (hasInvalid) {
          return "One of the choices you picked is not valid.";
        }
      }
      break;

    case "rating_scale":
      if (typeof answer !== "number" || isNaN(answer)) {
        return "Please pick a number rating.";
      }
      const min = question.minScale ?? 1;
      const max = question.maxScale ?? 10;
      if (answer < min || answer > max) {
        return `Please pick a number between ${min} and ${max}.`;
      }
      break;

    case "likert_5":
      if (typeof answer !== "number" || isNaN(answer) || answer < 1 || answer > 5) {
        return "Please pick how much you agree (from 1 to 5).";
      }
      break;

    case "likert_7":
      if (typeof answer !== "number" || isNaN(answer) || answer < 1 || answer > 7) {
        return "Please pick how much you agree (from 1 to 7).";
      }
      break;

    case "cognitive_puzzle":
      if (typeof answer !== "string" || !question.options?.some((opt) => opt.id === answer)) {
        return "Please pick one of the puzzle answers.";
      }
      break;
  }

  return null;
}

/**
 * Validates all questions within a survey step.
 * Returns an object with overall validity and per-question error messages.
 */
export function validateStepAnswers(
  step: SurveyStep,
  answers: Record<string, unknown>
): { isValid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  for (const question of step.questions) {
    const error = validateQuestionAnswer(question, answers[question.id]);
    if (error) {
      errors[question.id] = error;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates the entire survey schema answers prior to final submission.
 */
export function validateFullSurveyAnswers(
  schema: SurveySchemaDefinition,
  answers: Record<string, unknown>
): { isValid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  for (const step of schema.steps) {
    for (const question of step.questions) {
      const error = validateQuestionAnswer(question, answers[question.id]);
      if (error) {
        errors[question.id] = error;
      }
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
