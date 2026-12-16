import { NextRequest, NextResponse } from "next/server";
import { login, sessionName, sessionSeconds } from "@/lib/admin";
import { localOrigin } from "@/lib/request";

export async function POST(req: NextRequest) {
  if (!localOrigin(req.headers.get("host"), req.headers.get("origin"))) return new Response(null, { status: 403 });
  const form = await req.formData().catch(() => null);
  const logout = form?.get("action") === "logout";
  const password = form?.get("password");
  const token = !logout && typeof password === "string" ? login(password) : null;
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: token || logout ? "/admin" : "/admin?error=1", "Cache-Control": "no-store" },
  });
  response.cookies.set(sessionName, token ?? "", {
    path: "/admin", httpOnly: true, sameSite: "strict", secure: req.nextUrl.protocol === "https:",
    maxAge: token ? sessionSeconds : 0,
  });
  return response;
}
