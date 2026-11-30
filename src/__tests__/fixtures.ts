/**
 * Test credentials shared by all unit tests.
 *
 * These are NON-REAL placeholder values used only to exercise signing / config
 * logic locally (no network calls). Integration tests that talk to a real
 * environment live under tests/integration/ and read credentials from env vars
 * only — never bake real app secrets into the source tree.
 */
import type { SDKConfig } from '../types';

export const TEST_ENV = process.env.TEST_ENV || 'testing';

export const TEST_BASE_URL =
  process.env.CREGIS_BASE_URL ||
  (TEST_ENV === 'testing'
    ? 'https://custody-sit.cregis.ae/openplatform'
    : 'http://127.0.0.1:1000');

export const TEST_APP_ID =
  process.env.CREGIS_APP_ID || '00000000-0000-4000-8000-000000000000';

export const TEST_APP_SECRET =
  process.env.CREGIS_APP_SECRET || 'test-app-secret';

export const TEST_AUTHORIZATION_ID =
  process.env.CREGIS_AUTHORIZATION_ID || '11111111-1111-4111-8111-111111111111';

/** Build an SDKConfig using the real test credentials. */
export function makeConfig(overrides: Partial<SDKConfig> = {}): SDKConfig {
  return {
    baseUrl: TEST_BASE_URL,
    appId: TEST_APP_ID,
    appSecret: TEST_APP_SECRET,
    ...overrides,
  };
}
