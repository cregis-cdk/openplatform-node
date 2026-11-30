/**
 * Integration Test Helpers
 *
 * Environment-driven base URL and health path:
 *   TEST_ENV=local    → http://127.0.0.1:1000/health
 *   TEST_ENV=beta     → https://custody.cregis.ae/openplatform/api/health
 *   TEST_ENV=testing  → https://custody-sit.cregis.ae/openplatform/api/health
 */
import { CregisSDK } from '../../src';

export const TEST_ENV = process.env.TEST_ENV || 'local';

export const BASE_URL = TEST_ENV === 'testing'
  ? 'https://custody-sit.cregis.ae/openplatform'
  : TEST_ENV === 'beta'
    ? 'https://custody.cregis.ae/openplatform'
    : 'http://127.0.0.1:1000';

/** Health endpoint path differs per deployment (local `/health`, SIT `/api/health`). */
export const HEALTH_PATH = process.env.CREGIS_HEALTH_PATH
  || (TEST_ENV === 'local' ? '/health' : '/api/health');

/**
 * Credentials are env-only — never bake real app secrets into the source tree.
 * Provide them via CREGIS_APP_ID / CREGIS_APP_SECRET / CREGIS_AUTHORIZATION_ID
 * (see the header of this file). When absent, integration tests skip.
 */
export const APP_ID = process.env.CREGIS_APP_ID || '';
export const APP_SECRET = process.env.CREGIS_APP_SECRET || '';
export const AUTHORIZATION_ID = process.env.CREGIS_AUTHORIZATION_ID || '';

/** True when the credentials required to run integration tests are present. */
export const CREDENTIALS_CONFIGURED = Boolean(APP_ID && APP_SECRET);

/**
 * Resource key exposed to the custody backend. Must already be provisioned on
 * the custody side for APP_ID — the gateway forwards it as the resource key,
 * so an arbitrary string yields THIRD_PARTY_RESOURCE_KEY_NOT_EXISTS (400103).
 */
export const RESOURCE_KEY = process.env.CREGIS_RESOURCE_KEY || '';

/** Unit / account used by write-oriented tests (provisioned on the custody side) */
export const TREASURY_UNIT_ID = Number(process.env.CREGIS_UNIT_ID || 80);

/**
 * Check if the API service is reachable via its health endpoint
 */
export async function healthCheck(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(`${BASE_URL}${HEALTH_PATH}`, {
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    return res.status === 200;
  } catch {
    return false;
  }
}

/**
 * Create a configured CregisSDK instance for integration tests
 */
export function createSDK(): CregisSDK {
  if (!CREDENTIALS_CONFIGURED) {
    throw new Error(
      'Integration credentials not set. Export CREGIS_APP_ID and CREGIS_APP_SECRET ' +
        '(and CREGIS_AUTHORIZATION_ID / CREGIS_RESOURCE_KEY as needed) before running integration tests.',
    );
  }
  return new CregisSDK({
    baseUrl: BASE_URL,
    appId: APP_ID,
    appSecret: APP_SECRET,
  });
}

/**
 * Print diagnostic info on test failure
 */
export function printDiagnostic(error: unknown, method?: string) {
  console.error('========================================');
  console.error('[Integration Test Failure]');
  console.error(`Base URL: ${BASE_URL}`);
  console.error(`Test Env: ${TEST_ENV}`);
  if (method) console.error(`Method: ${method}`);
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  console.error('========================================');
}
