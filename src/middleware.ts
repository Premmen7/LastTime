import { NextRequest, NextResponse } from "next/server";

export function middleware(req: NextRequest) {
  const response = NextResponse.next();
  if (!req.cookies.has("lt-visitor")) {
    response.cookies.set("lt-visitor", crypto.randomUUID(), {
      httpOnly: true, sameSite: "strict", secure: req.nextUrl.protocol === "https:", path: "/", maxAge: 86400 * 30,
    });
  }
  return response;
}

export const config = { matcher: ["/", "/show/:path*"] };
