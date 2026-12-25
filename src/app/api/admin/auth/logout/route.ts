import {
  buildClearSessionCookieOptions,
  revokeCurrentSession,
  verifySameOrigin,
} from "@/server/auth/session";
import { apiError, apiJson } from "@/server/http/api";

export async function POST(request: Request) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return apiError(
      originCheck.reason ?? "Cross-origin logout request rejected.",
      403,
      { code: "CSRF_ORIGIN_REJECTED" },
    );
  }

  try {
    await revokeCurrentSession();
  } catch (err) {
    console.error("[admin/auth/logout] Session revoke error:", err);
  }

  const response = apiJson({ ok: true });
  response.cookies.set(buildClearSessionCookieOptions(request));
  return response;
}
