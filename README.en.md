<p align="center">English | <a href="./README.md">简体中文</a></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/cregis-cdk/.github/main/assets/logo-horizontal-white.svg">
    <img src="https://raw.githubusercontent.com/cregis-cdk/.github/main/assets/logo-horizontal.svg" width="320" alt="Cregis CDK">
  </picture>
</p>

<p align="center">
  <a href="https://cregis-cdk.github.io">Website</a> ·
  <a href="https://github.com/cregis-cdk">GitHub Organization</a> ·
  <a href="https://github.com/cregis-cdk/openplatform-node">Node.js SDK</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License MIT">
  <img src="https://img.shields.io/badge/node-%3E%3D18-339933.svg" alt="Node.js >= 18">
  <img src="https://img.shields.io/badge/npm-%40cregis--cdk%2Fopenplatform--node-cb3837.svg" alt="npm @cregis-cdk/openplatform-node">
</p>

---

# Cregis OpenPlatform Node.js SDK

The official Node.js SDK (server-side) for the Cregis Custody OpenPlatform, aimed at backend projects integrating **OAuth authorization, Treasury Units, address management, coins and fund control, payout and pooling, approval tasks, merchant / user / Board, transaction record queries, and callback verification**.

Covers **26 business APIs**, plus callback verification `onCallback` and configuration lookup `getConfig`.

**Current version: 1.5.3** (see [Version & Changelog](#version--changelog) for changes)

## Introduction

**Feature Highlights**

- **Native TypeScript types**: full request / response types are defined and published with the package (`dist/*.d.ts`).
- **Automatic signing**: Basic (OAuth, merchant registration) and Resource (business APIs carrying `authorizationId`) — callers don't need to compute signatures by hand.
- **Recursive key sorting**: keys in nested objects and arrays of objects are sorted recursively before serialization, consistent with the gateway's verification logic.
- **Unified error model**: all exceptions are unified as `SDKError`, preserving the original gateway / Custody business code `apiCode`, constant name `apiConstant`, and `traceId`.
- **Custody business code registry**: built-in constants, English/Chinese meanings, categories, and retryability for 35 business codes.
- **Unified paginated responses**: list APIs uniformly return `PaginatedResponse<T>`.
- **Callback verification**: `onCallback` validates `X-App-Id`, the `X-Timestamp` time window, and the HMAC-SHA256 signature; supports async handlers.
- **Runtime**: Node.js >= 18.

## Access Modes & Vault Environment

The OpenPlatform supports three access modes. **The vault runtime environment (TEE) is determined by how the enterprise is created and by the authorizing entity**:

| Access Mode | Identity Relationship | Authorization & Invocation | Who Decides the Vault Environment |
| --- | --- | --- | --- |
| 1. Target enterprise authorizes developer to operate on its behalf | Developer has no Custody enterprise identity; target enterprise does | Target enterprise authorizes on the authorization page; developer uses `authorizationId` to create treasury units, initiate payouts, etc. on behalf of the target enterprise | Target enterprise (its own enterprise environment in Custody) |
| 2. Developer has its own enterprise, creates treasury units for target customers to use | Developer has a Custody enterprise identity; target customer does not need one | Developer enterprise authorizes its own app, then creates treasury units for target customers to use directly | Developer enterprise (DEDICATED enterprises use an independent TEE) |
| 3. Developer has its own enterprise, creates enterprises on behalf of target customers | Developer has a Custody enterprise identity; customer enterprises are created by the platform on its behalf | Host enterprise (developer's own enterprise) completes authorization first, then calls `registerMerchant` to create customer enterprises, vaults, and projects | Host enterprise authorization determines the sharing scope (see below) |

**Vault Runtime Environment (TEE) Notes**

- Enterprises created **directly through the Custody platform** are **DEDICATED enterprises** and have an independent TEE environment.
- Enterprises created through the **third-party platform API** (`merchant/register`) are all of the **SHARED shared TEE type**, with two sharing modes:
  - **Public security domain**: when no independent DEDICATED enterprise provides a TEE environment, the enterprise shares the platform's public TEE security environment.
  - **Private security domain**: when the service provider (developer) has registered a DEDICATED enterprise in Custody, the enterprises it creates on behalf of merchants share that independent TEE (private security domain).
- In mode 3, the environment of hosted enterprises is determined automatically by the host enterprise authorization — no environment parameters are needed.
- Corresponding SDK methods: authorization `sdk.getAuthorizationUrl(...)`; mode 3 enterprise creation `sdk.registerMerchant(request, authorizationId)`.

---

## Table of Contents

- [Introduction](#introduction)
- [Access Modes & Vault Environment](#access-modes--vault-environment)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Authentication & Signing](#authentication--signing)
  - [Two Signing Modes](#two-signing-modes)
  - [Signing Rules](#signing-rules)
- [API Reference](#api-reference)
  - [OAuth Authorization](#oauth-authorization)
  - [Merchant / User / Board](#merchant--user--board)
  - [Treasury Unit](#treasury-unit)
  - [Address Management](#address-management)
  - [Coins / Fund Control / Whitelist](#coins--fund-control--whitelist)
  - [Payout & Pooling](#payout--pooling)
  - [Task Approval](#task-approval)
  - [Transaction & Fund Record Queries](#transaction--fund-record-queries)
  - [Data Types](#data-types)
- [Callback Verification](#callback-verification)
- [Error Handling](#error-handling)
- [Environment URLs](#environment-urls)
- [Version & Changelog](#version--changelog)
- [Related Links](#related-links)
- [License](#license)

---

## Requirements

| Item | Requirement |
|----|------|
| Node.js | >= 18.0.0 (`engines` in `package.json`) |
| Package manager | npm / yarn / pnpm all supported |
| TypeScript | >= 5 (optional; types ship with the package) |
| Network | Must be able to reach the OpenPlatform gateway `baseUrl` (local / SIT / production — see [Environment URLs](#environment-urls)) |

## Installation

```bash
npm install @cregis-cdk/openplatform-node
```

## Quick Start

```typescript
import {
  CregisCdkClient,
  SDKError,
  SDKErrorCode,
} from '@cregis-cdk/openplatform-node';

const sdk = new CregisCdkClient({
  baseUrl: 'https://custody-sit.cregis.ae/openplatform', // SIT
  appId: 'your-app-id-uuid',
  appSecret: 'your-app-secret',
});

async function main() {
  // 1. Generate the authorization URL and hand it to the frontend to open (the authorization page / Web SDK gets the authorizationId after the user consents)
  const { authorizeUrl } = await sdk.getAuthorizationUrl({
    permissions: ['read'],
    state: 'csrf-state',
    callback: 'https://your-app.com/oauth/callback',
    token: 'user-42-order-1', // developer-defined token for identity mapping
  });
  console.log('Open in browser to authorize:', authorizeUrl);

  // 2. After authorization succeeds, save authorizationId on the business side (first argument of every business API)
  const authorizationId = process.env.CREGIS_AUTHORIZE_ID!;

  // 3. Query treasury units and their accounts
  const units = await sdk.listTreasuryUnits(authorizationId);
  const unit = units[0];
  const accounts = await sdk.listUnitAccount(authorizationId, unit.id);
  const payin = accounts.find((a) => a.type === 'PAYIN');
  if (!payin) throw new Error('no PAYIN account in this unit');

  // 4. Create an address for the receiving account, as the source address of this payout
  const created = await sdk.createUnitAddress(authorizationId, {
    unitId: unit.id,
    accountType: payin.type,
    coinId: payin.coinId,
    network: payin.network,
    number: 1,
  });
  const fromAddress = created[0].address;

  // 5. Initiate a payout: returns an approval task (taskId) that must be signed and then submitted
  const task = await sdk.createPayout(authorizationId, {
    unitId: unit.id,
    fromAccountId: payin.id,
    fromAddress,
    payTo: [{ to: '0x0000000000000000000000000000000000000000', amount: 100 }],
    coinId: payin.coinId,
    network: payin.network,
    orderId: 'ORDER-20261224-001',
    merchantType: 'NON_FINANCIAL_CORPORATE',
  });

  // 6. Submit the approval task
  await sdk.submitTask(authorizationId, task.taskId, { confirmed: true });
  console.log('payout task submitted:', task.taskId);
}

main().catch((error) => {
  if (error instanceof SDKError) {
    console.error('SDK error:', {
      code: error.code,
      apiCode: error.apiCode,
      apiConstant: error.apiConstant,
      message: error.message,
      retryable: error.isRetryable,
      traceId: error.details?.traceId,
    });
    if (error.code === SDKErrorCode.API_UNAUTHORIZED) {
      // Authorization expired / signature rejected
    }
  } else {
    console.error(error);
  }
  process.exit(1);
});
```

> `authorizationId` is returned by the authorization page / Web SDK after the user completes authorization (global event `authorization_succeed`) and should be saved by the business backend. `POST /api/thirdparty/oauth/verify` is an internal endpoint of the Custody backend callback gateway, not a developer API; the SDK does not provide a corresponding method.

## Configuration

```typescript
new CregisCdkClient(config: SDKConfig)
```

| Parameter | Type | Required | Default | Description |
|------|------|------|------|------|
| `baseUrl` | `string` | Yes | — | Gateway URL, e.g. `https://custody-sit.cregis.ae/openplatform` (no trailing slash) |
| `appId` | `string` | Yes | — | App ID (must be a valid UUID) |
| `appSecret` | `string` | Yes | — | App secret |
| `timeout` | `number` | No | `30000` | Request timeout (milliseconds) |
| `debug` | `boolean` | No | — | Print debug info (callback verification logs, etc.) |
| `callbackTimestampToleranceMs` | `number` | No | `300000` | Allowed clock skew (ms) for the callback `X-Timestamp`; `0` disables the time-window check |

Invalid configuration throws `SDKError` at construction time: `CONFIG_MISSING_BASE_URL` / `CONFIG_MISSING_APP_ID` / `CONFIG_MISSING_APP_SECRET` / `CONFIG_INVALID_APP_ID`.

```typescript
sdk.getConfig(); // => { baseUrl, appId, timeout, debug } (does not include appSecret)
```

## Authentication & Signing

The request body is uniformly `{ basic, business }`. `basic` is generated automatically by the SDK (`appId` / `timestamp` / `nonce` / `signature`; Resource signatures additionally carry `authorizationId`).

### Two Signing Modes

| Scenario | Signature String | APIs |
|------|--------|----------|
| Basic | `MD5(appSecret + appId + timestamp + nonce + MD5(business))` | `getAuthorizationUrl`, `registerMerchant` without `authorizationId` |
| Resource | `MD5(appSecret + appId + authorizationId + timestamp + nonce + MD5(business))` | All other business APIs (including `registerMerchant` with `authorizationId`) |

### Signing Rules

- Before serializing `business`, **sort keys recursively**: object keys are sorted lexicographically; array element order is preserved, but objects inside arrays are also sorted. Requests containing arrays of objects (`coinIds`, `primaryManager`, `payTo`, etc.) rely on this behavior to pass signature verification.
- `timestamp` is Unix **seconds**; the gateway allows ±5 minutes; `nonce` is randomly generated per request (CSPRNG, 32 characters).
- Request headers include `User-Agent` and `X-SDK-Name` / `X-SDK-Version` / `X-SDK-Language` so the gateway can record the SDK identity.

## API Reference

All methods are called on a `CregisCdkClient` instance exported from `@cregis-cdk/openplatform-node`. Unless stated otherwise, the first parameter is `authorizationId`, and paths are gateway-relative paths (POST).

### OAuth Authorization

> The authorization page language is carried by the returned `authorizeUrl`: the gateway writes a `language` parameter based on the request language (`Accept-Language`, `zh` / `en`), and the authorization page follows it automatically — no extra parameter is needed.

| Method | Returns | Gateway Path | Signature |
|------|------|----------|------|
| `getAuthorizationUrl(params)` | `GetAuthorizationUrlResult` | `/api/thirdparty/oauth/authorizeUrl` | Basic |

```typescript
sdk.getAuthorizationUrl(params: {
  permissions: string[];    // Requested permissions (e.g. ['read']); the gateway joins them into the URL's permissions
  state: string;            // Anti-CSRF state value, written into the authorization URL as-is
  token: string;            // Developer-defined token used for identity mapping
  callback?: string;        // Callback notification URL after successful authorization
  redirectUri?: string;     // Deprecated (no longer sent since 1.1.0); use callback instead
}): Promise<{ authorizeUrl: string; expiresIn: number }>
```

Returns `authorizeUrl` (hand it to the frontend to open) and `expiresIn` (seconds, default 7200).

### Merchant / User / Board

| Method | Returns | Gateway Path | Signature |
|------|------|----------|------|
| `registerMerchant(request, authorizationId?)` | `MerchantRegisterResult` | `/api/thirdparty/merchant/register` | Basic or Resource |
| `addUser(authorizationId, request)` | `ConsoleUser` | `/api/thirdparty/user/add` | Resource |
| `initBoard(authorizationId, request)` | `MerchantBoard` | `/api/thirdparty/board/init` | Resource |
| `updateBoard(authorizationId, request)` | `WCCIPCmdAuditTask` | `/api/thirdparty/board/update` | Resource |

#### `registerMerchant(request, authorizationId?)`

`authorizationId` is optional:

- **Omitted**: uses Basic signing and does not need `authorizationId`.
- **Provided**: switches to Resource signing and carries it in `basic.authorizationId`; the gateway determines the ownership from the authorization record. A typical scenario is hosting a customer enterprise's vault in that enterprise's enabled **DEDICATED enterprise TEE environment** — just pass the `authorizationId` corresponding to that enterprise.

```typescript
const result = await sdk.registerMerchant({
  legalName: 'Example Trading Co.',
  alias: 'example-trading',
  email: 'ops@example.com',
  jurisdiction: 'AE',
  entityType: 'NON_FINANCIAL_CORPORATE',
  networks: ['ethereum', 'tron'],
  owner: { email: 'owner@example.com', password: 'Str0ng!Passw0rd' },
});
// result.ecode / result.vaultCode / result.authorizedId / result.alreadyExists
```

| Field | Type | Required | Description |
|------|------|------|------|
| `legalName` | `string` | Yes | Enterprise legal name (jointly unique with source, idempotent) |
| `alias` | `string` | No | Third-party-side enterprise identifier |
| `email` | `string` | No | Enterprise contact email |
| `dbaName` | `string` | No | Trading name |
| `jurisdiction` | `string` | No | ISO3166-1 jurisdiction |
| `registrationNumber` | `string` | No | Registration number |
| `dateOfIncorporation` | `string` | No | Date of incorporation |
| `taxId` | `string` | No | Tax ID |
| `entityType` | `string` | No | Entity type |
| `networks` | `string[]` | No | Networks for initializing the vault; defaults to all networks supported by the platform |
| `owner` | `OwnerUser` | No | Inline creation of the enterprise owner (`email` + `password` required) |

Returns `MerchantRegisterResult`:

| Field | Type | Description |
|------|------|------|
| `ecode` | `string` | Enterprise code |
| `vaultCode` | `string` | Vault code |
| `authorizedId` | `string \| undefined` | Gateway authorization record ID (i.e. `authorizationId`), usable directly as `authorizationId` for subsequent requests; returned only on first registration (idempotency miss) |
| `resourceAccessKey` | `string \| null \| undefined` | Enterprise-level access key (upstream field); stripped when called through the gateway |
| `alreadyExists` | `boolean` | Whether the request hit idempotency (already exists) |
| `merchant` | `Merchant` | Enterprise details |

#### `addUser(authorizationId, request)`

```typescript
sdk.addUser(authorizationId, request: {
  email: string;
  password: string;
  publicKey?: string;   // Once bound, can be used as a vault signer
  ecode?: string;       // Omit to only create a user; if provided, must match the enterprise of the current key
  role?: UserRole;      // MERCHANT_STAFF | MERCHANT_OWNER | MERCHANT_ADMIN | MERCHANT_FUND_OPERATOR | MERCHANT_ANYCALL_OPERATOR
}): Promise<ConsoleUser>
```

Returns `ConsoleUser` (`id` / `email` / `pk` / `state` / `ecode` / `apiFlag` / `isSetPassword`, etc.). Repeated calls with the same email are idempotent.

#### `initBoard(authorizationId, request)`

```typescript
sdk.initBoard(authorizationId, request: {
  guardians: string[];   // Guard squad members (email or public key)
  threshold: number;     // Approval threshold, 0 < threshold <= guardians.length
  lang?: LangCode;
  note?: string;
}): Promise<MerchantBoard>
```

Returns `MerchantBoard`: `id`, `ecode`, `projectId`, `userInfos` (`StaffDTO[]`), `threshold`, `status`, `creatorUserId`, `createTime`, `updateTime`.

#### `updateBoard(authorizationId, request)`

```typescript
sdk.updateBoard(authorizationId, request: {
  guardians?: string[];      // Member public keys; omit to keep the existing members
  threshold?: number;        // Approval threshold
  businessId?: string;       // Third-party business id; if omitted, generated by custody
  lang?: LangCode;
  note?: string;
  validUntilTime?: number;   // Signature validity period, in **minutes** (custody default 1440)
}): Promise<WCCIPCmdAuditTask>
```

Unlike `initBoard`, this API returns an **approval task** rather than a board: changes take effect only after collecting signatures according to the board threshold. The response structure is the same as `createPayout` / `updateWhitelist`.

### Treasury Unit

| Method | Returns | Gateway Path |
|------|------|----------|
| `createTreasuryUnit(authorizationId, request)` | `CreateTreasuryUnitResponse` (= `TreasuryUnit`) | `/api/thirdparty/treasury/create` |
| `createCustomUnit(authorizationId, request)` | `TreasuryUnit` | `/api/thirdparty/treasury/create-custom` |
| `listTreasuryUnits(authorizationId, options?)` | `TreasuryUnit[]` | `/api/thirdparty/treasury/list` |
| `listUnitAccount(authorizationId, unitId)` | `UnitAccount[]` | `/api/thirdparty/treasury/list-unit-account/{unitId}` |

#### `createTreasuryUnit(authorizationId, request)`

```typescript
const unit = await sdk.createTreasuryUnit(authorizationId, {
  unitName: 'Payment Unit',
  businessScope: 'DEDICATED_ACCOUNT',   // DEDICATED_ACCOUNT | OMNIBUS_ACCOUNT | OPEN_API_PROXY
  topology: 'SINGLE_GENERAL',           // ORBIT | SINGLE_GENERAL | QUAD_SMART_ISOLATION
  businessPurpose: 'payment processing',
  coinIds: [{ coinId: 'CLCC', network: 'ethereum-sepolia' }],
  primaryManager: [{ coinId: 'CLCC', fundControlRules: [rule] }],
  payoutManager: [{ coinId: 'CLCC', fundControlRules: [rule] }],
  thirdPartyEcode: '1542',
});
// unit.id is the unitId for subsequent APIs
```

| Field | Type | Required | Description |
|------|------|------|------|
| `unitName` | `string` | Yes | Unit name |
| `businessScope` | `BusinessScope` | Yes | Business type |
| `topology` | `Topology` | Yes | Ledger topology |
| `coinIds` | `CoinInfo[]` | Yes | Coins and networks |
| `primaryManager` | `FundControl[]` | Yes | Primary account fund managers |
| `payoutManager` | `FundControl[]` | Yes | Payout account fund managers |
| `businessPurpose` | `string` | No | Business purpose |
| `autoSignUrl` | `string` | No | Auto-sign-in URL |
| `primaryWhiteList` | `WhiteListCreateRequest[]` | No | Primary account payout whitelist |
| `primaryAnycallRules` / `payinAnycallRules` / `payoutAnycallRules` | `AnyCallRule[]` | No | General call controls |
| `thirdPartyEcode` | `string` | No | Third-party platform ecode |
| `remark` | `string` | No | Remark |

Returns `TreasuryUnit` (`id` is the `unitId`, includes `ecode` / `coinIds` / `accounts` / `status` / `creationType`, etc.).

> If it returns `400 Invalid request parameter format`, the custody backend's validation of `coinIds` / manager failed; this error is produced by custody and passed through verbatim by the gateway and SDK — adjust according to the backend's latest request requirements.

#### `createCustomUnit(authorizationId, request)`

```typescript
sdk.createCustomUnit(authorizationId, request: {
  unitName: string;
  coinIds: CoinInfo[];
  fundControls: FundControl[][];      // One set of fund controls per account
  topology?: Topology;
  businessScope?: BusinessScope;
  isSmart?: boolean;
  businessPurpose?: string;
  customUnitDTOs?: CustomUnitDTO[];   // { accountName, accountType }
  whitelistRules?: WhitelistRule[];
  thirdPartyEcode?: string;
  remark?: string;
}): Promise<TreasuryUnit>
```

#### `listTreasuryUnits(authorizationId, options?)`

```typescript
sdk.listTreasuryUnits(authorizationId, options?: {
  pageSize?: number;
  pageNum?: number;
  sortFields?: string;
}): Promise<TreasuryUnit[]>
```

Returns an **array (no pagination wrapper)**; `TreasuryUnit` includes `id`, `ecode`, `name`, `topology`, `coinIds`, `accounts`, `status`, `creationType`, etc.

#### `listUnitAccount(authorizationId, unitId)`

```typescript
sdk.listUnitAccount(authorizationId, unitId: number): Promise<UnitAccount[]>
```

Key `UnitAccount` fields: `id` (account ID, used as `cusAccountId` / `fromAccountId` in subsequent APIs), `type` (`PRIMARY` / `PAYIN` / `PAYOUT` / `QUARANTINE` …), `coinId`, `network`, `balance`, `freezeBalance`, `holdBalance`, `income`, `outcome`, `accountType` (vault account type), `vaultAccountId`.

> When calling address, payout, and similar APIs, `coinId` / `network` should come from this account list.

### Address Management

| Method | Returns | Gateway Path |
|------|------|----------|
| `getTreasuryUnitAddress(authorizationId, request)` | `PaginatedResponse<ProjectUnitAccountAddress>` | `/api/thirdparty/treasury/address` |
| `getUnitAddressByAccount(authorizationId, cusAccountId, request?)` | `PaginatedResponse<ProjectUnitAccountAddress>` | `/api/thirdparty/treasury/address-by-account/{cusAccountId}` |
| `createUnitAddress(authorizationId, request)` | `AccountAddressVO[]` | `/api/thirdparty/treasury/create-unit-address/{unitId}/{accountType}/{network}/{coinId}/{number}` |
| `createUnitAddressByAccount(authorizationId, cusAccountId, number)` | `AccountAddressVO[]` | `/api/thirdparty/treasury/create-unit-address-by-account/{cusAccountId}/{number}` |

**Address Query Parameters (`GetUnitAddressRequest`)**

| Parameter | Type | Required | Description |
|------|------|------|------|
| `unitId` | `number` | Yes | Treasury unit ID |
| `accountType` | `AccountType` | See note | Account type; backend returns 500 if omitted |
| `coinId` | `string` | See note | Coin; returns an empty page if omitted |
| `network` | `string` | See note | Network; returns an empty page if omitted |
| `pageNum` / `pageSize` | `number` | No | Pagination |

> In practice, always pass `accountType + coinId + network` together, with values from `listUnitAccount`.

**Create Address Parameters (`CreateUnitAddressRequest`)**

| Parameter | Type | Required | Description |
|------|------|------|------|
| `unitId` | `number` | Yes | Treasury unit ID |
| `accountType` | `AccountType` | Yes | Account type (commonly `PAYIN` / `PAYOUT` / `PRIMARY`) |
| `network` | `string` | Yes | Network |
| `coinId` | `string` | Yes | Coin |
| `number` | `number` | Yes | Number of addresses to generate |

`createUnitAddressByAccount(authorizationId, cusAccountId, number)` uses path parameters and returns the list of newly created addresses; returns an empty array when the account does not exist (upstream `data: null`).

### Coins / Fund Control / Whitelist

| Method | Returns | Gateway Path |
|------|------|----------|
| `addCoins(authorizationId, request)` | `WCCIPCmdAuditTask[]` | `/api/thirdparty/treasury/add-coins` |
| `updateFundControl(authorizationId, request)` | `WCCIPCmdAuditTask` | `/api/thirdparty/treasury/fund-control-update` |
| `updateWhitelist(authorizationId, request)` | `WCCIPCmdAuditTask` | `/api/thirdparty/treasury/whitelist-update` |

All three go through the approval process and return approval tasks (`addCoins` returns an array of tasks — submit each `taskId` for approval).

```typescript
sdk.addCoins(authorizationId, request: {
  treasuryUnitId: number;
  coinIds: CoinInfo[];
  accountFundControls?: AccountFundControl[];
  note?: string;
}): Promise<WCCIPCmdAuditTask[]>

sdk.updateFundControl(authorizationId, request: {
  treasuryUnitId: number;
  cusAccountId: number;    // Required (since 1.4.0)
  fundControls: FundControl[];
  businessId?: string;     // Third-party business id; if omitted, generated by custody (since 1.5.1)
  note?: string;
}): Promise<WCCIPCmdAuditTask>

sdk.updateWhitelist(authorizationId, request: {
  treasuryUnitId: number;
  cusAccountId: number;    // Required (since 1.4.0)
  addItems?: WhiteListCreateRequest[];
  removeItems?: WhiteListCreateRequest[];
  allowListEnabled?: string;
  businessId?: string;     // Third-party business id; if omitted, generated by custody (since 1.5.1)
  lang?: LangCode;
  note?: string;
}): Promise<WCCIPCmdAuditTask>
```

Pass the returned task's `taskId` to `submitTask` to complete approval signing.

### Payout & Pooling

| Method | Returns | Gateway Path |
|------|------|----------|
| `createPayout(authorizationId, request)` | `WCCIPCmdAuditTask` | `/api/thirdparty/treasury/payout` |
| `pooling(authorizationId, request)` | `ProjectUnitTransferOutOrder` | `/api/thirdparty/treasury/pooling` |

#### `createPayout(authorizationId, request)`

```typescript
const task = await sdk.createPayout(authorizationId, {
  unitId: 80,
  fromAccountId: 123,
  fromAddress: '0x...',
  payTo: [{ to: '0x...', amount: 100 }],
  coinId: 'CLCC',
  network: 'ethereum-sepolia',
  merchantType: 'NON_FINANCIAL_CORPORATE',
  operation: 'payout',           // withdraw | allocate | payout
  orderId: 'ORDER-20261224-001',
  note: 'supplier payment',
  travelRule: {
    referenceId: 'TR-1',
    payload: { beneficiaryType: 'LEGAL', beneficiaryLegalName: 'Example Ltd' },
  },
});
// pass task.taskId to submitTask
```

| Field | Type | Required | Description |
|------|------|------|------|
| `payTo` | `PayTo[]` | Yes | Recipient list: `{ to, amount, kyaRiskScore?, ruleNames? }` |
| `unitId` | `number` | Yes | Treasury unit ID |
| `coinId` | `string` | Yes | Coin |
| `network` | `string` | Yes | Network |
| `fromAccountId` | `number` | Yes | Payout account ID (required since 1.4.0) |
| `fromAddress` | `string` | Yes | Payout address (required since 1.4.0) |
| `orderId` | `string` | Yes | Business order number (idempotency & reconciliation; required since 1.4.0) |
| `merchantType` | `MerchantType` | Yes | `NON_FINANCIAL_CORPORATE` / `REGULATED_VASP` / `INTERNAL_SYSTEM` |
| `operation` | `PayoutOperation` | No | `withdraw` / `allocate` / `payout` |
| `toCusAccountId` | `number` | No | Target account for internal transfers |
| `username` / `userId` | `string` | No | Third-party user identifier |
| `note` / `lang` / `initiator` | `string` | No | Remark / language / initiator |
| `travelRule` | `TravelRuleRequest` | No | Travel Rule information |

#### `pooling(authorizationId, request)`

```typescript
sdk.pooling(authorizationId, request: {
  unitId: number;
  fromAccountId: number;   // Pooling source account
  address: string;         // Pooling target address
  amount: number;          // Pooling threshold amount
  coinId: string;
  network: string;
  lang?: LangCode;
  note?: string;
  includes?: string[];
  excludes?: string[];
}): Promise<ProjectUnitTransferOutOrder>
```

Returns `ProjectUnitTransferOutOrder` (`orderId` / `orderState` / `taskId` / `totalAmount` / `payToList`, etc.).

> The custody backend restricts the source account (only platform-created acquiring accounts are allowed); otherwise it returns `120042 ONLY_ACQUIRING_ACCOUNT_ALLOWED`.

### Task Approval

| Method | Returns | Gateway Path |
|------|------|----------|
| `submitTask(authorizationId, taskId, request)` | `void` | `/api/thirdparty/treasury/submit-task/{taskId}` |
| `listTasks(authorizationId, options?)` | `PaginatedResponse<WCCIPCmdAuditTask>` | `/api/thirdparty/treasury/tasks` |
| `getTaskDetail(authorizationId, query)` | `WCCIPCmdAuditTask[]` | `/api/thirdparty/task/detail` |

#### `submitTask(authorizationId, taskId, request)`

```typescript
sdk.submitTask(authorizationId, taskId: string, request: {
  confirmed: boolean;
  signatures?: Record<string, string[]>;   // signer -> list of signatures
}): Promise<void>
```

On success, the gateway `data` is `null`. `taskId` comes from the return values of `createPayout` / `pooling` / `addCoins` / `updateBoard` / `updateFundControl` / `updateWhitelist`.

#### `listTasks(authorizationId, options?)`

```typescript
sdk.listTasks(authorizationId, options?: {
  pageNum?: number;        // Page number, starting from 1
  pageSize?: number;       // Page size
  businessId?: string;     // Order id
  taskType?: 'orders' | 'issues' | string;  // funds / system operations
  taskId?: string;
  state?: AuditTaskStatus | string;
}): Promise<PaginatedResponse<WCCIPCmdAuditTask>>
```

Forwards to `POST /api/thirdparty/treasury/tasks` (upstream `GET /api/third-party/list/task/{resourceAccessKey}`; the gateway converts `business` into query parameters).

`state` values: `AUDITING` / `REJECTED` / `AUDIT_REJECTED` / `AUDIT_PASSED` / `SIGNING` / `SIGN_FAILED` / `SIGN_SUCCEED` / `FAILED` / `VERIFY_SUCCEED` / `VERIFY_FAILED` / `WAITING` / `SIGN_REJECTED` / `EXPIRED`.

The response `PaginatedResponse<WCCIPCmdAuditTask>` includes `records` / `total` / `current` / `size` (upstream does not return `pages`).

#### `getTaskDetail(authorizationId, query)`

```typescript
sdk.getTaskDetail(authorizationId, query: {
  businessId: string;      // Required: business identifier (same meaning as businessId in the task list)
  taskType: 'orders' | 'issues' | string;  // Required: funds / system operations
}): Promise<WCCIPCmdAuditTask[]>
```

Forwards to `POST /api/thirdparty/task/detail` (upstream `GET /api/third-party/detail/task/{resourceAccessKey}`). Returns an **array (no pagination wrapper)**, unlike the `PaginatedResponse` from `listTasks`.

### Transaction & Fund Record Queries

The following methods all accept an optional `PaginationQuery` and return `PaginatedResponse<T>`.

| Method | Returned Element Type | Gateway Path |
|------|--------------|----------|
| `listTransferOutOrders(authorizationId, options?)` | `ProjectUnitTransferOutOrder` | `/api/thirdparty/treasury/transfer-out-orders` |
| `listTransferInOrders(authorizationId, options?)` | `ProjectUnitTransferInOrder` | `/api/thirdparty/treasury/transfer-in-orders` |
| `listActivities(authorizationId, options?)` | `ProjectUnitActivity` | `/api/thirdparty/treasury/activities` |
| `listFundRecords(authorizationId, options?)` | `ProjectUnitFundRecord` | `/api/thirdparty/treasury/fund-records` |
| `listUnitFundRecords(authorizationId, options?)` | `ProjectUnitLedgerFundRecord` | `/api/thirdparty/treasury/unit-fund-records` |

**`PaginationQuery`**

| Field | Type | Required | Description |
|------|------|------|------|
| `pageIndex` | `number` | No | Page number |
| `pageSize` | `number` | No | Page size |
| `sortFields` | `string` | No | Sort fields |
| `queryList` | `QueryCondition[]` | No | Filter conditions |

**`QueryCondition`**

| Field | Type | Required | Description |
|------|------|------|------|
| `key` | `string` | Yes | Field name |
| `value` | `string \| number \| object` | Yes | Filter value |
| `oper` | `'=' \| '!=' \| '>' \| '<' \| 'like'` | No | Comparison operator |
| `join` | `'and' \| 'or'` | No | Condition connector |

### Data Types

**Common**

**`PaginatedResponse<T>`**

| Field | Type | Required | Description |
|------|------|------|------|
| `records` | `T[]` | Yes | Current page data |
| `total` | `number` | Yes | Total count |
| `current` | `number` | Yes | Current page |
| `size` | `number` | Yes | Page size |
| `pages` | `number` | No | Total pages (not returned by some upstreams) |
| `orders` | `OrderItem[]` | No | Sort info (`{ column, asc }`) |

**Enums**

| Type | Values |
|------|------|
| `BusinessScope` | `DEDICATED_ACCOUNT` / `OMNIBUS_ACCOUNT` / `OPEN_API_PROXY` |
| `Topology` | `ORBIT` / `SINGLE_GENERAL` / `QUAD_SMART_ISOLATION` |
| `AccountType` | `FREEZE` / `DEPOSIT` / `PRIMARY` / `RECEIVABLE` / `PAYOUT` / `PAYIN` / `GENERAL_GAS` / `QUARANTINE` / `DIRTY` |
| `VaultAccountType` | `GENERAL_ACQUIRING` / `SMART_ACQUIRING` / `SMART` / `GENERAL` / `GMA` / `TMA` |
| `MerchantType` | `NON_FINANCIAL_CORPORATE` / `REGULATED_VASP` / `INTERNAL_SYSTEM` |
| `PayoutOperation` | `withdraw` / `allocate` / `payout` |
| `CreationType` | `PLATFORM` / `THIRD_PARTY` |
| `TreasuryUnitStatus` | `ACTIVATED` / `FROZEN` / `CLOSED` / `PENDING` |
| `AddressStatus` | `1` pending contract deployment / `2` contract deploying / `3` deployed and available / `4` frozen |
| `RiskLevel` | `LOW` / `MEDIUM` / `HIGH` |
| `TxType` | `TRANSFER_IN` / `TRANSFER_OUT` / `WITHDRAW` / `ALLOCATE_IN` / `ALLOCATE_OUT` / `POOL_IN` / `POOL_OUT` / `GAS_OUT` / `FEE_OUT` / `DEPLOY` |

**Treasury Unit Request Types**

**`CoinInfo`**: `coinId` (`string`, required), `network` (`string`, required)

**`FundControlRule`**: `guardians` (`string[]`), `threshold` (`string`), `perTransferLimit` (`string`), `dailyTransferLimit` (`string`), all required

**`FundControl`**: `coinId` (`string`, required), `fundControlRules` (`FundControlRule[]`, required)

**`AnyCallRule`**: `guardians` (`string[]`), `threshold` (`string`), `allowedCommands` (`string[]`), all required

**`WhiteListCreateRequest`**: `network` (required), `address` (required), `alias` (optional)

**`AccountFundControl`**: `accountId` (`number`, required, account `id`), `fundControls` (`FundControl[]`, required)

**`CustomUnitDTO`**: `accountName` (`string`), `accountType` (`VaultAccountType`)

**`WhitelistRule`**: `accounts` (`string[]`), `addresses` (`WhiteListCreateRequest[]`), both required

#### Addresses & Accounts

**`ProjectUnitAccountAddress`** (returned by address queries, alias `UnitAddress`)

| Field | Type | Required | Description |
|------|------|------|------|
| `id` | `number` | Yes | — |
| `ecode` | `string` | Yes | Enterprise code |
| `vaultCode` | `string` | Yes | Vault code |
| `projectId` | `number` | Yes | — |
| `address` | `string` | Yes | Address |
| `vaultAccountId` | `string` | Yes | TrustVault account ID |
| `cusAccountId` | `number` | Yes | Merchant account ID |
| `treasuryUnitId` | `number` | Yes | — |
| `coinId` | `string` | Yes | Coin ID |
| `network` | `string` | Yes | Network |
| `series` | `AddressSeries \| string` | No | Series (not returned in some environments) |
| `addressIndex` | `number` | Yes | Address index |
| `alias` | `string` | No | Alias |
| `isSmart` | `number` | Yes | — |
| `isContract` | `number` | Yes | Whether an address contract is deployed: 1 yes, 0 no |
| `status` | `AddressStatus \| number` | Yes | Address status: 1 pending contract deployment, 2 contract deploying, 3 deployed and available, 4 frozen |
| `accountType` | `AccountType` | Yes | Account type |
| `available` | `number` | Yes | Whether available: 1 available, 0 unavailable |
| `holdAmount` | `number` | Yes | Total amount currently held (isolated) on this address; pooling is prohibited when > 0 |
| `holdFrozen` | `number` | Yes | Whether pooling is prohibited due to held funds: 1 prohibited, 0 allowed |
| `riskLevel` | `RiskLevel \| string` | No | Risk level |
| `riskScore` | `string` | No | Risk score |
| `riskCheckTime` | `string` | No | Risk check time |
| `expireTime` | `number` | No | Validity period, in hours |
| `userId` | `string` | No | Associated user ID |
| `lastUsedTime` | `string` | No | Last used time |
| `coolingEndTime` | `string` | No | Cooling-off period end time |
| `createTime` | `string` | Yes | Created time |
| `updateTime` | `string` | Yes | Updated time |

> Some fields marked optional (`series` / `alias` / `riskLevel` / `riskCheckTime` / `expireTime` / `userId` / `lastUsedTime` / `coolingEndTime`) may not be returned in actual SIT testing.

**`AccountAddressVO`** (returned by address creation)

| Field | Type | Required | Description |
|------|------|------|------|
| `id` | `number` | Yes | — |
| `ecode` | `string` | Yes | Enterprise code |
| `vaultCode` | `string` | Yes | Vault code |
| `projectId` | `number` | Yes | — |
| `address` | `string` | Yes | Address |
| `alias` | `string` | No | Alias |
| `accountId` | `string` | No | TrustVault account ID |
| `cusAccountId` | `number` | Yes | Merchant account ID |
| `treasuryUnitId` | `number` | Yes | — |
| `coinId` | `string` | Yes | Coin ID |
| `network` | `string` | Yes | Network |
| `isSmart` | `number` | Yes | — |
| `isContract` | `number` | Yes | Whether an address contract is deployed: 1 yes, 0 no |
| `status` | `AddressStatus \| number` | Yes | Address status (same as `ProjectUnitAccountAddress.status`) |
| `holdAmount` | `number` | Yes | Total amount currently held (isolated) on this address |
| `riskLevel` | `RiskLevel \| string` | No | Risk level |
| `riskScore` | `string` | No | Risk score |
| `accountType` | `AccountType` | Yes | Account type |
| `createTime` | `string` | Yes | Created time |
| `updateTime` | `string` | Yes | Updated time |
| `balance` | `string` | Yes | Balance |

**`UnitAccount`**

| Field | Type | Required | Description |
|------|------|------|------|
| `id` | `number` | Yes | Account ID |
| `ecode` | `string` | Yes | Enterprise code |
| `vaultCode` | `string` | Yes | Vault code |
| `vaultAccountId` | `string` | Yes | Corresponding TrustVault account ID |
| `projectId` | `number` | Yes | Owning project ID |
| `treasuryUnitId` | `number` | Yes | Owning treasury unit ID |
| `accountName` | `string` | Yes | Account name |
| `fundFlowCode` | `string` | No | FundFlow code |
| `anycallCode` | `string` | Yes | Anycall code |
| `autoSignUrl` | `string` | No | Auto-sign-in URL |
| `balance` | `number` | Yes | Primary account balance |
| `freezeBalance` | `number` | Yes | Frozen balance |
| `holdBalance` | `number` | Yes | Held balance (isolated inbound funds pending compliance confirmation / review) |
| `coinId` | `string` | Yes | Managed asset type |
| `network` | `string` | Yes | Network |
| `type` | `AccountType` | Yes | Account type |
| `accountType` | `VaultAccountType` | No | Vault account type |
| `status` | `number` | Yes | Status: 0 unavailable, 1 available |
| `income` | `number` | Yes | Total inbound amount for the account |
| `outcome` | `number` | Yes | Total outbound amount for the account |
| `isSmart` | `boolean` | Yes | Whether it is a smart account |
| `remark` | `string` | No | Remark |
| `createTime` | `string` | Yes | Created time |
| `updateTime` | `string` | Yes | Updated time |

#### Transaction & Fund Record Types

**`ProjectUnitActivity`** key fields: `id`, `ecode`, `projectId`, `treasuryUnitId`, `ledgerId?`, `cusAccountId`, `accountType`, `cpAccountId?`, `coinId`, `network`, `type`, `amount`, `direction`, `orderId`, `businessId?`, `status`, `travelRuleStatus`, `kytStatus`, `kyaStatus?`, `createTime`, `updateTime`.

**`ProjectUnitTransferOutOrder`** key fields: `id`, `ecode`, `vaultCode`, `projectId`, `treasuryUnitId`, `ledgerId?`, `cusAccountId`, `address?`, `coinId`, `network`, `businessScope?`, `orderId`, `orderState`, `payToList`, `inputAmount`, `totalAmount`, `fee?`, `txId?`, `taskId?`, `callbackStatus?`, `travelRule*` / `kyt*` / `kyaRiskScore?`, `vaspDid?` / `vaspName?` / `vaspReviewStatus?`, etc.

**`ProjectUnitTransferInOrder`** key fields: `id`, `ecode`, `cusAccountId`, `address`, `coinId`, `network`, `orderId`, `txId`, `cpAddress`, `amount`, `orderState`, `type`, `initiator`, `callbackStatus?`, `travelRule*` / `kyt*`, etc.

**`ProjectUnitFundRecord`** (account-level fund records): `id`, `ecode`, `projectId`, `treasuryUnitId`, `cusAccountId`, `txId`, `orderId`, `coinId`, `network`, `fromAddr`, `toAddr`, `direction`, `amount`, `preBalance`, `postBalance`, `fee`, `txType`, `createTime`.

**`ProjectUnitLedgerFundRecord`** (unit ledger-level fund records): `id`, `ecode`, `projectId`, `treasuryUnitId`, `ledgerId`, `txId`, `orderId`, `coinId`, `network`, `amount`, `preBalance`, `postBalance`, `fee`, `txType`, `createTime`.

#### Approval Tasks

**`WCCIPCmdAuditTask`** (alias `AuditTask`)

| Field | Type | Required | Description |
|------|------|------|------|
| `id` | `number` | Yes | ID |
| `taskId` | `string` | Yes | Task ID |
| `vaultCode` | `string` | Yes | Vault code |
| `projectId` | `number` | Yes | — |
| `accountId` | `string` | Yes | Vault account ID |
| `accountType` | `VaultAccountType` | Yes | Vault account type |
| `submitter` | `string` | Yes | Submitter (customer code in third-party mode, guard squad id in two-party mode) |
| `ecode` | `string` | Yes | Enterprise code |
| `cmdType` | `string` | Yes | Command type |
| `cmdBasic` | `Record<string, unknown>` | No | Command |
| `cmdForm` | `Record<string, unknown>` | No | Command parameters |
| `businessId` | `string` | Yes | Business ID (mostly order ID) |
| `state` | `AuditTaskStatus \| string` | Yes | Task state |
| `businessType` | `string` | Yes | Business type, e.g. `SYSTEM` / `BTC_TRANSFER` |
| `taskType` | `string` | Yes | Task type (`orders` funds / `issues` system operations) |
| `createTime` | `string` | Yes | Task created time |
| `updateTime` | `string` | Yes | Task updated time |
| `signContent` | `string` | Yes | Signing content |
| `signContentKeyMapping` | `string` | Yes | Mapping of signing content |
| `total` | `number` | Yes | Total number of participants in approval |
| `threshold` | `number` | Yes | Threshold |
| `signers` | `string[]` | Yes | Task participants / reviewers / approvers, etc. |
| `algoType` | `AlgoType` | Yes | Signature algorithm |
| `initiator` | `string` | Yes | Task initiator |
| `taskOperation` | `TaskOperation \| string` | Yes | Task operation (`DEPLOY_SMART_CONTRACT` / `PAYOUT` / `WITHDRAW` / `ALLOCATE` / `SET_WHITE_LIST` / `BOARD` / `FUND_FLOW`) |
| `signersLevel` | `number` | Yes | — |
| `coinId` | `string` | Yes | — |
| `unitName` | `string` | Yes | — |
| `accountName` | `string` | Yes | — |
| `includes` | `string[]` | Yes | — |
| `sponsored` | `boolean` | Yes | — |
| `remark` | `string` | Yes | — |

## Callback Verification

### `onCallback(req, handler)`

```typescript
sdk.onCallback(
  req: CallbackRequest,
  handler: (payload: CallbackPayload, event: string | undefined) => void | Promise<void>,
): Promise<void>
```

`CallbackRequest`:

```typescript
{
  headers: {
    'x-app-id'?: string;
    'x-timestamp'?: string;    // millisecond timestamp
    'x-signature'?: string;    // "sha256=<hex>" or bare hex
    'x-event'?: string;        // present for global event callbacks
  },
  body: Record<string, unknown>; // raw callback business data
}
```

**Verification order** (if any step fails, `SDKError(SIGNATURE_INVALID)` is thrown and the handler is not called):

1. `x-app-id` / `x-timestamp` / `x-signature` are present;
2. `x-app-id` must equal the configured `appId`;
3. The difference between `x-timestamp` and the current time must not exceed `callbackTimestampToleranceMs` (default 5 minutes, `0` disables);
4. HMAC-SHA256 signature comparison (`timingSafeEqual`).

**Signature Algorithm**

```
Without event: HMAC-SHA256(appSecret, appId + "." + timestamp + "." + md5(sortedJSON(data)))
With event:    HMAC-SHA256(appSecret, appId + "." + event + "." + timestamp + "." + md5(sortedJSON(data)))
```

`sortedJSON(data)` is JSON with keys recursively sorted. Verification relies on the raw body sent by the platform: **do not** modify `req.body` before calling `onCallback` (type conversion, field filtering, removing nulls, etc.).

**Example (Express, with error handling)**

```typescript
import express from 'express';
import { CregisCdkClient, SDKError, SDKErrorCode } from '@cregis-cdk/openplatform-node';

const sdk = new CregisCdkClient({
  baseUrl: 'https://custody-sit.cregis.ae/openplatform',
  appId: process.env.CREGIS_APP_ID!,
  appSecret: process.env.CREGIS_APP_SECRET!,
});

const app = express();
app.use('/webhooks/cregis', express.json()); // keep the body sent by the platform exactly as-is

app.post('/webhooks/cregis', async (req, res) => {
  try {
    await sdk.onCallback(
      {
        headers: {
          'x-app-id': req.headers['x-app-id'] as string | undefined,
          'x-timestamp': req.headers['x-timestamp'] as string | undefined,
          'x-event': req.headers['x-event'] as string | undefined,
          'x-signature': req.headers['x-signature'] as string | undefined,
        },
        body: req.body,
      },
      async (payload, event) => {
        // Handle business logic after verification passes (recommended: idempotency by business id)
        console.log('verified callback:', event, payload);
      },
    );
    res.status(200).json({ code: 0, message: 'ok' });
  } catch (error) {
    if (error instanceof SDKError && error.code === SDKErrorCode.SIGNATURE_INVALID) {
      // Verification failed: return non-2xx so the platform retries per its policy
      res.status(401).json({ code: 40101, message: error.message });
      return;
    }
    res.status(500).json({ code: 500, message: 'internal error' });
  }
});
```

`CallbackEventType`: `authorization.created` / `authorization.revoked` / `authorization.expired` / `transaction.completed` / `transaction.failed`.

## Error Handling

All failed calls throw `SDKError`. The business code (gateway code or custody code) is preserved verbatim in `error.apiCode`; the SDK also classifies it into `error.code` and attaches the constant name, meaning, category, and retryability.

```typescript
import {
  CregisCdkClient,
  SDKError,
  SDKErrorCode,
  isCustodyError,
  isRetryableError,
} from '@cregis-cdk/openplatform-node';

try {
  await sdk.createPayout(authorizationId, request);
} catch (error) {
  if (error instanceof SDKError) {
    error.code;        // SDKErrorCode (category)
    error.apiCode;     // 400030  ← original business code
    error.apiConstant; // 'BOARD_NOT_EXIST'
    error.apiMeaning;  // English meaning
    error.category;    // 'VALIDATION' | 'STATE' | 'CAPACITY' | 'INFRA' | 'AUTH'
    error.isRetryable; // whether retryable
    error.httpStatus;  // HTTP status
    error.details;     // { apiCode, traceId }
  }
  if (isCustodyError(error)) {
    // Registered custody business code
  }
  if (isRetryableError(error)) {
    // Safe to retry
  }
}
```

### Error Code → SDK Category

| Business Code Source | `apiCode` | `code` (`SDKErrorCode`) | `isRetryable` |
|------------|-----------|--------------------------|---------------|
| Gateway | `40001` / `40002` | `VALIDATION_MISSING_REQUIRED` / `VALIDATION_INVALID_FORMAT` | No |
| Gateway | `40101`–`40107` | `API_UNAUTHORIZED` | No |
| Gateway | `40301` | `API_FORBIDDEN` | No |
| Gateway | `40401` | `API_NOT_FOUND` | No |
| Gateway | `40901` / `40902` | `API_CONFLICT` | No |
| Gateway | `42901` | `API_RATE_LIMITED` | Yes (per `Retry-After`) |
| Gateway | `500` | `API_SERVER_ERROR` (upstream non-2xx; gateway discards the upstream response body) | Yes |
| Gateway | `50001` / `50301` | `API_SERVER_ERROR` | Yes |
| Custody | `400103` | `CUSTODY_RESOURCE_NOT_EXISTS` | No |
| Custody | `300004` / `400440` | `CUSTODY_INSUFFICIENT_FUNDS` | No |
| Custody | category `VALIDATION` (e.g. `400216`, `120042`) | `CUSTODY_VALIDATION_ERROR` | No |
| Custody | category `STATE` (e.g. `400030`, `400006`) | `CUSTODY_STATE_ERROR` | No |
| Custody | category `INFRA` (e.g. `400441`, `400012`) | `CUSTODY_BUSINESS_ERROR` | **Yes** |
| Custody | other registered codes | `CUSTODY_BUSINESS_ERROR` | See table below |
| Unknown | other `4xxxx` | `API_ERROR` | No |
| Transport layer | — (no `apiCode`) | `HTTP_TIMEOUT` / `HTTP_NETWORK_ERROR` / `HTTP_REQUEST_FAILED` | Yes |

> Categories are not inferred from code ranges: `300004` is the only 3xxxx business code, and `120042` is an upstream rule code. For precise checks, use `error.apiConstant` (e.g. `'BOARD_NOT_EXIST'`) or `CustodyErrorCode` constants.

### Helper Functions

| Function | Description |
|------|------|
| `isCustodyError(error)` | Whether it is a registered custody business code |
| `isRetryableError(error)` | Safely reads `error.isRetryable` (returns `false` for non-`SDKError`) |
| `getCustodyErrorInfo(code)` | Returns `{ constant, meaning (English), meaningZh (original Chinese), category, retryable }` |
| `CustodyErrorsByRoute[routeId]` | List of business codes a given gateway endpoint may return |
| `CustodyErrorCode` | Business code constants table (e.g. `THIRD_PARTY_RESOURCE_KEY_NOT_EXISTS = 400103`) |

### SDK Internal Error Codes (no business response)

| `SDKErrorCode` | Trigger Scenario |
|----------------|----------|
| `CONFIG_MISSING_BASE_URL` / `CONFIG_MISSING_APP_ID` / `CONFIG_MISSING_APP_SECRET` | Required item missing at initialization |
| `CONFIG_INVALID_APP_ID` | `appId` is not a UUID |
| `SIGNATURE_INVALID` | Callback signature verification failed |
| `HTTP_REQUEST_FAILED` / `HTTP_NETWORK_ERROR` / `HTTP_TIMEOUT` | Transport-layer error |
| `TOKEN_NOT_FOUND` / `TOKEN_EXPIRED` / `TOKEN_REFRESH_FAILED` | OAuth token issues (legacy constants) |
| `SIGNATURE_TIMESTAMP_INVALID` / `SIGNATURE_NONCE_MISSING` | Timestamp / nonce verification constants |

### Custody Business Codes (35 Total)

Source: `docs/third-party-api-error-codes.md` (`src/core/custody-errors.ts` in the SDK is generated by a script). Categories and "retryable" are SDK-side conventions.

| `code` | Constant | Category | Retryable | Meaning / Trigger Condition |
|--------|------|------|--------|----------------|
| `120042` | `ONLY_ACQUIRING_ACCOUNT_ALLOWED` | VALIDATION | No | Pooling source account is not a platform-created acquiring account |
| `300004` | `ACCOUNT_BALANCE_NOT_ENOUGH` | CAPACITY | No | Insufficient payout account balance; account freeze row update affected 0 rows; no available address or estimated amount insufficient during pooling |
| `400001` | `TASK_NOT_FOUND` | STATE | No | `taskId` is empty, not found by taskId / primary key, or the task's ecode does not match the current key |
| `400005` | `INIT_BOARD_FAILED` | STATE | No | Invalid threshold when initializing a Board (≤0 or > guardian count), or TrustVault `initBoard` is not 200 |
| `400006` | `ACCOUNT_NOT_EXIST` | STATE | No | Account does not exist or does not belong to the current enterprise: adding coins referencing an external account, creating addresses, payout, pooling, updating fund controls, updating whitelist |
| `400008` | `BOARD_EXIST` | STATE | No | Enterprise already has an `AVAILABLE` or `PENDING` Board; re-initialization is not allowed |
| `400011` | `OPERATION_NOT_SUPPORT` | VALIDATION | No | ecode does not match the key's enterprise when adding a user; address query accountType is not PAYIN/PAYOUT/PRIMARY; payout operation is not payout/withdraw/allocate |
| `400012` | `CREATE_ADDRESS_FAILED` | INFRA | Yes | TrustVault `getAddress` is not 200 when adding a network for a coin or creating addresses by account |
| `400013` | `UPDATE_ACCOUNT_FAILED` | INFRA | Yes | Fallback catch for payout and task submission: any exception that is not `SparkException` |
| `400026` | `MERCHANT_ACCOUNT_NOT_EXIST` | STATE | No | CRM error code: account does not belong to the current ecode / unit on whitelist change |
| `400027` | `WHITELIST_UPDATE_IN_PROGRESS` | STATE | No | A `PENDING` whitelist change already exists for the same account |
| `400030` | `BOARD_NOT_EXIST` | STATE | No | Enterprise has no `AVAILABLE` Board when updating Board, fund controls, or whitelist |
| `400036` | `CREATE_VAULT_FAILED` | INFRA | Yes | Project creation returns null when registering an enterprise via third party, or `ProjectInitHandler` fails to create the vault |
| `400042` | `ACCOUNT_UNIT_NOT_EXIST` | STATE | No | Unit does not exist, does not belong to the current enterprise, or was not created by the current developer |
| `400048` | `ACCOUNT_GROUP_NOT_ACTIVATED` | STATE | No | Payout account `status = 0` (not activated) |
| `400056` | `CONTRACT_FACTORY_DEPLOY_FAILED` | INFRA | Yes | Contract factory deployment fails for the new network when creating a unit or adding coins |
| `400062` | `ACCOUNT_UNIT_NAME_EXIST` | STATE | No | Custom unit name already exists within the enterprise |
| `400067` | `PUBLIC_KEY_EXIST` | STATE | No | Public key already occupied by another user; or the same email tries to change the public key |
| `400070` | `SIGNER_NOT_EXIST_OR_NOT_ENOUGH` | STATE | No | guardians is empty when initializing a Board; TrustVault returns no signers when dispatching the fund control task for adding coins |
| `400083` | `ACCOUNT_POOLING` | STATE | No | The account is currently pooling (Redis pooling lock is held) |
| `400099` | `PASSWORD_FORMAT_ERROR` | VALIDATION | No | Password is empty, shorter than 8 characters, or has fewer than 3 of uppercase/lowercase/digit/special character classes |
| `400101` | `INVALID_PAYOUT_AMOUNT` | VALIDATION | No | Total payout amount after aggregating payTo by address is ≤ 0 |
| `400102` | `ENERGY_PERIOD_NOT_START` | INFRA | Yes | TRON energy rental fails during pooling |
| `400103` | `THIRD_PARTY_RESOURCE_KEY_NOT_EXISTS` | AUTH | No | `resourceAccessKey` is empty, does not exist, or status is not `ACTIVE` (all APIs except enterprise registration) |
| `400109` | `MERCHANT_NOT_EXIST` | STATE | No | Enterprise ecode is empty or enterprise does not exist (enterprise registration onboarding orchestration) |
| `400112` | `INIT_TREASURY_UNIT_FAILED` | INFRA | Yes | TrustVault unit initialization is not 200, or the returned account count does not match the request |
| `400119` | `BOARD_UPDATE_IN_PROGRESS` | STATE | No | A `PENDING` Board change already exists |
| `400120` | `FUNDFLOW_UPDATE_IN_PROGRESS` | STATE | No | A `PENDING` fund control change already exists for the same vault account |
| `400127` | `MERCHANT_PROJECT_NOT_EXIST` | STATE | No | Project not found for the enterprise of the key; project not found by unit during payout |
| `400214` | `PAY_TO_ADDRESS_EXCEED_LIMIT` | VALIDATION | No | Number of payout recipient addresses exceeds the network limit (default 150); one-to-many payment with Travel Rule enabled |
| `400215` | `COIN_ACCOUNT_ALREADY_EXISTS` | STATE | No | The coin + network already exists when adding coins |
| `400216` | `NETWORK_NOT_SUPPORT` | VALIDATION | No | The new network for adding coins is not within the project's supported networks |
| `400438` | `CREATE_MERCHANT_FAILED` | INFRA | Yes | Enterprise persistence returns null when registering an enterprise via third party |
| `400440` | `ADDRESS_BALANCE_NOT_ENOUGH` | CAPACITY | No | Payout source address is empty; or available address amount (minus held funds and other in-flight payouts) is insufficient for this order |
| `400441` | `ADDRESS_BALANCE_CHECK_FAILED` | INFRA | Yes | Failed to acquire the payout address lock, held by another request, or Redis unavailable (fail-closed) |

## Environment URLs

| Environment | `baseUrl` |
|------|-----------|
| Local | `http://127.0.0.1:1000` |
| SIT sandbox | `https://custody-sit.cregis.ae/openplatform` |
| Keyfort sandbox | `https://custody.cregis.ae/openplatform` |
| Keyfort production | `https://keyfort.cregis.com/openplatform` |

The SDK appends `/api/thirdparty/...` paths itself; `baseUrl` must not have a trailing slash.

## Version & Changelog

### 1.5.3

**Fixes**

- Removed `appId` from `MerchantRegisterRequest`: the gateway injects `basic.appId` from the Basic credentials, so callers no longer pass it. README examples and field tables updated (Chinese/English).

### 1.5.2

**Changes**

- Renamed the client class `CregisSDK` to `CregisCdkClient` (`CregisSDK` is kept as a compatibility alias).

**Fixes**

- Removed the unused `AuthorizationResult` type definition (`oauth/authorizeUrl` only returns `authorizeUrl` / `expiresIn`; the actual return type is `GetAuthorizationUrlResult`).
- Documentation updates (Chinese/English READMEs, access modes & vault environment, authorization page language notes).

### 1.5.1

**New APIs**

- `getTaskDetail(authorizationId, query)` — get task details, forwarded to `POST /api/thirdparty/task/detail` (upstream `GET /api/third-party/detail/task/{resourceAccessKey}`, `business` converted into query parameters). Returns `WCCIPCmdAuditTask[]` (no pagination wrapper); new `TaskDetailQuery` type (`businessId`, `taskType` both required).

**Changes**

- `UpdateBoardRequest`, `FundControlUpdateRequest`, `WhitelistUpdateRequest` gain an optional `businessId` (third-party business id). When omitted, behavior is identical to 1.5.0, and the signed `business` body is unchanged.

### 1.5.0

**New APIs**

- `listTasks(authorizationId, options?)` — query the task list, forwarded to `POST /api/thirdparty/treasury/tasks` (upstream `GET /api/third-party/list/task/{resourceAccessKey}`). Returns `PaginatedResponse<WCCIPCmdAuditTask>`; new `TaskListQuery` type (`pageNum` / `pageSize` / `businessId` / `taskType` / `taskId` / `state`).

### 1.4.0

**Error Codes**

- Added `CustodyErrorCode` / `CustodyErrorInfo` / `CustodyErrorsByRoute` (generated from `docs/third-party-api-error-codes.md` by `docs/scripts/generate-error-codes.mjs`). `CustodyErrorInfo.meaning` is an English description (`SDKError.message` also uses English), with the original Chinese kept in `meaningZh`.
- `SDKError` adds `apiCode` / `apiConstant` / `apiMeaning` / `category` / `constant`; adds categories `CUSTODY_VALIDATION_ERROR` / `CUSTODY_STATE_ERROR` / `CUSTODY_RESOURCE_NOT_EXISTS` / `CUSTODY_INSUFFICIENT_FUNDS` / `CUSTODY_BUSINESS_ERROR`; `isRetryable` now determined by the registry (only INFRA category is retryable).
- Added helper functions `isCustodyError` / `isRetryableError` / `getCustodyErrorInfo`.
- Gateway `500` (upstream non-2xx, gateway discards the response body) message now clearly indicates an upstream failure.

**Response Type Fixes**

- `createTreasuryUnit` return type `CreateTreasuryUnitResponse` changed to an alias of `TreasuryUnit`: upstream `POST /treasury/create` returns `ProjectUnit` (same as `create-custom`, `list`), and fields in the old type such as `vaultCode` / `groupCode` / `gmaId` / `caaFactoryAddresses` do not exist in actual responses (the old structure is kept as `LegacyCreateTreasuryUnitResponse` for migration reference only).
- Based on actual SIT testing, the following fields are now optional: `ProjectUnitActivity`'s `ledgerId` / `cpAccountId` / `businessId` / `kyaStatus`; `ProjectUnitTransferOutOrder`'s `ledgerId` / `address` / `businessScope` / `travelRule*` / `kyt*` / `fee` / `callbackStatus` / `taskId` / `txId` / `note` / `businessId` / `vasp*`, etc.; `ProjectUnitTransferInOrder`'s `treasuryUnitId` / `ledgerId` / `travelRule*` / `kyt*` / `note`, etc.; `UnitAccount`'s `fundFlowCode` / `autoSignUrl` / `remark`; `TreasuryUnit.sort`.

**Aligned with Responses After the Gateway 2026-10 Revision**

- **Address**: added `ProjectUnitAccountAddress` (address list) replacing the old simplified `UnitAddress` (`UnitAddress` kept as a type alias); added `AccountAddressVO` (returned by address creation). `createUnitAddress` changed from `void` to returning `AccountAddressVO[]`; the element type of `createUnitAddressByAccount` was similarly changed to `AccountAddressVO`.
- **Fund records**: `ProjectUnitFundRecord` adds `fromAddr`, `toAddr`, `direction`.
- **Payout orders**: `ProjectUnitTransferOutOrder` adds `vaspDid`, `vaspName`, `vaspReviewStatus`, `vaspReviewedBy`, `vaspReviewedAt`; `TransferOutOrderStatus` adds `BROADCAST_SUCCESS`, `VASP_MISMATCH_PENDING`.
- **Activity records**: `ActivityStatus` adds `BROADCAST_SUCCESS`.
- **User**: `addUser` returns `ConsoleUser` (previously `Record<string, unknown>`).
- **Fund control rules**: `updateFundControl` returns `WCCIPCmdAuditTask` (previously `void`), and `cusAccountId` is now required.
- **Payout request**: `CreatePayoutRequest`'s `fromAccountId`, `fromAddress`, `orderId` are now required (upstream `ThirdPayoutRequest` tightened synchronously).
- **Travel Rule**: `TravelRulePayload` adds `beneficiaryVaspDid`, `beneficiaryVaspName`.
- **Whitelist**: `WhitelistUpdateRequest.cusAccountId` is now required.

### 1.3.0

**New APIs**

- `updateBoard(authorizationId, request)` — update the Board (guard squad), forwarded to `POST /api/thirdparty/board/update`. Returns an approval task `WCCIPCmdAuditTask`, unlike `initBoard`'s `MerchantBoard`.

### 1.2.0

**Callback Verification Hardening (Breaking Change)**

- `onCallback` now enforces that `X-App-Id` must match the configured `appId` and that `X-Timestamp` must fall within the `callbackTimestampToleranceMs` window (default 5 minutes; set to `0` to disable the window check), before verifying the HMAC-SHA256 signature.
- The callback handler signature changed from `(payload) => void` to `(payload, event) => void | Promise<void>`; the event name comes from `X-Event` and is `undefined` when absent. Update handlers accordingly after upgrading.

**Other**

- Added `authorizedId` field to `merchant/register` response (i.e. `authorizationId`, returned on first registration); `resourceAccessKey` is stripped when called through the gateway and is now optional.
- Requests carry `User-Agent` and `X-SDK-Name` / `X-SDK-Version` / `X-SDK-Language`; the gateway records SDK identity based on them.

### 1.1.0

**New APIs**

- `createCustomUnit` — create a treasury unit with a custom structure
- `getUnitAddressByAccount` — query addresses by account
- `createUnitAddressByAccount` — create addresses by account
- `registerMerchant` — register an enterprise via third-party platform (idempotent)
- `addUser` — add an enterprise user
- `initBoard` — initialize a Board (guard squad)
- `addCoins` — add coins to a treasury unit
- `updateFundControl` — update fund control rules
- `updateWhitelist` — update whitelist

**Fixes**

- **Signing**: `sortKeys` now recursively sorts objects inside arrays, consistent with the gateway's verification logic. Older versions got `40102 Invalid signature` on all requests containing arrays of objects (e.g. `primaryManager`, `payTo`).
- `getTreasuryUnitAddress` / `getUnitAddressByAccount` return type corrected from `UnitAddress[]` to `PaginatedResponse<UnitAddress>`.
- `createUnitAddressByAccount` return type corrected from `void` to `UnitAddress[]`.
- `getAuthorizationUrl`: added the official `callback` parameter; `redirectUri` marked deprecated (`redirectUri` passed in 1.0.x was never used by the gateway).
- **Removed `verifyOAuthToken`**: `oauth/verify` is an internal endpoint of the Custody backend callback gateway and is not a developer SDK capability.

**Tests**

- 100 unit tests; integration tests covered all 24 APIs at the time (both local and SIT environments).

### 1.0.1

Initial release (basic OAuth + Treasury + Payout + Transaction capabilities).

## Related Links

- CDK Website: https://cregis-cdk.github.io
- GitHub Organization: https://github.com/cregis-cdk
- Node.js SDK repository: https://github.com/cregis-cdk/openplatform-node
- npm package: https://www.npmjs.com/package/@cregis-cdk/openplatform-node
- Signature specification: `docs/signature-spec.md`
- Custody business error codes: `docs/third-party-api-error-codes.md`

## License

MIT License
