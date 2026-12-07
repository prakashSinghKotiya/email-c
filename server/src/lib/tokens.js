import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const ACCESS_MAX_AGE_MS = 15 * 60 * 1000;
const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const isHttpsDeployment =
  env.NODE_ENV === "production" ||
  process.env.VERCEL === "1" ||
  env.FRONTEND_URL.startsWith("https://");

function cookieOptions(maxAge) {
  return {
    httpOnly: true,
    path: "/",
    sameSite: isHttpsDeployment ? "none" : "lax",
    secure: isHttpsDeployment,
    ...(maxAge !== undefined ? { maxAge } : {}),
  };
}

export function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.JWT_ACCESS_SECRET,
    { expiresIn: "15m" }
  );
}

export function signRefreshToken(user) {
  return jwt.sign(
    { sub: user._id.toString() },
    env.JWT_REFRESH_SECRET,
    { expiresIn: "7d" }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET);
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, env.JWT_REFRESH_SECRET);
}

export function setAuthCookies(res, accessToken, refreshToken) {
  res.cookie("accessToken", accessToken, cookieOptions(ACCESS_MAX_AGE_MS));
  res.cookie("refreshToken", refreshToken, cookieOptions(REFRESH_MAX_AGE_MS));
}

export function clearAuthCookies(res) {
  res.clearCookie("accessToken", cookieOptions());
  res.clearCookie("refreshToken", cookieOptions());
}
