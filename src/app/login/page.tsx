import { redirect } from "next/navigation";
import { AuthPortalGate } from "@/components/auth/AuthPortalGate";
import { getAuthenticatedRespondent, serializeClientProfile } from "@/lib/respondent-auth";
import { DEFAULT_TC_VERSION } from "@/lib/terms";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams?: { next?: string | string[] };
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const rawNext = Array.isArray(searchParams?.next)
    ? searchParams?.next[0]
    : searchParams?.next;
  const safeNext =
    typeof rawNext === "string" && rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/";

  const authUser = await getAuthenticatedRespondent();

  if (authUser && authUser.tosAccepted && authUser.tosVersion === DEFAULT_TC_VERSION) {
    redirect(safeNext);
  }

  if (authUser) {
    return (
      <AuthPortalGate
        needsTermsOnly={true}
        existingProfile={serializeClientProfile(authUser)}
        nextUrl={safeNext}
      />
    );
  }

  return <AuthPortalGate nextUrl={safeNext} />;
}
