// Placeholder. `npm run build` (scripts/build-frontend.mjs) overwrites this file with the
// built frontend so the API function can serve the website itself.
export interface StaticAsset {
  type: string;
  /** base64-encoded file contents */
  body: string;
}

export const indexHtml: string =
  "<!doctype html><html><head><meta charset=\"utf-8\"><title>AAST Talabat</title></head><body><p>Frontend not built. Run <code>npm run build</code>.</p></body></html>";

export const assets: Record<string, StaticAsset> = {};
