import { ApiError, serve, db, findSession } from "../_shared/infinity.ts";

serve(async ({ token, client_id, action, data }) => {
  const result = await findSession(token);
  if (!result) throw new ApiError(401, "Invalid or expired session");
  if (typeof client_id !== "string" || !client_id.trim() || client_id.length > 128 ||
      typeof action !== "string" || !action.trim() || action.length > 128)
    throw new ApiError(400, "Invalid client or action");
  if (data !== undefined && (!data || typeof data !== "object" || Array.isArray(data))) throw new ApiError(400, "Invalid log data");
  await db("infinity_logs", "POST", {
    user_id: result.user.id, client_id, action, data: data ?? {},
    created_at: new Date().toISOString()
  });
  return { logged: true };
});
