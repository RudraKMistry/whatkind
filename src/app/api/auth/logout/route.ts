import { NextResponse } from "next/server";
import { clearRespondentSessionCookie } from "@/lib/respondent-auth";

export async function POST() {
  const response = NextResponse.json({ success: true }, { status: 200 });
  clearRespondentSessionCookie(response);
  return response;
}
