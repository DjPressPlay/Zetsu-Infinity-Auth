import { serve, findSession } from "../_shared/infinity.ts";

serve(async ({ token }) => {
  const result = await findSession(token);
  if (!result) return { verified: false };
  return { verified: true, token, user: result.user, expires_at: result.session.expires_at };
});
