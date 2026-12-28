<p align="center"><a href="./README.en.md">English</a> | 简体中文</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/cregis-cdk/.github/main/assets/logo-horizontal-white.svg">
    <img src="https://raw.githubusercontent.com/cregis-cdk/.github/main/assets/logo-horizontal.svg" width="320" alt="Cregis CDK">
  </picture>
</p>

<p align="center">
  <a href="https://cregis-cdk.github.io">官网</a> ·
  <a href="https://github.com/cregis-cdk">GitHub 组织</a> ·
  <a href="https://github.com/cregis-cdk/openplatform-node">Node.js SDK</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License MIT">
  <img src="https://img.shields.io/badge/node-%3E%3D18-339933.svg" alt="Node.js >= 18">
  <img src="https://img.shields.io/badge/npm-%40cregis--cdk%2Fopenplatform--node-cb3837.svg" alt="npm @cregis-cdk/openplatform-node">
</p>

---

# Cregis OpenPlatform Node.js SDK

Cregis 托管开放平台官方 Node.js SDK（服务端），面向对接 **OAuth 授权、财务单元（Treasury Unit）、地址管理、币种与资金控制、出金与归集、审批任务、商户 / 用户 / Board、交易记录查询、回调验签** 的后端项目。

覆盖 **26 个业务接口**，另提供回调验签 `onCallback` 与配置查询 `getConfig`。

**当前版本：1.5.3**（变更见 [版本与变更](#版本与变更)）

## 简介

**特性要点**

- **TypeScript 原生类型**：请求 / 响应类型全量定义并随包发布（`dist/*.d.ts`）。
- **自动签名**：Basic（OAuth、商户注册）与 Resource（业务接口，携带 `authorizationId`），调用方无需手算。
- **递归 key 排序**：嵌套对象、对象数组中的 key 递归排序后再序列化，与网关校验逻辑一致。
- **统一错误模型**：所有异常统一为 `SDKError`，保留网关 / Custody 原始业务码 `apiCode`、常量名 `apiConstant` 与 `traceId`。
- **Custody 业务码登记表**：内置 35 个业务码的常量、中英文含义、分类与是否可重试。
- **分页响应统一**：列表接口统一返回 `PaginatedResponse<T>`。
- **回调验签**：`onCallback` 校验 `X-App-Id`、`X-Timestamp` 时间窗与 HMAC-SHA256 签名，支持异步 handler。
- **运行环境**：Node.js >= 18。

## 接入模式与金库环境

开放平台支持三种接入模式。**金库运行环境（TEE）随创建方式与授权主体确定**：

| 接入模式 | 身份关系 | 授权与调用 | 金库环境由谁决定 |
| --- | --- | --- | --- |
| 1. 目标企业授权开发者代操作 | 开发者无 Custody 企业身份，目标企业有 | 目标企业完成授权页授权，开发者用 `authorizationId` 代目标企业创建财务单元、发起出金等 | 目标企业（其在 Custody 的企业环境） |
| 2. 开发者自有企业，创建财务单元供目标客户使用 | 开发者有 Custody 企业身份，目标客户无需有 | 开发者企业授权自己的应用，再创建财务单元直接给目标客户使用 | 开发者企业（DEDICATED 企业使用独立 TEE） |
| 3. 开发者自有企业，代目标客户创建企业 | 开发者有 Custody 企业身份，客户企业由平台代建 | 宿主企业（开发者自己的企业）先完成授权，再调用 `registerMerchant` 代建客户企业、金库与项目 | 宿主企业授权决定共享范围（见下） |

**金库运行环境（TEE）说明**

- 通过 **Custody 平台直接创建**的企业是 **DEDICATED 企业**，拥有独立 TEE 环境。
- 通过**三方平台接口**（`merchant/register`）创建的企业都是 **SHARED 共享 TEE 类型**，分两种共享模式：
  - **公共安全域**：没有独立的 DEDICATED 企业提供 TEE 环境时，企业共享平台公共 TEE 安全环境。
  - **私有安全域**：业务服务商（开发者）在 Custody 注册了 DEDICATED 企业时，其为商户代建的企业共享该独立 TEE（私有安全域）。
- 模式 3 代建企业的环境归属由宿主企业授权自动确定，无需自行传入环境参数。
- 本 SDK 对应方法：授权 `sdk.getAuthorizationUrl(...)`；模式 3 代建企业 `sdk.registerMerchant(request, authorizationId)`。

---

## 目录

- [简介](#简介)
- [接入模式与金库环境](#接入模式与金库环境)
- [环境要求](#环境要求)
- [安装](#安装)
- [快速开始](#快速开始)
- [配置](#配置)
- [认证与签名](#认证与签名)
  - [两类签名](#两类签名)
  - [签名规则](#签名规则)
- [API Reference](#api-reference)
  - [OAuth 授权](#oauth-授权)
  - [商户 / 用户 / Board](#商户--用户--board)
  - [财务单元 Treasury Unit](#财务单元-treasury-unit)
  - [地址管理](#地址管理)
  - [币种 / 资金控制 / 白名单](#币种--资金控制--白名单)
  - [出金与归集](#出金与归集)
  - [任务审批](#任务审批)
  - [交易与流水查询](#交易与流水查询)
  - [数据类型](#数据类型)
- [回调验签](#回调验签)
- [错误处理](#错误处理)
- [环境地址](#环境地址)
- [版本与变更](#版本与变更)
- [相关链接](#相关链接)
- [License](#license)

---

## 环境要求

| 项 | 要求 |
|----|------|
| Node.js | >= 18.0.0（`package.json` 的 `engines`） |
| 包管理 | npm / yarn / pnpm 均可 |
| TypeScript | >= 5（可选；类型随包发布） |
| 网络 | 可访问开放平台网关 `baseUrl`（本地 / SIT / 生产见 [环境地址](#环境地址)） |

## 安装

```bash
npm install @cregis-cdk/openplatform-node
```

## 快速开始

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
  // 1. 生成授权地址，交给前端打开（授权页 / Web SDK 会拿到用户同意后的 authorizationId）
  const { authorizeUrl } = await sdk.getAuthorizationUrl({
    permissions: ['read'],
    state: 'csrf-state',
    callback: 'https://your-app.com/oauth/callback',
    token: 'user-42-order-1', // 开发者自定义 token，用于身份映射
  });
  console.log('Open in browser to authorize:', authorizeUrl);

  // 2. 授权成功后，业务侧保存 authorizationId（后续所有业务接口的第一个参数）
  const authorizationId = process.env.CREGIS_AUTHORIZE_ID!;

  // 3. 查询财务单元及其账户
  const units = await sdk.listTreasuryUnits(authorizationId);
  const unit = units[0];
  const accounts = await sdk.listUnitAccount(authorizationId, unit.id);
  const payin = accounts.find((a) => a.type === 'PAYIN');
  if (!payin) throw new Error('no PAYIN account in this unit');

  // 4. 为收款账户生成一个地址，作为本次出金的来源地址
  const created = await sdk.createUnitAddress(authorizationId, {
    unitId: unit.id,
    accountType: payin.type,
    coinId: payin.coinId,
    network: payin.network,
    number: 1,
  });
  const fromAddress = created[0].address;

  // 5. 发起出金：返回审批任务（taskId），需签名后提交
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

  // 6. 提交审批任务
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
      // 授权失效 / 签名被拒
    }
  } else {
    console.error(error);
  }
  process.exit(1);
});
```

> `authorizationId` 由授权页 / Web SDK 在用户授权完成后返回（全局事件 `authorization_succeed`），由业务侧后端保存。`POST /api/thirdparty/oauth/verify` 是 Custody 后台回调网关的内部接口，不是开发者接口，SDK 不提供对应方法。

## 配置

```typescript
new CregisCdkClient(config: SDKConfig)
```

| 参数 | 类型 | 必填 | 默认 | 说明 |
|------|------|------|------|------|
| `baseUrl` | `string` | 是 | — | 网关地址，如 `https://custody-sit.cregis.ae/openplatform`（不要带尾斜杠） |
| `appId` | `string` | 是 | — | 应用 ID（必须为合法 UUID） |
| `appSecret` | `string` | 是 | — | 应用密钥 |
| `timeout` | `number` | 否 | `30000` | 请求超时（毫秒） |
| `debug` | `boolean` | 否 | — | 打印调试信息（回调验签日志等） |
| `callbackTimestampToleranceMs` | `number` | 否 | `300000` | 回调 `X-Timestamp` 允许的时钟偏差（毫秒），`0` 关闭时间窗校验 |

无效配置在构造时即抛出 `SDKError`：`CONFIG_MISSING_BASE_URL` / `CONFIG_MISSING_APP_ID` / `CONFIG_MISSING_APP_SECRET` / `CONFIG_INVALID_APP_ID`。

```typescript
sdk.getConfig(); // => { baseUrl, appId, timeout, debug }（不含 appSecret）
```

## 认证与签名

请求体统一为 `{ basic, business }`。`basic` 由 SDK 自动生成（`appId` / `timestamp` / `nonce` / `signature`，Resource 签名额外带 `authorizationId`）。

### 两类签名

| 场景 | 签名串 | 使用接口 |
|------|--------|----------|
| Basic | `MD5(appSecret + appId + timestamp + nonce + MD5(business))` | `getAuthorizationUrl`、不带 `authorizationId` 的 `registerMerchant` |
| Resource | `MD5(appSecret + appId + authorizationId + timestamp + nonce + MD5(business))` | 其余全部业务接口（含带 `authorizationId` 的 `registerMerchant`） |

### 签名规则

- `business` 序列化前**递归排序**：对象 key 按字典序排序；数组元素顺序保留，但数组内的对象同样排序。含对象数组的请求（`coinIds`、`primaryManager`、`payTo` 等）依赖这一行为才能通过验签。
- `timestamp` 为 Unix **秒**，网关容差 ±5 分钟；`nonce` 每次请求随机生成（CSPRNG，32 位）。
- 请求头附带 `User-Agent` 与 `X-SDK-Name` / `X-SDK-Version` / `X-SDK-Language`，供网关记录 SDK 身份。

## API Reference

所有方法均从 `@cregis-cdk/openplatform-node` 导出的 `CregisCdkClient` 实例上调用。除特别说明外，第一个参数均为 `authorizationId`，路径均为网关相对路径（POST）。

### OAuth 授权

> 授权页语言由返回的 `authorizeUrl` 携带：网关按 `oauth/authorizeUrl` 请求头中的语言（`Accept-Language`，支持 `zh` / `en`）在授权地址上写入 `language` 参数，授权页自动按该语言展示与调用接口，无需额外传参。

| 方法 | 返回 | 网关路径 | 签名 |
|------|------|----------|------|
| `getAuthorizationUrl(params)` | `GetAuthorizationUrlResult` | `/api/thirdparty/oauth/authorizeUrl` | Basic |

```typescript
sdk.getAuthorizationUrl(params: {
  permissions: string[];    // 申请权限（如 ['read']），网关拼接为 URL 上的 permissions
  state: string;            // 防 CSRF 状态值，原样写入授权 URL
  token: string;            // 开发者自定义 token，用于身份映射
  callback?: string;        // 授权成功后的回调通知地址
  redirectUri?: string;     // 已废弃（1.1.0 起不再发送），请用 callback
}): Promise<{ authorizeUrl: string; expiresIn: number }>
```

返回 `authorizeUrl`（交给前端打开）与 `expiresIn`（秒，默认 7200）。

### 商户 / 用户 / Board

| 方法 | 返回 | 网关路径 | 签名 |
|------|------|----------|------|
| `registerMerchant(request, authorizationId?)` | `MerchantRegisterResult` | `/api/thirdparty/merchant/register` | Basic 或 Resource |
| `addUser(authorizationId, request)` | `ConsoleUser` | `/api/thirdparty/user/add` | Resource |
| `initBoard(authorizationId, request)` | `MerchantBoard` | `/api/thirdparty/board/init` | Resource |
| `updateBoard(authorizationId, request)` | `WCCIPCmdAuditTask` | `/api/thirdparty/board/update` | Resource |

#### `registerMerchant(request, authorizationId?)`

`authorizationId` 可选：

- **不传**：使用 Basic 签名，不需要 `authorizationId`。
- **传入**：改用 Resource 签名并在 `basic.authorizationId` 中携带，由网关按授权记录确定归属。典型场景是把客户企业金库托管到该企业已开通的 **DEDICATED 企业 TEE 环境**时，传入该企业对应的 `authorizationId` 即可。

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

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `legalName` | `string` | 是 | 企业法定名称（与来源共同唯一，幂等） |
| `alias` | `string` | 否 | 三方侧企业标识 |
| `email` | `string` | 否 | 企业联系邮箱 |
| `dbaName` | `string` | 否 | 商号 |
| `jurisdiction` | `string` | 否 | ISO3166-1 司法辖区 |
| `registrationNumber` | `string` | 否 | 注册号 |
| `dateOfIncorporation` | `string` | 否 | 注册日期 |
| `taxId` | `string` | 否 | 税号 |
| `entityType` | `string` | 否 | 实体类型 |
| `networks` | `string[]` | 否 | 初始化金库的网络；不传使用平台支持的全部网络 |
| `owner` | `OwnerUser` | 否 | 内联创建企业负责人（`email` + `password` 必填） |

返回 `MerchantRegisterResult`：

| 字段 | 类型 | 说明 |
|------|------|------|
| `ecode` | `string` | 企业 code |
| `vaultCode` | `string` | 金库 code |
| `authorizedId` | `string \| undefined` | 网关授权记录 ID（即 `authorizationId`），可直接作为后续请求的 `authorizationId`；仅首次注册（未命中幂等）返回 |
| `resourceAccessKey` | `string \| null \| undefined` | 企业级访问 key（上游字段）；经网关调用时会被剥离 |
| `alreadyExists` | `boolean` | 是否命中幂等（已存在） |
| `merchant` | `Merchant` | 企业详情 |

#### `addUser(authorizationId, request)`

```typescript
sdk.addUser(authorizationId, request: {
  email: string;
  password: string;
  publicKey?: string;   // 绑定后可作为金库签名人
  ecode?: string;       // 不传仅建用户；传则须与当前 key 所属企业一致
  role?: UserRole;      // MERCHANT_STAFF | MERCHANT_OWNER | MERCHANT_ADMIN | MERCHANT_FUND_OPERATOR | MERCHANT_ANYCALL_OPERATOR
}): Promise<ConsoleUser>
```

返回 `ConsoleUser`（`id` / `email` / `pk` / `state` / `ecode` / `apiFlag` / `isSetPassword` 等）。同邮箱重复调用幂等。

#### `initBoard(authorizationId, request)`

```typescript
sdk.initBoard(authorizationId, request: {
  guardians: string[];   // 护卫队成员（邮箱或公钥）
  threshold: number;     // 操作门限，0 < threshold <= guardians.length
  lang?: LangCode;
  note?: string;
}): Promise<MerchantBoard>
```

返回 `MerchantBoard`：`id`、`ecode`、`projectId`、`userInfos`（`StaffDTO[]`）、`threshold`、`status`、`creatorUserId`、`createTime`、`updateTime`。

#### `updateBoard(authorizationId, request)`

```typescript
sdk.updateBoard(authorizationId, request: {
  guardians?: string[];      // 成员公钥；不传则保持原成员
  threshold?: number;        // 操作门限
  businessId?: string;       // 三方业务 id；不传由 custody 生成
  lang?: LangCode;
  note?: string;
  validUntilTime?: number;   // 签名有效期，单位**分钟**（custody 默认 1440）
}): Promise<WCCIPCmdAuditTask>
```

与 `initBoard` 不同，本接口返回**审批任务**而非 board：改动需按 board 门限收集签名后才生效。响应结构与 `createPayout` / `updateWhitelist` 相同。

### 财务单元 Treasury Unit

| 方法 | 返回 | 网关路径 |
|------|------|----------|
| `createTreasuryUnit(authorizationId, request)` | `CreateTreasuryUnitResponse`（= `TreasuryUnit`） | `/api/thirdparty/treasury/create` |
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
// unit.id 即后续接口的 unitId
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `unitName` | `string` | 是 | 单元名称 |
| `businessScope` | `BusinessScope` | 是 | 业务类型 |
| `topology` | `Topology` | 是 | 账本拓扑 |
| `coinIds` | `CoinInfo[]` | 是 | 币种与网络 |
| `primaryManager` | `FundControl[]` | 是 | 主账户资金管理员 |
| `payoutManager` | `FundControl[]` | 是 | 出金账户资金管理员 |
| `businessPurpose` | `string` | 否 | 业务用途 |
| `autoSignUrl` | `string` | 否 | 自动签入地址 |
| `primaryWhiteList` | `WhiteListCreateRequest[]` | 否 | 主账户出金白名单 |
| `primaryAnycallRules` / `payinAnycallRules` / `payoutAnycallRules` | `AnyCallRule[]` | 否 | 通用调用控制 |
| `thirdPartyEcode` | `string` | 否 | 三方平台 ecode |
| `remark` | `string` | 否 | 备注 |

返回 `TreasuryUnit`（`id` 即 `unitId`，含 `ecode` / `coinIds` / `accounts` / `status` / `creationType` 等）。

> 若返回 `400 请求参数格式错误`，说明 custody 后端对 `coinIds` / manager 的校验未通过；该错误由 custody 产生，网关与 SDK 原样透传，请对照后端最新入参要求调整。

#### `createCustomUnit(authorizationId, request)`

```typescript
sdk.createCustomUnit(authorizationId, request: {
  unitName: string;
  coinIds: CoinInfo[];
  fundControls: FundControl[][];      // 每个账户一组资金控制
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

返回**数组（不分页包装）**，`TreasuryUnit` 含 `id`、`ecode`、`name`、`topology`、`coinIds`、`accounts`、`status`、`creationType` 等。

#### `listUnitAccount(authorizationId, unitId)`

```typescript
sdk.listUnitAccount(authorizationId, unitId: number): Promise<UnitAccount[]>
```

`UnitAccount` 关键字段：`id`（账户 ID，后续接口的 `cusAccountId` / `fromAccountId`）、`type`（`PRIMARY` / `PAYIN` / `PAYOUT` / `QUARANTINE` …）、`coinId`、`network`、`balance`、`freezeBalance`、`holdBalance`、`income`、`outcome`、`accountType`（金库账户类型）、`vaultAccountId`。

> 调用地址、出金等接口时，`coinId` / `network` 应取自这里的账户列表。

### 地址管理

| 方法 | 返回 | 网关路径 |
|------|------|----------|
| `getTreasuryUnitAddress(authorizationId, request)` | `PaginatedResponse<ProjectUnitAccountAddress>` | `/api/thirdparty/treasury/address` |
| `getUnitAddressByAccount(authorizationId, cusAccountId, request?)` | `PaginatedResponse<ProjectUnitAccountAddress>` | `/api/thirdparty/treasury/address-by-account/{cusAccountId}` |
| `createUnitAddress(authorizationId, request)` | `AccountAddressVO[]` | `/api/thirdparty/treasury/create-unit-address/{unitId}/{accountType}/{network}/{coinId}/{number}` |
| `createUnitAddressByAccount(authorizationId, cusAccountId, number)` | `AccountAddressVO[]` | `/api/thirdparty/treasury/create-unit-address-by-account/{cusAccountId}/{number}` |

**地址查询参数（`GetUnitAddressRequest`）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `unitId` | `number` | 是 | 财务单元 ID |
| `accountType` | `AccountType` | 见注 | 账户类型；不传后端返回 500 |
| `coinId` | `string` | 见注 | 币种；不传返回空分页 |
| `network` | `string` | 见注 | 网络；不传返回空分页 |
| `pageNum` / `pageSize` | `number` | 否 | 分页 |

> 实际使用中 `accountType + coinId + network` 务必一起传入，取值来自 `listUnitAccount`。

**创建地址参数（`CreateUnitAddressRequest`）**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `unitId` | `number` | 是 | 财务单元 ID |
| `accountType` | `AccountType` | 是 | 账户类型（常用 `PAYIN` / `PAYOUT` / `PRIMARY`） |
| `network` | `string` | 是 | 网络 |
| `coinId` | `string` | 是 | 币种 |
| `number` | `number` | 是 | 生成数量 |

`createUnitAddressByAccount(authorizationId, cusAccountId, number)` 使用路径参数，返回本次新建的地址列表；账户不存在时返回空数组（上游 `data: null`）。

### 币种 / 资金控制 / 白名单

| 方法 | 返回 | 网关路径 |
|------|------|----------|
| `addCoins(authorizationId, request)` | `WCCIPCmdAuditTask[]` | `/api/thirdparty/treasury/add-coins` |
| `updateFundControl(authorizationId, request)` | `WCCIPCmdAuditTask` | `/api/thirdparty/treasury/fund-control-update` |
| `updateWhitelist(authorizationId, request)` | `WCCIPCmdAuditTask` | `/api/thirdparty/treasury/whitelist-update` |

三者都走审批流程，返回审批任务（`addCoins` 返回任务数组，逐个 `taskId` 提交审批）。

```typescript
sdk.addCoins(authorizationId, request: {
  treasuryUnitId: number;
  coinIds: CoinInfo[];
  accountFundControls?: AccountFundControl[];
  note?: string;
}): Promise<WCCIPCmdAuditTask[]>

sdk.updateFundControl(authorizationId, request: {
  treasuryUnitId: number;
  cusAccountId: number;    // 必填（1.4.0 起）
  fundControls: FundControl[];
  businessId?: string;     // 三方业务 id；不传由 custody 生成（1.5.1 起）
  note?: string;
}): Promise<WCCIPCmdAuditTask>

sdk.updateWhitelist(authorizationId, request: {
  treasuryUnitId: number;
  cusAccountId: number;    // 必填（1.4.0 起）
  addItems?: WhiteListCreateRequest[];
  removeItems?: WhiteListCreateRequest[];
  allowListEnabled?: string;
  businessId?: string;     // 三方业务 id；不传由 custody 生成（1.5.1 起）
  lang?: LangCode;
  note?: string;
}): Promise<WCCIPCmdAuditTask>
```

返回任务的 `taskId` 交给 `submitTask` 完成审批签名。

### 出金与归集

| 方法 | 返回 | 网关路径 |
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
// task.taskId 交给 submitTask
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `payTo` | `PayTo[]` | 是 | 收款列表：`{ to, amount, kyaRiskScore?, ruleNames? }` |
| `unitId` | `number` | 是 | 财务单元 ID |
| `coinId` | `string` | 是 | 币种 |
| `network` | `string` | 是 | 网络 |
| `fromAccountId` | `number` | 是 | 出金账户 ID（1.4.0 起必填） |
| `fromAddress` | `string` | 是 | 出金地址（1.4.0 起必填） |
| `orderId` | `string` | 是 | 业务订单号（幂等 & 对账；1.4.0 起必填） |
| `merchantType` | `MerchantType` | 是 | `NON_FINANCIAL_CORPORATE` / `REGULATED_VASP` / `INTERNAL_SYSTEM` |
| `operation` | `PayoutOperation` | 否 | `withdraw` / `allocate` / `payout` |
| `toCusAccountId` | `number` | 否 | 内部转账目标账户 |
| `username` / `userId` | `string` | 否 | 三方用户标识 |
| `note` / `lang` / `initiator` | `string` | 否 | 备注 / 语言 / 发起人 |
| `travelRule` | `TravelRuleRequest` | 否 | 旅行规则信息 |

#### `pooling(authorizationId, request)`

```typescript
sdk.pooling(authorizationId, request: {
  unitId: number;
  fromAccountId: number;   // 归集来源账户
  address: string;         // 归集目标地址
  amount: number;          // 归集门限金额
  coinId: string;
  network: string;
  lang?: LangCode;
  note?: string;
  includes?: string[];
  excludes?: string[];
}): Promise<ProjectUnitTransferOutOrder>
```

返回 `ProjectUnitTransferOutOrder`（`orderId` / `orderState` / `taskId` / `totalAmount` / `payToList` 等）。

> custody 后端对来源账户有限制（仅允许 platform 创建的 acquiring 账户），否则返回 `120042 ONLY_ACQUIRING_ACCOUNT_ALLOWED`。

### 任务审批

| 方法 | 返回 | 网关路径 |
|------|------|----------|
| `submitTask(authorizationId, taskId, request)` | `void` | `/api/thirdparty/treasury/submit-task/{taskId}` |
| `listTasks(authorizationId, options?)` | `PaginatedResponse<WCCIPCmdAuditTask>` | `/api/thirdparty/treasury/tasks` |
| `getTaskDetail(authorizationId, query)` | `WCCIPCmdAuditTask[]` | `/api/thirdparty/task/detail` |

#### `submitTask(authorizationId, taskId, request)`

```typescript
sdk.submitTask(authorizationId, taskId: string, request: {
  confirmed: boolean;
  signatures?: Record<string, string[]>;   // 签名人 -> 签名列表
}): Promise<void>
```

成功时网关 `data` 为 `null`。`taskId` 来自 `createPayout` / `pooling` / `addCoins` / `updateBoard` / `updateFundControl` / `updateWhitelist` 的返回。

#### `listTasks(authorizationId, options?)`

```typescript
sdk.listTasks(authorizationId, options?: {
  pageNum?: number;        // 页码，从 1 开始
  pageSize?: number;       // 每页数量
  businessId?: string;     // 订单 id
  taskType?: 'orders' | 'issues' | string;  // 资金 / 系统操作
  taskId?: string;
  state?: AuditTaskStatus | string;
}): Promise<PaginatedResponse<WCCIPCmdAuditTask>>
```

转发至 `POST /api/thirdparty/treasury/tasks`（上游 `GET /api/third-party/list/task/{resourceAccessKey}`，网关把 `business` 转为 query 参数）。

`state` 取值：`AUDITING` / `REJECTED` / `AUDIT_REJECTED` / `AUDIT_PASSED` / `SIGNING` / `SIGN_FAILED` / `SIGN_SUCCEED` / `FAILED` / `VERIFY_SUCCEED` / `VERIFY_FAILED` / `WAITING` / `SIGN_REJECTED` / `EXPIRED`。

响应 `PaginatedResponse<WCCIPCmdAuditTask>` 含 `records` / `total` / `current` / `size`（上游不返回 `pages`）。

#### `getTaskDetail(authorizationId, query)`

```typescript
sdk.getTaskDetail(authorizationId, query: {
  businessId: string;      // 必填：业务标识（与任务列表的 businessId 同义）
  taskType: 'orders' | 'issues' | string;  // 必填：资金 / 系统操作
}): Promise<WCCIPCmdAuditTask[]>
```

转发至 `POST /api/thirdparty/task/detail`（上游 `GET /api/third-party/detail/task/{resourceAccessKey}`）。返回**数组（无分页包装）**，与 `listTasks` 的 `PaginatedResponse` 不同。

### 交易与流水查询

以下方法均接收可选的 `PaginationQuery`，返回 `PaginatedResponse<T>`。

| 方法 | 返回元素类型 | 网关路径 |
|------|--------------|----------|
| `listTransferOutOrders(authorizationId, options?)` | `ProjectUnitTransferOutOrder` | `/api/thirdparty/treasury/transfer-out-orders` |
| `listTransferInOrders(authorizationId, options?)` | `ProjectUnitTransferInOrder` | `/api/thirdparty/treasury/transfer-in-orders` |
| `listActivities(authorizationId, options?)` | `ProjectUnitActivity` | `/api/thirdparty/treasury/activities` |
| `listFundRecords(authorizationId, options?)` | `ProjectUnitFundRecord` | `/api/thirdparty/treasury/fund-records` |
| `listUnitFundRecords(authorizationId, options?)` | `ProjectUnitLedgerFundRecord` | `/api/thirdparty/treasury/unit-fund-records` |

**`PaginationQuery`**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `pageIndex` | `number` | 否 | 页码 |
| `pageSize` | `number` | 否 | 每页数量 |
| `sortFields` | `string` | 否 | 排序字段 |
| `queryList` | `QueryCondition[]` | 否 | 过滤条件 |

**`QueryCondition`**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `key` | `string` | 是 | 字段名 |
| `value` | `string \| number \| object` | 是 | 过滤值 |
| `oper` | `'=' \| '!=' \| '>' \| '<' \| 'like'` | 否 | 比较操作 |
| `join` | `'and' \| 'or'` | 否 | 条件连接 |

### 数据类型

**通用**

**`PaginatedResponse<T>`**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `records` | `T[]` | 是 | 当前页数据 |
| `total` | `number` | 是 | 总条数 |
| `current` | `number` | 是 | 当前页 |
| `size` | `number` | 是 | 每页数量 |
| `pages` | `number` | 否 | 总页数（部分上游不返回） |
| `orders` | `OrderItem[]` | 否 | 排序信息（`{ column, asc }`） |

**枚举**

| 类型 | 取值 |
|------|------|
| `BusinessScope` | `DEDICATED_ACCOUNT` / `OMNIBUS_ACCOUNT` / `OPEN_API_PROXY` |
| `Topology` | `ORBIT` / `SINGLE_GENERAL` / `QUAD_SMART_ISOLATION` |
| `AccountType` | `FREEZE` / `DEPOSIT` / `PRIMARY` / `RECEIVABLE` / `PAYOUT` / `PAYIN` / `GENERAL_GAS` / `QUARANTINE` / `DIRTY` |
| `VaultAccountType` | `GENERAL_ACQUIRING` / `SMART_ACQUIRING` / `SMART` / `GENERAL` / `GMA` / `TMA` |
| `MerchantType` | `NON_FINANCIAL_CORPORATE` / `REGULATED_VASP` / `INTERNAL_SYSTEM` |
| `PayoutOperation` | `withdraw` / `allocate` / `payout` |
| `CreationType` | `PLATFORM` / `THIRD_PARTY` |
| `TreasuryUnitStatus` | `ACTIVATED` / `FROZEN` / `CLOSED` / `PENDING` |
| `AddressStatus` | `1` 待部署合约 / `2` 部署合约中 / `3` 部署成功可用 / `4` 冻结 |
| `RiskLevel` | `LOW` / `MEDIUM` / `HIGH` |
| `TxType` | `TRANSFER_IN` / `TRANSFER_OUT` / `WITHDRAW` / `ALLOCATE_IN` / `ALLOCATE_OUT` / `POOL_IN` / `POOL_OUT` / `GAS_OUT` / `FEE_OUT` / `DEPLOY` |

**财务单元请求类型**

**`CoinInfo`**：`coinId`（`string`，必填）、`network`（`string`，必填）

**`FundControlRule`**：`guardians`（`string[]`）、`threshold`（`string`）、`perTransferLimit`（`string`）、`dailyTransferLimit`（`string`），均必填

**`FundControl`**：`coinId`（`string`，必填）、`fundControlRules`（`FundControlRule[]`，必填）

**`AnyCallRule`**：`guardians`（`string[]`）、`threshold`（`string`）、`allowedCommands`（`string[]`），均必填

**`WhiteListCreateRequest`**：`network`（必填）、`address`（必填）、`alias`（可选）

**`AccountFundControl`**：`accountId`（`number`，必填，账户 `id`）、`fundControls`（`FundControl[]`，必填）

**`CustomUnitDTO`**：`accountName`（`string`）、`accountType`（`VaultAccountType`）

**`WhitelistRule`**：`accounts`（`string[]`）、`addresses`（`WhiteListCreateRequest[]`），均必填

#### 地址与账户

**`ProjectUnitAccountAddress`**（地址查询返回，别名 `UnitAddress`）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `id` | `number` | 是 | — |
| `ecode` | `string` | 是 | 企业 code |
| `vaultCode` | `string` | 是 | vault code |
| `projectId` | `number` | 是 | — |
| `address` | `string` | 是 | 地址 |
| `vaultAccountId` | `string` | 是 | TrustVault 账户 ID |
| `cusAccountId` | `number` | 是 | 商户账户 ID |
| `treasuryUnitId` | `number` | 是 | — |
| `coinId` | `string` | 是 | 币种 ID |
| `network` | `string` | 是 | 网络 |
| `series` | `AddressSeries \| string` | 否 | 系列（部分环境不返回） |
| `addressIndex` | `number` | 是 | 地址索引 |
| `alias` | `string` | 否 | 别名 |
| `isSmart` | `number` | 是 | — |
| `isContract` | `number` | 是 | 是否部署地址合约：1 是，0 否 |
| `status` | `AddressStatus \| number` | 是 | 地址状态：1 待部署合约，2 部署合约中，3 部署成功可用，4 冻结 |
| `accountType` | `AccountType` | 是 | 账户类型 |
| `available` | `number` | 是 | 是否可用：1 可用，0 不可用 |
| `holdAmount` | `number` | 是 | 该地址当前被隔离（hold）的合计金额，> 0 时禁止归集 |
| `holdFrozen` | `number` | 是 | 是否因存在隔离资金而禁止归集：1 禁止，0 允许 |
| `riskLevel` | `RiskLevel \| string` | 否 | 风险等级 |
| `riskScore` | `string` | 否 | 风险评分 |
| `riskCheckTime` | `string` | 否 | 风险校验时间 |
| `expireTime` | `number` | 否 | 有效时间，单位：小时 |
| `userId` | `string` | 否 | 关联用户 ID |
| `lastUsedTime` | `string` | 否 | 最后使用时间 |
| `coolingEndTime` | `string` | 否 | 冷静期结束时间 |
| `createTime` | `string` | 是 | 创建时间 |
| `updateTime` | `string` | 是 | 更新时间 |

> 标注为可选的部分字段（`series` / `alias` / `riskLevel` / `riskCheckTime` / `expireTime` / `userId` / `lastUsedTime` / `coolingEndTime`）在 SIT 实测中可能不返回。

**`AccountAddressVO`**（创建地址返回）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `id` | `number` | 是 | — |
| `ecode` | `string` | 是 | 企业 code |
| `vaultCode` | `string` | 是 | vault code |
| `projectId` | `number` | 是 | — |
| `address` | `string` | 是 | 地址 |
| `alias` | `string` | 否 | 别名 |
| `accountId` | `string` | 否 | TrustVault 账户 ID |
| `cusAccountId` | `number` | 是 | 商户账户 ID |
| `treasuryUnitId` | `number` | 是 | — |
| `coinId` | `string` | 是 | 币种 ID |
| `network` | `string` | 是 | 网络 |
| `isSmart` | `number` | 是 | — |
| `isContract` | `number` | 是 | 是否部署地址合约：1 是，0 否 |
| `status` | `AddressStatus \| number` | 是 | 地址状态（同 `ProjectUnitAccountAddress.status`） |
| `holdAmount` | `number` | 是 | 该地址当前被隔离（hold）的合计金额 |
| `riskLevel` | `RiskLevel \| string` | 否 | 风险等级 |
| `riskScore` | `string` | 否 | 风险评分 |
| `accountType` | `AccountType` | 是 | 账户类型 |
| `createTime` | `string` | 是 | 创建时间 |
| `updateTime` | `string` | 是 | 更新时间 |
| `balance` | `string` | 是 | 余额 |

**`UnitAccount`**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `id` | `number` | 是 | 账户 ID |
| `ecode` | `string` | 是 | 企业 code |
| `vaultCode` | `string` | 是 | vault code |
| `vaultAccountId` | `string` | 是 | 对应 TrustVault 账户 ID |
| `projectId` | `number` | 是 | 所属项目 ID |
| `treasuryUnitId` | `number` | 是 | 所属财务单元 ID |
| `accountName` | `string` | 是 | 账户名称 |
| `fundFlowCode` | `string` | 否 | fundFlow code |
| `anycallCode` | `string` | 是 | anycall code |
| `autoSignUrl` | `string` | 否 | 自动签入地址 |
| `balance` | `number` | 是 | 主账户余额 |
| `freezeBalance` | `number` | 是 | 冻结余额 |
| `holdBalance` | `number` | 是 | 隔离余额（合规待确认 / 待复核的入金隔离资金） |
| `coinId` | `string` | 是 | 管理的资产类型 |
| `network` | `string` | 是 | 网络 |
| `type` | `AccountType` | 是 | 账户类型 |
| `accountType` | `VaultAccountType` | 否 | 金库账户类型 |
| `status` | `number` | 是 | 状态：0 不可用，1 可用 |
| `income` | `number` | 是 | 账户总入金 |
| `outcome` | `number` | 是 | 账户总出金 |
| `isSmart` | `boolean` | 是 | 是否智能账户 |
| `remark` | `string` | 否 | 备注 |
| `createTime` | `string` | 是 | 创建时间 |
| `updateTime` | `string` | 是 | 更新时间 |

#### 交易与流水类型

**`ProjectUnitActivity`** 关键字段：`id`、`ecode`、`projectId`、`treasuryUnitId`、`ledgerId?`、`cusAccountId`、`accountType`、`cpAccountId?`、`coinId`、`network`、`type`、`amount`、`direction`、`orderId`、`businessId?`、`status`、`travelRuleStatus`、`kytStatus`、`kyaStatus?`、`createTime`、`updateTime`。

**`ProjectUnitTransferOutOrder`** 关键字段：`id`、`ecode`、`vaultCode`、`projectId`、`treasuryUnitId`、`ledgerId?`、`cusAccountId`、`address?`、`coinId`、`network`、`businessScope?`、`orderId`、`orderState`、`payToList`、`inputAmount`、`totalAmount`、`fee?`、`txId?`、`taskId?`、`callbackStatus?`、`travelRule*` / `kyt*` / `kyaRiskScore?`、`vaspDid?` / `vaspName?` / `vaspReviewStatus?` 等。

**`ProjectUnitTransferInOrder`** 关键字段：`id`、`ecode`、`cusAccountId`、`address`、`coinId`、`network`、`orderId`、`txId`、`cpAddress`、`amount`、`orderState`、`type`、`initiator`、`callbackStatus?`、`travelRule*` / `kyt*` 等。

**`ProjectUnitFundRecord`**（账户级流水）：`id`、`ecode`、`projectId`、`treasuryUnitId`、`cusAccountId`、`txId`、`orderId`、`coinId`、`network`、`fromAddr`、`toAddr`、`direction`、`amount`、`preBalance`、`postBalance`、`fee`、`txType`、`createTime`。

**`ProjectUnitLedgerFundRecord`**（单元账本级流水）：`id`、`ecode`、`projectId`、`treasuryUnitId`、`ledgerId`、`txId`、`orderId`、`coinId`、`network`、`amount`、`preBalance`、`postBalance`、`fee`、`txType`、`createTime`。

#### 审批任务

**`WCCIPCmdAuditTask`**（别名 `AuditTask`）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `id` | `number` | 是 | id |
| `taskId` | `string` | 是 | 任务 ID |
| `vaultCode` | `string` | 是 | vault code |
| `projectId` | `number` | 是 | — |
| `accountId` | `string` | 是 | 金库的账户 ID |
| `accountType` | `VaultAccountType` | 是 | 金库的账户类型 |
| `submitter` | `string` | 是 | 提交人（三方模式为 customer code，两方模式为 guard squad id） |
| `ecode` | `string` | 是 | 企业 code |
| `cmdType` | `string` | 是 | 命令类型 |
| `cmdBasic` | `Record<string, unknown>` | 否 | 命令 |
| `cmdForm` | `Record<string, unknown>` | 否 | 命令参数 |
| `businessId` | `string` | 是 | 业务 ID（主要是订单 ID） |
| `state` | `AuditTaskStatus \| string` | 是 | 任务状态 |
| `businessType` | `string` | 是 | 业务类型，如 `SYSTEM` / `BTC_TRANSFER` |
| `taskType` | `string` | 是 | 任务类型（`orders` 资金 / `issues` 系统操作） |
| `createTime` | `string` | 是 | 任务创建时间 |
| `updateTime` | `string` | 是 | 任务更新时间 |
| `signContent` | `string` | 是 | 签名内容 |
| `signContentKeyMapping` | `string` | 是 | 签名内容的映射 |
| `total` | `number` | 是 | 总参与审批数量 |
| `threshold` | `number` | 是 | 门限 |
| `signers` | `string[]` | 是 | 任务参与者 / 审核人 / 审批人等 |
| `algoType` | `AlgoType` | 是 | 签名算法 |
| `initiator` | `string` | 是 | 任务发起人 |
| `taskOperation` | `TaskOperation \| string` | 是 | 任务操作（`DEPLOY_SMART_CONTRACT` / `PAYOUT` / `WITHDRAW` / `ALLOCATE` / `SET_WHITE_LIST` / `BOARD` / `FUND_FLOW`） |
| `signersLevel` | `number` | 是 | — |
| `coinId` | `string` | 是 | — |
| `unitName` | `string` | 是 | — |
| `accountName` | `string` | 是 | — |
| `includes` | `string[]` | 是 | — |
| `sponsored` | `boolean` | 是 | — |
| `remark` | `string` | 是 | — |

## 回调验签

### `onCallback(req, handler)`

```typescript
sdk.onCallback(
  req: CallbackRequest,
  handler: (payload: CallbackPayload, event: string | undefined) => void | Promise<void>,
): Promise<void>
```

`CallbackRequest`：

```typescript
{
  headers: {
    'x-app-id'?: string;
    'x-timestamp'?: string;    // 毫秒时间戳
    'x-signature'?: string;    // "sha256=<hex>" 或裸 hex
    'x-event'?: string;        // 全局事件回调时存在
  },
  body: Record<string, unknown>; // 原始回调业务数据
}
```

**校验顺序**（任一步失败即抛 `SDKError(SIGNATURE_INVALID)`，handler 不会被调用）：

1. `x-app-id` / `x-timestamp` / `x-signature` 存在；
2. `x-app-id` 必须等于配置中的 `appId`；
3. `x-timestamp` 与当前时间差不超过 `callbackTimestampToleranceMs`（默认 5 分钟，`0` 关闭）；
4. HMAC-SHA256 签名比对（`timingSafeEqual`）。

**签名算法**

```
无 event：HMAC-SHA256(appSecret, appId + "." + timestamp + "." + md5(sortedJSON(data)))
有 event：HMAC-SHA256(appSecret, appId + "." + event + "." + timestamp + "." + md5(sortedJSON(data)))
```

`sortedJSON(data)` 为递归 key 排序后的 JSON。验签依赖平台发送的原始 body：**不要**在调用 `onCallback` 之前改写 `req.body`（类型转换、字段过滤、去 null 等）。

**示例（Express，含错误处理）**

```typescript
import express from 'express';
import { CregisCdkClient, SDKError, SDKErrorCode } from '@cregis-cdk/openplatform-node';

const sdk = new CregisCdkClient({
  baseUrl: 'https://custody-sit.cregis.ae/openplatform',
  appId: process.env.CREGIS_APP_ID!,
  appSecret: process.env.CREGIS_APP_SECRET!,
});

const app = express();
app.use('/webhooks/cregis', express.json()); // 保留平台发送的 body 原样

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
        // 验签通过后处理业务（建议按业务 id 做幂等）
        console.log('verified callback:', event, payload);
      },
    );
    res.status(200).json({ code: 0, message: 'ok' });
  } catch (error) {
    if (error instanceof SDKError && error.code === SDKErrorCode.SIGNATURE_INVALID) {
      // 验签失败：返回非 2xx，让平台按策略重试
      res.status(401).json({ code: 40101, message: error.message });
      return;
    }
    res.status(500).json({ code: 500, message: 'internal error' });
  }
});
```

`CallbackEventType`：`authorization.created` / `authorization.revoked` / `authorization.expired` / `transaction.completed` / `transaction.failed`。

## 错误处理

所有失败的调用都抛 `SDKError`。业务码（网关码或 custody 码）原样保留在 `error.apiCode`，SDK 另外把它归类到 `error.code`，并附带常量名、含义、分类与是否可重试。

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
    error.code;        // SDKErrorCode（分类）
    error.apiCode;     // 400030  ← 原始业务码
    error.apiConstant; // 'BOARD_NOT_EXIST'
    error.apiMeaning;  // 英文含义
    error.category;    // 'VALIDATION' | 'STATE' | 'CAPACITY' | 'INFRA' | 'AUTH'
    error.isRetryable; // 是否可重试
    error.httpStatus;  // HTTP 状态
    error.details;     // { apiCode, traceId }
  }
  if (isCustodyError(error)) {
    // 已登记的 custody 业务码
  }
  if (isRetryableError(error)) {
    // 可安全重试
  }
}
```

### 错误码 → SDK 分类

| 业务码来源 | `apiCode` | `code`（`SDKErrorCode`） | `isRetryable` |
|------------|-----------|--------------------------|---------------|
| 网关 | `40001` / `40002` | `VALIDATION_MISSING_REQUIRED` / `VALIDATION_INVALID_FORMAT` | 否 |
| 网关 | `40101`–`40107` | `API_UNAUTHORIZED` | 否 |
| 网关 | `40301` | `API_FORBIDDEN` | 否 |
| 网关 | `40401` | `API_NOT_FOUND` | 否 |
| 网关 | `40901` / `40902` | `API_CONFLICT` | 否 |
| 网关 | `42901` | `API_RATE_LIMITED` | 是（按 `Retry-After`） |
| 网关 | `500` | `API_SERVER_ERROR`（上游非 2xx，网关丢弃了上游响应体） | 是 |
| 网关 | `50001` / `50301` | `API_SERVER_ERROR` | 是 |
| Custody | `400103` | `CUSTODY_RESOURCE_NOT_EXISTS` | 否 |
| Custody | `300004` / `400440` | `CUSTODY_INSUFFICIENT_FUNDS` | 否 |
| Custody | 分类 `VALIDATION`（如 `400216`、`120042`） | `CUSTODY_VALIDATION_ERROR` | 否 |
| Custody | 分类 `STATE`（如 `400030`、`400006`） | `CUSTODY_STATE_ERROR` | 否 |
| Custody | 分类 `INFRA`（如 `400441`、`400012`） | `CUSTODY_BUSINESS_ERROR` | **是** |
| Custody | 其他已登记码 | `CUSTODY_BUSINESS_ERROR` | 见下表 |
| 未知 | 其他 `4xxxx` | `API_ERROR` | 否 |
| 传输层 | —（无 `apiCode`） | `HTTP_TIMEOUT` / `HTTP_NETWORK_ERROR` / `HTTP_REQUEST_FAILED` | 是 |

> 分类不是按码段推断的：`300004` 是唯一的 3xxxx 业务码，`120042` 是上游规则码。需要精确判断时请用 `error.apiConstant`（如 `'BOARD_NOT_EXIST'`）或 `CustodyErrorCode` 常量。

### 辅助函数

| 函数 | 说明 |
|------|------|
| `isCustodyError(error)` | 是否为已登记的 custody 业务码 |
| `isRetryableError(error)` | 安全读取 `error.isRetryable`（非 `SDKError` 返回 `false`） |
| `getCustodyErrorInfo(code)` | 返回 `{ constant, meaning（英文）, meaningZh（中文原文）, category, retryable }` |
| `CustodyErrorsByRoute[routeId]` | 某个网关接口可能返回的业务码列表 |
| `CustodyErrorCode` | 业务码常量表（如 `THIRD_PARTY_RESOURCE_KEY_NOT_EXISTS = 400103`） |

### SDK 内部错误码（无业务响应时）

| `SDKErrorCode` | 触发场景 |
|----------------|----------|
| `CONFIG_MISSING_BASE_URL` / `CONFIG_MISSING_APP_ID` / `CONFIG_MISSING_APP_SECRET` | 初始化缺少必填项 |
| `CONFIG_INVALID_APP_ID` | `appId` 非 UUID |
| `SIGNATURE_INVALID` | 回调验签失败 |
| `HTTP_REQUEST_FAILED` / `HTTP_NETWORK_ERROR` / `HTTP_TIMEOUT` | 传输层错误 |
| `TOKEN_NOT_FOUND` / `TOKEN_EXPIRED` / `TOKEN_REFRESH_FAILED` | OAuth 令牌问题（历史常量） |
| `SIGNATURE_TIMESTAMP_INVALID` / `SIGNATURE_NONCE_MISSING` | 时间戳 / nonce 校验常量 |

### Custody 业务码总表（35 个）

来源：`docs/third-party-api-error-codes.md`（SDK 内的 `src/core/custody-errors.ts` 由脚本生成）。分类与「可重试」为 SDK 侧约定。

| `code` | 常量 | 分类 | 可重试 | 含义 / 触发条件 |
|--------|------|------|--------|----------------|
| `120042` | `ONLY_ACQUIRING_ACCOUNT_ALLOWED` | VALIDATION | 否 | 归集来源账户不是 platform 创建的 acquiring 账户 |
| `300004` | `ACCOUNT_BALANCE_NOT_ENOUGH` | CAPACITY | 否 | 出金账户余额不足；账户冻结行更新影响行数为 0；归集时无可用地址或预估金额不足 |
| `400001` | `TASK_NOT_FOUND` | STATE | 否 | `taskId` 为空、按 taskId / 主键都查不到、或任务 ecode 与当前 key 不一致 |
| `400005` | `INIT_BOARD_FAILED` | STATE | 否 | 初始化 Board 时门限非法（≤0 或 > 守护人数），或 TrustVault `initBoard` 非 200 |
| `400006` | `ACCOUNT_NOT_EXIST` | STATE | 否 | 账户不存在或不属于当前企业：加币种引用外部账户、创建地址、出金、归集、修改资金流、修改白名单 |
| `400008` | `BOARD_EXIST` | STATE | 否 | 企业已有 `AVAILABLE` 或 `PENDING` 的 Board，不允许重复初始化 |
| `400011` | `OPERATION_NOT_SUPPORT` | VALIDATION | 否 | 添加用户时 ecode 与 key 所属企业不一致；地址查询的 accountType 非 PAYIN/PAYOUT/PRIMARY；出金 operation 非 payout/withdraw/allocate |
| `400012` | `CREATE_ADDRESS_FAILED` | INFRA | 是 | 加币种新增网络、或按账户创建地址时，TrustVault `getAddress` 非 200 |
| `400013` | `UPDATE_ACCOUNT_FAILED` | INFRA | 是 | 出金、提交任务的兜底 catch：任何非 `SparkException` 的异常 |
| `400026` | `MERCHANT_ACCOUNT_NOT_EXIST` | STATE | 否 | CRM 错误码：白名单变更时账户不属于当前 ecode / unit |
| `400027` | `WHITELIST_UPDATE_IN_PROGRESS` | STATE | 否 | 同账户已有 `PENDING` 的白名单变更 |
| `400030` | `BOARD_NOT_EXIST` | STATE | 否 | 修改 Board、资金流、白名单时企业没有 `AVAILABLE` 的 Board |
| `400036` | `CREATE_VAULT_FAILED` | INFRA | 是 | 三方注册企业时建项目返回 null，或 `ProjectInitHandler` 创建金库失败 |
| `400042` | `ACCOUNT_UNIT_NOT_EXIST` | STATE | 否 | unit 不存在、不属于当前企业，或不是当前开发者创建的 |
| `400048` | `ACCOUNT_GROUP_NOT_ACTIVATED` | STATE | 否 | 出金账户 `status = 0`（未激活） |
| `400056` | `CONTRACT_FACTORY_DEPLOY_FAILED` | INFRA | 是 | 创建 unit、加币种时新网络的合约工厂部署失败 |
| `400062` | `ACCOUNT_UNIT_NAME_EXIST` | STATE | 否 | 自定义 unit 名称在企业内已存在 |
| `400067` | `PUBLIC_KEY_EXIST` | STATE | 否 | 公钥已被其他用户占用；或同一邮箱试图更换公钥 |
| `400070` | `SIGNER_NOT_EXIST_OR_NOT_ENOUGH` | STATE | 否 | 初始化 Board 时 guardians 为空；加币种下发资金流任务时 TrustVault 未返回签名人 |
| `400083` | `ACCOUNT_POOLING` | STATE | 否 | 该账户正在归集中（Redis 归集锁被占用） |
| `400099` | `PASSWORD_FORMAT_ERROR` | VALIDATION | 否 | 密码为空、长度不足 8 位，或大小写/数字/特殊字符不足 3 类 |
| `400101` | `INVALID_PAYOUT_AMOUNT` | VALIDATION | 否 | 出金 payTo 按地址聚合后总金额 ≤ 0 |
| `400102` | `ENERGY_PERIOD_NOT_START` | INFRA | 是 | 归集时 TRON 能量租赁失败 |
| `400103` | `THIRD_PARTY_RESOURCE_KEY_NOT_EXISTS` | AUTH | 否 | `resourceAccessKey` 为空、不存在或状态非 `ACTIVE`（除注册企业外所有接口） |
| `400109` | `MERCHANT_NOT_EXIST` | STATE | 否 | 企业 ecode 为空或企业不存在（注册企业的入驻编排链路） |
| `400112` | `INIT_TREASURY_UNIT_FAILED` | INFRA | 是 | TrustVault 初始化 unit 非 200，或返回账户数与请求不一致 |
| `400119` | `BOARD_UPDATE_IN_PROGRESS` | STATE | 否 | 已有 `PENDING` 的 Board 变更 |
| `400120` | `FUNDFLOW_UPDATE_IN_PROGRESS` | STATE | 否 | 同金库账户已有 `PENDING` 的资金流变更 |
| `400127` | `MERCHANT_PROJECT_NOT_EXIST` | STATE | 否 | 按 key 的企业找不到项目；出金时按 unit 找不到项目 |
| `400214` | `PAY_TO_ADDRESS_EXCEED_LIMIT` | VALIDATION | 否 | 出金付款地址数超过网络上限（默认 150）；Travel Rule 开启时一对多付款 |
| `400215` | `COIN_ACCOUNT_ALREADY_EXISTS` | STATE | 否 | 加币种时该币种 + 网络已存在 |
| `400216` | `NETWORK_NOT_SUPPORT` | VALIDATION | 否 | 加币种的新网络不在项目支持网络内 |
| `400438` | `CREATE_MERCHANT_FAILED` | INFRA | 是 | 三方注册企业时企业落库返回 null |
| `400440` | `ADDRESS_BALANCE_NOT_ENOUGH` | CAPACITY | 否 | 出金来源地址为空；或地址可用额（扣除隔离资金与其他在途出金）不足以覆盖本单 |
| `400441` | `ADDRESS_BALANCE_CHECK_FAILED` | INFRA | 是 | 出金地址锁获取失败、被其他请求持有，或 Redis 不可用（fail-closed） |

## 环境地址

| 环境 | `baseUrl` |
|------|-----------|
| 本地 | `http://127.0.0.1:1000` |
| SIT 沙箱 | `https://custody-sit.cregis.ae/openplatform` |
| Keyfort 沙箱 | `https://custody.cregis.ae/openplatform` |
| Keyfort 生产 | `https://keyfort.cregis.com/openplatform` |

SDK 会自行拼接 `/api/thirdparty/...` 路径，`baseUrl` 不要带尾斜杠。

## 版本与变更

### 1.5.3

**修正**

- `MerchantRegisterRequest` 移除 `appId` 字段：网关按 Basic 凭证注入 `basic.appId`，调用方无需再传；中英文 README 示例与字段表同步更新。

### 1.5.2

**变更**

- 客户端类 `CregisSDK` 重命名为 `CregisCdkClient`（`CregisSDK` 保留为兼容别名）。

**修正**

- 移除未使用的 `AuthorizationResult` 类型定义（`oauth/authorizeUrl` 仅返回 `authorizeUrl` / `expiresIn`，实际返回类型为 `GetAuthorizationUrlResult`）。
- 文档更新（中英文 README、接入模式与金库环境、授权页语言说明）。

### 1.5.1

**新增接口**

- `getTaskDetail(authorizationId, query)` — 获取任务详情，转发至 `POST /api/thirdparty/task/detail`（上游 `GET /api/third-party/detail/task/{resourceAccessKey}`，`business` 转为 query 参数）。返回 `WCCIPCmdAuditTask[]`（无分页包装）；新增 `TaskDetailQuery` 类型（`businessId`、`taskType` 均必填）。

**变更**

- `UpdateBoardRequest`、`FundControlUpdateRequest`、`WhitelistUpdateRequest` 新增可选 `businessId`（三方业务 id）。不传时行为与 1.5.0 完全一致，签名的 `business` body 不变。

### 1.5.0

**新增接口**

- `listTasks(authorizationId, options?)` — 查询任务列表，转发至 `POST /api/thirdparty/treasury/tasks`（上游 `GET /api/third-party/list/task/{resourceAccessKey}`）。返回 `PaginatedResponse<WCCIPCmdAuditTask>`；新增 `TaskListQuery` 类型（`pageNum` / `pageSize` / `businessId` / `taskType` / `taskId` / `state`）。

### 1.4.0

**错误码**

- 新增 `CustodyErrorCode` / `CustodyErrorInfo` / `CustodyErrorsByRoute`（由 `docs/scripts/generate-error-codes.mjs` 从 `docs/third-party-api-error-codes.md` 生成）。`CustodyErrorInfo.meaning` 为英文说明（`SDKError.message` 也使用英文），中文原文保留在 `meaningZh`。
- `SDKError` 新增 `apiCode` / `apiConstant` / `apiMeaning` / `category` / `constant`；新增分类 `CUSTODY_VALIDATION_ERROR` / `CUSTODY_STATE_ERROR` / `CUSTODY_RESOURCE_NOT_EXISTS` / `CUSTODY_INSUFFICIENT_FUNDS` / `CUSTODY_BUSINESS_ERROR`，`isRetryable` 改为按登记表判断（INFRA 类才可重试）。
- 新增辅助函数 `isCustodyError` / `isRetryableError` / `getCustodyErrorInfo`。
- 网关 `500`（上游非 2xx、网关丢弃响应体）消息改为明确提示上游失败。

**响应类型修正**

- `createTreasuryUnit` 的返回类型 `CreateTreasuryUnitResponse` 改为 `TreasuryUnit` 的别名：上游 `POST /treasury/create` 返回的是 `ProjectUnit`（与 `create-custom`、`list` 相同），旧类型里的 `vaultCode` / `groupCode` / `gmaId` / `caaFactoryAddresses` 等字段在实际响应中不存在（旧结构保留为 `LegacyCreateTreasuryUnitResponse`，仅供迁移参考）。
- 依据 SIT 实测，下列字段改为可选：`ProjectUnitActivity` 的 `ledgerId` / `cpAccountId` / `businessId` / `kyaStatus`；`ProjectUnitTransferOutOrder` 的 `ledgerId` / `address` / `businessScope` / `travelRule*` / `kyt*` / `fee` / `callbackStatus` / `taskId` / `txId` / `note` / `businessId` / `vasp*` 等；`ProjectUnitTransferInOrder` 的 `treasuryUnitId` / `ledgerId` / `travelRule*` / `kyt*` / `note` 等；`UnitAccount` 的 `fundFlowCode` / `autoSignUrl` / `remark`；`TreasuryUnit.sort`。

**与网关 2026-10 修订后的响应保持一致**

- **地址**：新增 `ProjectUnitAccountAddress`（地址列表）替换旧的精简 `UnitAddress`（`UnitAddress` 保留为类型别名）；新增 `AccountAddressVO`（创建地址返回）。`createUnitAddress` 由 `void` 改为返回 `AccountAddressVO[]`，`createUnitAddressByAccount` 的元素类型同步改为 `AccountAddressVO`。
- **资金流水**：`ProjectUnitFundRecord` 新增 `fromAddr`、`toAddr`、`direction`。
- **出金订单**：`ProjectUnitTransferOutOrder` 新增 `vaspDid`、`vaspName`、`vaspReviewStatus`、`vaspReviewedBy`、`vaspReviewedAt`；`TransferOutOrderStatus` 新增 `BROADCAST_SUCCESS`、`VASP_MISMATCH_PENDING`。
- **活动记录**：`ActivityStatus` 新增 `BROADCAST_SUCCESS`。
- **用户**：`addUser` 返回 `ConsoleUser`（此前为 `Record<string, unknown>`）。
- **资金流规则**：`updateFundControl` 返回 `WCCIPCmdAuditTask`（此前为 `void`），`cusAccountId` 改为必填。
- **出金请求**：`CreatePayoutRequest` 的 `fromAccountId`、`fromAddress`、`orderId` 改为必填（上游 `ThirdPayoutRequest` 同步收紧）。
- **Travel Rule**：`TravelRulePayload` 新增 `beneficiaryVaspDid`、`beneficiaryVaspName`。
- **白名单**：`WhitelistUpdateRequest.cusAccountId` 改为必填。

### 1.3.0

**新增接口**

- `updateBoard(authorizationId, request)` — 修改 Board（护卫队），转发至 `POST /api/thirdparty/board/update`。返回审批任务 `WCCIPCmdAuditTask`，与 `initBoard` 的 `MerchantBoard` 不同。

### 1.2.0

**回调验签加固（不兼容变更）**

- `onCallback` 强制校验 `X-App-Id` 必须与配置的 `appId` 一致，`X-Timestamp` 必须落在 `callbackTimestampToleranceMs` 窗口内（默认 5 分钟，设为 `0` 关闭窗口校验），再验证 HMAC-SHA256 签名。
- 回调 handler 签名由 `(payload) => void` 改为 `(payload, event) => void | Promise<void>`，事件名来自 `X-Event`，缺失时为 `undefined`。升级后需同步修改 handler。

**其他**

- `merchant/register` 响应的 `authorizedId` 字段（即 `authorizationId`，首次注册时返回）；`resourceAccessKey` 经网关调用时会被剥离，改为可选。
- 请求携带 `User-Agent` 与 `X-SDK-Name` / `X-SDK-Version` / `X-SDK-Language`，网关据此记录 SDK 身份。

### 1.1.0

**新增接口**

- `createCustomUnit` — 创建自定义结构财务单元
- `getUnitAddressByAccount` — 按账户查询地址
- `createUnitAddressByAccount` — 按账户创建地址
- `registerMerchant` — 三方平台注册企业（幂等）
- `addUser` — 添加企业用户
- `initBoard` — 初始化 Board（护卫队）
- `addCoins` — 为财务单元添加币种
- `updateFundControl` — 更新资金控制规则
- `updateWhitelist` — 更新白名单

**修复**

- **签名**：`sortKeys` 现在递归排序数组内对象，与网关校验逻辑一致。旧版本在所有含对象数组的请求（如 `primaryManager`、`payTo`）上会得到 `40102 Invalid signature`。
- `getTreasuryUnitAddress` / `getUnitAddressByAccount` 返回类型由 `UnitAddress[]` 修正为 `PaginatedResponse<UnitAddress>`。
- `createUnitAddressByAccount` 返回类型由 `void` 修正为 `UnitAddress[]`。
- `getAuthorizationUrl`：新增官方 `callback` 参数；`redirectUri` 标记废弃（1.0.x 传入的 `redirectUri` 从未被网关使用）。
- **移除 `verifyOAuthToken`**：`oauth/verify` 是 Custody 后台回调网关的内部接口，不属于开发者 SDK 能力。

**测试**

- 单元测试 100 项；集成测试覆盖当时全部 24 个接口（本地与 SIT 双环境）。

### 1.0.1

首个发布版本（OAuth + Treasury + Payout + Transaction 基础能力）。

## 相关链接

- CDK 官网：https://cregis-cdk.github.io
- GitHub 组织：https://github.com/cregis-cdk
- Node.js SDK 仓库：https://github.com/cregis-cdk/openplatform-node
- npm 包：https://www.npmjs.com/package/@cregis-cdk/openplatform-node
- 签名规范：`docs/signature-spec.md`
- Custody 业务错误码：`docs/third-party-api-error-codes.md`

## License

MIT License
