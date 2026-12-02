import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../utils/token.js";
import { AppError } from "../utils/errors.js";

export async function requireAuth(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const token = res.req.cookies?.aast_token;
    if (!token) throw new AppError("Authentication required.", 401);

    const payload = await verifyToken(token);
    if (!payload.sub || typeof payload.role !== "string") {
      throw new AppError("Invalid authentication token.", 401);
    }

    res.locals.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    next(new AppError("Authentication required.", 401));
  }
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
