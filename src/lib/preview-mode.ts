/** Browser-only preview. Explicit opt-out permits a separately configured backend. */
export const browserPreview = process.env.LYRISTA_BROWSER_PREVIEW === "1" || (process.env.VERCEL === "1" && process.env.LYRISTA_BROWSER_PREVIEW !== "0");
