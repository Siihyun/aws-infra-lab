import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const userId = request.headers.get("x-user-id");

  // Infrastructure (envoy-auth) handles authentication,
  // so requests reaching here are already authenticated.
  return NextResponse.json({
    userId,
    name: "Test User",
    role: "member",
  });
}
