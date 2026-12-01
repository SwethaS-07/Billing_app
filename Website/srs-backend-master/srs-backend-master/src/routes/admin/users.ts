import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { asyncHandler, HttpError, idParam, notFound, parse } from "../../lib/http.js";
import { User } from "../../models/index.js";

export const usersRouter = Router();

const base = {
  name: z.string().trim().min(1).max(120),
  email: z.email().max(254),
  role: z.enum(["admin", "editor"]),
  active: z.boolean().default(true),
};

usersRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const users = await User.findAll({ order: [["name", "ASC"]] });
    res.json(users.map((u) => u.toSafeJSON()));
  }),
);

usersRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const { password, ...data } = parse(z.object({ ...base, password: z.string().min(10, "Use at least 10 characters").max(200) }), req.body);
    const user = await User.create({ ...data, passwordHash: await bcrypt.hash(password, 12), lastLoginAt: null });
    res.status(201).json(user.toSafeJSON());
  }),
);

usersRouter.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const user = await User.findByPk(idParam(req));
    if (!user) throw notFound("User");
    const { password, ...data } = parse(z.object({ ...base, password: z.string().min(10).max(200).optional().or(z.literal("")) }), req.body);
    if (user.id === req.user!.id && (data.role !== "admin" || !data.active)) throw new HttpError(422, "You cannot remove your own admin access");
    await user.update({ ...data, ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {}) });
    res.json(user.toSafeJSON());
  }),
);

usersRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = idParam(req);
    if (id === req.user!.id) throw new HttpError(422, "You cannot delete your own account");
    const deleted = await User.destroy({ where: { id } });
    if (!deleted) throw notFound("User");
    res.status(204).end();
  }),
);
