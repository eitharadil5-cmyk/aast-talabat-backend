import type { Request, Response } from "express";
import { assets, indexHtml } from "./spa.js";

// Decode once per instance, not per request.
const decoded = new Map<string, { type: string; body: Buffer }>();
for (const [url, a] of Object.entries(assets)) {
  decoded.set(url, { type: a.type, body: Buffer.from(a.body, "base64") });
}

/** Serves the built website: real files by path, otherwise index.html (client-side routing). */
export function serveSpa(req: Request, res: Response): void {
  const file = decoded.get(req.path);
  if (file) {
    // Vite fingerprints everything under /assets/, so it is safe to cache forever.
    res.setHeader(
      "Cache-Control",
      req.path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=300"
    );
    res.type(file.type).send(file.body);
    return;
  }
  // A missing /assets/* file must be a real 404, not HTML (a stale tab would otherwise
  // try to run index.html as JavaScript).
  if (req.path.startsWith("/assets/")) {
    res.status(404).type("text/plain").send("Not found");
    return;
  }
  res.setHeader("Cache-Control", "no-cache");
  res.type("html").send(indexHtml);
}
