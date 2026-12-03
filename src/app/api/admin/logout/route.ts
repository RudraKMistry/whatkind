import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const wantsJson = request.headers.get("accept")?.includes("application/json");

  const response = wantsJson
    ? NextResponse.json(
        { success: true, message: "Administrative session terminated." },
        { status: 200 }
      )
    : NextResponse.redirect(new URL("/admin/login", request.url), 303);

  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return response;
}
