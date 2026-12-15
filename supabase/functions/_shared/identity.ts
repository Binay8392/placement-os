import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.10.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

export async function authorize(req: Request, cors: HeadersInit, restrictAI = false) {
  const deny = (status: number, error: string) => Response.json({ error }, { status, headers: cors });
  const project = Deno.env.get("FIREBASE_PROJECT_ID");
  if (!project) return deny(503, "Identity provider unavailable");
  const token = req.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return deny(401, "Sign in required");
  const verified = await jwtVerify(token, keys, {
    issuer: "https://securetoken.google.com/" + project,
    audience: project,
    algorithms: ["RS256"],
    requiredClaims: ["exp", "iat", "sub", "auth_time"],
  }).catch(() => null);
  const uid = verified?.payload.sub;
  if (!uid || uid.length > 128) return deny(401, "Invalid identity");
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  if (restrictAI) {
    const { data, error } = await db
      .from("coding_locks")
      .select("expires_at")
      .eq("user_id", uid)
      .gt("expires_at", new Date().toISOString())
      .limit(1);
    if (error || !data) return deny(503, "Cannot verify assessment status");
    if (data.length) return deny(403, "AI locked until the assessment window ends");
  }
  return { uid, db };
}
