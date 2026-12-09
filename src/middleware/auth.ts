import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../utils/token.js";
import { AppError } from "../utils/errors.js";

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.aast_token;
  if (!token) return next(new AppError("Authentication required.", 401));

  let payload;
  try {
    payload = await verifyToken(token);
  } catch (err) {
    // A bad/expired token is a 401; a server misconfiguration (missing
    // JWT_SECRET) must surface as a 500 instead of being hidden.
    if ((err as Error)?.message?.includes("JWT_SECRET")) return next(err);
    return next(new AppError("Authentication required.", 401));
  }

  if (!payload.sub || typeof payload.role !== "string") {
    return next(new AppError("Invalid authentication token.", 401));
  }

  res.locals.user = { id: payload.sub, role: payload.role };
  next();
}

export function allowRoles(...roles: string[]) {
  return (_req: Request, res: Response, next: NextFunction) => {
    const user = res.locals.user;
    if (!user || !roles.includes(user.role)) {
      return next(new AppError("You do not have permission for this action.", 403));
    }
    next();
  };
}
