import { NextFunction, Request, Response } from "express";
import { ZodError, z } from "zod";

export class AppError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: "Route not found." });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (res.headersSent) return;

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: "Invalid request data.",
      details: z.treeifyError(err)
    });
  }

  const e = err as { status?: number; type?: string; code?: string } | null;

  // Malformed JSON / oversized body from express.json()
  if (e?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Malformed JSON body." });
  }
  if (e?.type === "entity.too.large") {
    return res.status(413).json({ error: "Request body too large." });
  }

  // PostgreSQL errors that are the client's fault, not ours
  if (e?.code === "22P02") return res.status(400).json({ error: "Invalid identifier or value." });
  if (e?.code === "23505") return res.status(409).json({ error: "Resource already exists." });
  if (e?.code === "23503") return res.status(400).json({ error: "Referenced resource does not exist." });
  if (e?.code === "23514") return res.status(400).json({ error: "Value violates a constraint." });

  console.error(err);
  return res.status(500).json({ error: "Internal server error." });
}
