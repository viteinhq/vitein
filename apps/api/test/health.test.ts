import { describe, expect, it } from 'vitest';
import { healthRoute } from '../src/routes/health.js';

interface HealthResponse {
  status: string;
  environment: string;
  db: 'connected' | 'unavailable' | 'error' | 'skipped';
  ts: string;
}

describe('/v1/health', () => {
  it('is shallow by default: db is skipped, never probed', async () => {
    const res = await healthRoute.request('/', undefined, {
      ENVIRONMENT: 'dev',
    });
    expect(res.status).toBe(200);
    const body: HealthResponse = await res.json();
    expect(body.status).toBe('ok');
    expect(body.environment).toBe('dev');
    // Shallow path must not touch the DB — even with DATABASE_URL absent it
    // reports `skipped`, not `unavailable` (which would mean it tried).
    expect(body.db).toBe('skipped');
    expect(() => new Date(body.ts).toISOString()).not.toThrow();
  });

  it('probes the DB when ?deep=1 is passed', async () => {
    const res = await healthRoute.request('/?deep=1', undefined, {
      ENVIRONMENT: 'dev',
    });
    expect(res.status).toBe(200);
    const body: HealthResponse = await res.json();
    expect(body.status).toBe('ok');
    // No DATABASE_URL configured in this test env → the deep probe reports
    // unavailable, proving the deep path actually evaluates DB connectivity.
    expect(body.db).toBe('unavailable');
  });

  it('accepts ?deep=true as well', async () => {
    const res = await healthRoute.request('/?deep=true', undefined, {
      ENVIRONMENT: 'dev',
    });
    const body: HealthResponse = await res.json();
    expect(body.db).toBe('unavailable');
  });
});
