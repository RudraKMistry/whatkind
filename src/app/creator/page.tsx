import { redirect } from "next/navigation";
import { getAuthenticatedRespondent } from "@/lib/respondent-auth";
import { DEFAULT_TC_VERSION } from "@/lib/terms";
import { CreatorDossier } from "@/components/creator/CreatorDossier";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Creator Dossier",
  description: "Meet Rudra K Mistry — creator of WhatKind.",
};

export default async function CreatorPage() {
  const authUser = await getAuthenticatedRespondent();

  if (!authUser || !authUser.tosAccepted || authUser.tosVersion !== DEFAULT_TC_VERSION) {
    redirect("/login?next=/creator");
  }

  return <CreatorDossier />;
}
