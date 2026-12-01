import bcrypt from "bcryptjs";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { asyncHandler, HttpError, parse } from "../../lib/http.js";
import { requireAuth, signToken } from "../../middleware/auth.js";
import { User } from "../../models/index.js";

export const authRouter = Router();

/** Compared against when the email is unknown, so response time does not reveal which emails exist. */
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

// Slow down password guessing: 10 attempts per 15 minutes per IP.
const loginLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false, message: { error: "Too many sign-in attempts — try again in 15 minutes" } });

authRouter.post(
  "/login",
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { email, password } = parse(z.object({ email: z.string().trim().toLowerCase().max(254), password: z.string().min(1).max(200) }), req.body);
    const user = await User.findOne({ where: { email } });
    // Same message and timing whether or not the email exists
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok || !user.active) throw new HttpError(401, "Incorrect email or password");
    await user.update({ lastLoginAt: new Date() });
    res.json({ token: signToken(user), user: user.toSafeJSON() });
  }),
);

authRouter.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user!.toSafeJSON() });
});

authRouter.post(
  "/change-password",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = parse(
      z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(10, "Use at least 10 characters").max(200) }),
      req.body,
    );
    const user = req.user!;
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw new HttpError(400, "Current password is incorrect");
    await user.update({ passwordHash: await bcrypt.hash(newPassword, 12) });
    res.json({ ok: true });
  }),
);
