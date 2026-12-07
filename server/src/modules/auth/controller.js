import bcrypt from "bcryptjs";
import { z } from "zod";
import { env } from "../../config/env.js";
import { User } from "../../models/User.js";
import { Session } from "../../models/Session.js";
import {
  signAccessToken,
  signRefreshToken,
  setAuthCookies,
  clearAuthCookies,
} from "../../lib/tokens.js";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export async function login(req, res) {
  const { email, password } = req.body;

  let user = await User.findOne({ email }).select("+passwordHash");
  let isNewUser = false;

  if (!user) {
    const passwordHash = await bcrypt.hash(password, 10);
    const role = env.ADMIN_EMAILS.includes(email) ? "ADMIN" : "USER";
    user = await User.create({ email, passwordHash, role });
    isNewUser = true;
  } else {
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  await Session.create({
    userId: user._id,
    accessToken,
    refreshToken,
    expiresAt: new Date(Date.now() + SEVEN_DAYS_MS),
  });

  setAuthCookies(res, accessToken, refreshToken);

  return res.status(isNewUser ? 201 : 200).json({
    user: {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
    },
    isNewUser,
  });
}

export async function logout(req, res) {
  const tokens = [];
  if (req.authTokens?.accessToken) {
    tokens.push({ accessToken: req.authTokens.accessToken });
  }
  if (req.authTokens?.refreshToken) {
    tokens.push({ refreshToken: req.authTokens.refreshToken });
  }

  if (tokens.length > 0) {
    await Session.deleteOne({ $or: tokens });
  }

  clearAuthCookies(res);
  return res.json({ message: "Logged out" });
}

export async function me(req, res) {
  return res.json({ user: req.user });
}
