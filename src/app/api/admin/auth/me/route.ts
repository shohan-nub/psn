import { apiJson, requireAuthorizedAdmin } from "@/server/http/api";

export async function GET(request: Request) {
  const auth = await requireAuthorizedAdmin(request, { checkOrigin: false });
  if (!auth.ok) return auth.response;

  const { session } = auth;
  return apiJson({
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role,
      lastLoginAt: session.user.lastLoginAt,
    },
    expiresAt: session.expiresAt,
  });
}
