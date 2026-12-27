// GET /api/health: tells you whether the site is up and whether its backend (Supabase) answers.
// Vercel serverless function. Needs the same two env vars as the app.
// 200 = ok, 503 = the backend is down or not configured.
module.exports = async function handler(req, res) {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const started = Date.now();
  let db = 'not_configured';
  if (url && key) {
    try {
      const r = await fetch(`${url}/auth/v1/health`, { headers: { apikey: key }, signal: AbortSignal.timeout(4000) });
      db = r.ok ? 'ok' : `error_${r.status}`;
    } catch {
      db = 'unreachable';
    }
  }
  const ok = db === 'ok';
  res.setHeader('Cache-Control', 'no-store');
  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'degraded',
    db,
    latencyMs: Date.now() - started,
    time: new Date().toISOString(),
  });
};
