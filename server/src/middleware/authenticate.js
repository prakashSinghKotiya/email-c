import { Session } from "../models/Session.js";
import { User } from "../models/User.js";
import {
  verifyAccessToken,
  verifyRefreshToken,
  signAccessToken,
  signRefreshToken,
  setAuthCookies,
} from "../lib/tokens.js";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function extractAccessToken(req) {
  if (req.cookies?.accessToken) {
    return req.cookies.accessToken;
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function extractRefreshToken(req) {
  if (req.cookies?.refreshToken) {
    return req.cookies.refreshToken;
  }
  const headerToken = req.headers["x-refresh-token"];
  if (typeof headerToken === "string" && headerToken.trim()) {
    return headerToken.trim();
  }
  return null;
}

export async function authenticate(req, res, next) {
  try {
    const accessToken = extractAccessToken(req);

    if (accessToken) {
      let payload = null;
      try {
        payload = verifyAccessToken(accessToken);
      } catch {
        payload = null;
      }

      if (payload?.sub) {
        const session = await Session.findOne({ accessToken });
        if (session) {
          const user = await User.findById(payload.sub);
          if (user) {
            req.user = {
              id: user._id.toString(),
              role: user.role,
              email: user.email,
              name: user.name,
            };
            req.authTokens = {
              accessToken,
              refreshToken: session.refreshToken,
            };
            return next();
          }
        }
      }
    }

    const refreshToken = extractRefreshToken(req);
    if (!refreshToken) {
      return res.status(401).json({ error: "Please login again" });
    }

    let refreshPayload;
    try {
      refreshPayload = verifyRefreshToken(refreshToken);
    } catch {
      return res.status(401).json({ error: "Please login again" });
    }

    const session = await Session.findOne({
      refreshToken,
      userId: refreshPayload.sub,
    });
    if (!session) {
      return res.status(401).json({ error: "Please login again" });
    }

    const user = await User.findById(refreshPayload.sub);
    if (!user) {
      return res.status(401).json({ error: "Please login again" });
    }

    const newAccessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);

    session.accessToken = newAccessToken;
    session.refreshToken = newRefreshToken;
    session.expiresAt = new Date(Date.now() + SEVEN_DAYS_MS);
    await session.save();

    setAuthCookies(res, newAccessToken, newRefreshToken);

    req.user = {
      id: user._id.toString(),
      role: user.role,
      email: user.email,
      name: user.name,
    };
    req.authTokens = {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}
