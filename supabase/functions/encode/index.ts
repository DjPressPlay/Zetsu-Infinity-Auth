import { ApiError, serve, db, query, hashPassword, checkPassword, publicUser, createSession } from "../_shared/infinity.ts";

serve(async (body) => {
  const { email, password, mode, display_name, device_id } = body;
  if (mode !== "login" && mode !== "signup") throw new ApiError(400, "Invalid mode");
  if (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== "string" || password.length === 0 || password.length > 1024)
    throw new ApiError(400, "Invalid email or password");
  const address = email.trim();
  const device = typeof device_id === "string" ? device_id.slice(0, 512) : "unknown";
  const users = await db(query("infinity_users", { email: "eq." + address, limit: "2" }));
  if (users.length > 1) throw new Error("Duplicate account");
  let user = users[0];
  if (mode === "signup") {
    if (user) throw new ApiError(409, "Account already exists");
    if (password.length < 8) throw new ApiError(400, "Password must contain at least 8 characters");
    const created = await db("infinity_users", "POST", { email: address,
      encode: await hashPassword(password), display_name: typeof display_name === "string" && display_name.trim() ? display_name.trim().slice(0, 128) : address.split("@")[0],
      created_at: new Date().toISOString() });
    user = created[0];
    if (!user) throw new Error("Account creation failed");
  } else {
    if (!user) {
      await hashPassword(password); // comparable work for unknown accounts
      throw new ApiError(401, "Invalid email or password");
    }
    const result = await checkPassword(password, String(user.encode));
    if (!result.valid) throw new ApiError(401, "Invalid email or password");
    if (result.legacy) await db(query("infinity_users", { id: "eq." + user.id, encode: "eq." + user.encode }), "PATCH", { encode: await hashPassword(password) });
    // Preserve existing device/expiry rule; only deactivate expired or different-device sessions.
    const active = await db(query("infinity_sessions", { user_id: "eq." + user.id, active: "eq.true" }));
    for (const s of active) {
      if (!(Date.parse(s.expires_at) > Date.now()) || s.device_id !== device) {
        await db(query("infinity_sessions", { id: "eq." + s.id, active: "eq.true" }), "PATCH", { active: false });
      }
    }
  }
  const session = await createSession(user.id, device);
  return { message: mode === "signup" ? "Signup success" : "Login success", user: publicUser(user), session };
});
