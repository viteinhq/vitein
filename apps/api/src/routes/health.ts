import { sql } from '@vitein/db-schema';
import { type Context, Hono } from 'hono';
import { db, dbConnectionString } from '../infra/db.js';
import type { AppVariables, Env } from '../types/env.js';

type DbStatus = 'connected' | 'unavailable' | 'error' | 'skipped';

export const healthRoute = new Hono<{ Bindings: Env; Variables: AppVariables }>();

healthRoute.get('/', async (c) => {
  // Shallow by default: do NOT touch the DB. A `SELECT 1` on every health
  // poll keeps Neon's compute from autosuspending — at a 60s monitor
  // interval that pins the compute awake 24/7 and burns the Free-plan
  // compute-hour budget. The deep probe is opt-in via `?deep=1` and is
  // meant to be polled sparingly (≥ 10 min). See docs/ops/uptime-monitors.md.
  const deepParam = c.req.query('deep');
  const deep = deepParam === '1' || deepParam === 'true';
  return c.json({
    status: 'ok',
    environment: c.env.ENVIRONMENT,
    db: deep ? await pingDb(c) : 'skipped',
    ts: new Date().toISOString(),
    buildSha: c.env.BUILD_SHA ?? null,
    buildStamp: c.env.BUILD_STAMP ?? null,
  });
});

async function pingDb(c: Context<{ Bindings: Env; Variables: AppVariables }>): Promise<DbStatus> {
  if (!dbConnectionString(c.env)) return 'unavailable';
  try {
    await db(c).execute(sql`select 1`);
    return 'connected';
  } catch (err) {
    c.var.logger.warn('health_db_ping_failed', { err: err as Error });
    return 'error';
  }
}
