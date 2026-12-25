import { NextRequest, NextResponse } from "next/server";
import { login, logout, sessionName, sessionSeconds } from "@/lib/admin";
import { transaction } from "@/lib/database";
import { boundedText, onVercel, requestIp, sameOrigin } from "@/lib/request";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req.headers.get("host"), req.headers.get("origin"))) return new Response(null, { status: 403 });
  const text = await boundedText(req, 2048);
  if (text === undefined) return new Response(null, { status: 413 });
  const form = new URLSearchParams(text);
  let target = "/admin", token = "";
  try {
    if (form.get("action") === "logout") await logout(req.cookies.get(sessionName)?.value);
    else {
      const ip = requestIp(req);
      if (!ip) throw new Error("Missing address");
      const result = await transaction(db => login(db, form.get("password") ?? "", ip));
      if ("token" in result) token = result.token;
      else target = result.wait ? "/admin?error=wait&minutes=" + Math.ceil(result.wait / 60) : "/admin?error=password";
    }
  } catch {
    // Without a working counter nobody gets a try.
    console.error("admin session request failed");
    target = "/admin?error=unavailable";
  }
  const response = new NextResponse(null, { status: 303, headers: { Location: target, "Cache-Control": "no-store" } });
  response.cookies.set(sessionName, token, {
    path: "/admin", httpOnly: true, sameSite: "strict", secure: onVercel() || req.nextUrl.protocol === "https:",
    maxAge: token ? sessionSeconds : 0,
  });
  return response;
}
