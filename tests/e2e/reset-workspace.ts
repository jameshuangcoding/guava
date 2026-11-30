import { neonConfig, Pool } from "@neondatabase/serverless";
import ws from "ws";

// Empties a workspace database from a Playwright spec, through Neon's local
// proxy like the app. lib/neon-config.ts is server-only, so Playwright can't
// import it (or tests/integration/reset.ts); this repeats its proxy setup.
export async function resetWorkspace(url: string) {
  const proxy = process.env.NEON_LOCAL_PROXY!;
  neonConfig.webSocketConstructor = ws;
  neonConfig.wsProxy = `${proxy}/v2`;
  neonConfig.useSecureWebSocket = false;
  const pool = new Pool({ connectionString: url });
  try {
    await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
  } finally {
    await pool.end();
  }
}
