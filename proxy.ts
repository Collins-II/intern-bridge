import { NextResponse, type NextRequest } from "next/server";
import { authorized } from "@/lib/campus-auth";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/v1/")) {
    if (pathname !== "/api/v1/health" && request.method !== "OPTIONS" && !authorized(request)) {
      return NextResponse.json({ error: "Invalid or missing API key" }, { status: 401 });
    }
  } else if ((request.method === "GET" || request.method === "HEAD") && !request.cookies.get("ir_session")?.value) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/v1/:path*"],
};
