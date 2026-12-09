import { Request, Response, NextFunction } from "express";
import { isOriginAllowed } from "../config.js";
import { AppError } from "../utils/errors.js";

/** The frontend is served from the same domain as the API, so its own origin is always trusted. */
function isSameOrigin(origin: string, host: string | undefined): boolean {
  try {
    return !!host && new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** CSRF defence for cookie auth (cookies are SameSite=None in production):
 *  reject state-changing browser requests coming from an unknown origin. */
export function requireTrustedOrigin(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.get("origin");
  if (origin && !isSameOrigin(origin, req.get("host")) && !isOriginAllowed(origin)) {
    return next(new AppError("Origin not allowed.", 403));
  }
  next();
}
