import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import {
  findCrossModuleRepositoryViolations,
  findGuardRepositoryViolations,
  findNestRepositoryExports,
  findServicePersistenceViolations,
  serviceBoundaryInventory,
  findServiceControllerViolations,
} from './service-controller.mjs';

function fixture(files) {
  const root = mkdtempSync(join(tmpdir(), 'service-boundary-'));
  for (const [name, content] of Object.entries(files)) {
    const file = join(root, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  return root;
}

const controller = 'services/sample/src/modules/order/controllers/order.controller.ts';

test('chặn controller nhập repository qua đường tương đối và bí danh', () => {
  for (const specifier of [
    '../repositories/order.repository',
    '@app/modules/order/repositories/order.repository',
  ]) {
    const root = fixture({ [controller]: `import { Repo } from '${specifier}';` });
    assert.equal(findServiceControllerViolations(root).length, 1);
  }
});

test('chặn controller nhập Prisma và mật mã dưới tên thay thế', () => {
  for (const specifier of ['@app/infrastructure/prisma/prisma.service', 'node:crypto', 'crypto']) {
    const root = fixture({ [controller]: `import { value as alias } from '${specifier}';` });
    assert.equal(findServiceControllerViolations(root).length, 1);
  }
});

test('chặn đi đường vòng qua export lại repository', () => {
  const root = fixture({
    [controller]: "import { Repo } from '../public';",
    'services/sample/src/modules/order/public.ts':
      "export { Repo } from './repositories/order.repository';",
  });
  assert.equal(findServiceControllerViolations(root).length, 1);
});

test('controller được gọi service và chuyển đổi dữ liệu HTTP', () => {
  const root = fixture({
    [controller]: "import { OrderService } from '../services/order.service';",
  });
  assert.deepEqual(findServiceControllerViolations(root), []);
});

test('chặn import kiểu, require và import động tới repository', () => {
  for (const source of [
    "import type { Repo } from '../repositories/order.repository';",
    "const repo = require('../repositories/order.repository');",
    "const repo = import('../repositories/order.repository');",
  ]) {
    assert.equal(findServiceControllerViolations(fixture({ [controller]: source })).length, 1);
  }
});

test('quét controller trong service mới và bỏ qua thư mục sinh tự động', () => {
  const root = fixture({
    'services/new-service/src/orders/new.controller.ts':
      "import { PrismaClient } from '@app/infrastructure/prisma/client';",
    'services/new-service/src/generated/ignored.controller.ts': "import 'node:crypto';",
  });
  assert.equal(findServiceControllerViolations(root).length, 1);
});

test('không coi import nằm trong chuỗi hay chú thích là phụ thuộc', () => {
  const root = fixture({
    [controller]: "const example = \"import 'node:crypto'\";\n// import 'crypto'",
  });
  assert.deepEqual(findServiceControllerViolations(root), []);
});

test('chặn controller nhập Prisma Client trực tiếp', () => {
  const root = fixture({ [controller]: "import { PrismaClient } from '@prisma/client';" });
  assert.equal(findServiceControllerViolations(root).length, 1);
});

test('chặn repository được import rồi export lại qua barrel', () => {
  const root = fixture({
    [controller]: "import { Repo } from '../public';",
    'services/sample/src/modules/order/public.ts':
      "import { Repo } from './repositories/order.repository'; export { Repo };",
  });
  assert.equal(findServiceControllerViolations(root).length, 1);
});

test('kiểm lớp có decorator Controller dù tên tệp không theo quy ước', () => {
  const root = fixture({
    'services/sample/src/modules/order/auth.ts':
      "import { Controller } from '@nestjs/common'; import { Repo } from './repositories/order.repository'; @Controller() class Auth {}",
  });
  assert.equal(findServiceControllerViolations(root).length, 1);
});

test('nhận controller khi decorator được đổi tên hoặc dùng namespace', () => {
  for (const decorator of [
    "import { Controller as Route } from '@nestjs/common'; @Route() class Auth {}",
    "import * as Nest from '@nestjs/common'; @Nest.Controller() class Auth {}",
  ]) {
    const root = fixture({
      'services/sample/src/modules/order/auth.ts': `import { Repo } from './repositories/order.repository'; ${decorator}`,
    });
    assert.equal(findServiceControllerViolations(root).length, 1);
  }
});

test('chặn repository không nằm trong thư mục repositories', () => {
  const root = fixture({ [controller]: "import { Repo } from './order.repository';" });
  assert.equal(findServiceControllerViolations(root).length, 1);
});

test('chặn export mặc định của mật mã được import', () => {
  const root = fixture({
    [controller]: "import signer from '../public';",
    'services/sample/src/modules/order/public.ts':
      "import { createHmac } from 'node:crypto'; export default createHmac;",
  });
  assert.equal(findServiceControllerViolations(root).length, 1);
});

test('theo export lại qua đường dẫn đuôi js tới tệp TypeScript', () => {
  const root = fixture({
    [controller]: "import { Repo } from '../public.js';",
    'services/sample/src/modules/order/public.ts':
      "export { Repo } from './repositories/order.repository.js';",
  });
  assert.equal(findServiceControllerViolations(root).length, 1);
});

test('chặn controller nhập Prisma client sinh trong service', () => {
  const root = fixture({
    [controller]: "import { PrismaClient } from '../../../../generated/prisma/client';",
  });
  assert.equal(findServiceControllerViolations(root).length, 1);
});

test('module không được nhập trực tiếp repository nội bộ của module khác', () => {
  const root = fixture({
    'services/sample/src/modules/refunds/services/refund.service.ts':
      "import { Repo } from '@app/modules/payments/repositories/payment.repository';",
  });
  assert.equal(findCrossModuleRepositoryViolations(root).length, 1);
});

test('module được dùng repository của chính nó và service của module khác', () => {
  const root = fixture({
    'services/sample/src/modules/refunds/services/refund.service.ts':
      "import { Repo } from '../repositories/refund.repository'; import { PaymentService } from '@app/modules/payments/services/payment.service';",
  });
  assert.deepEqual(findCrossModuleRepositoryViolations(root), []);
});

test('chặn module nhập repository khác qua barrel và alias', () => {
  const root = fixture({
    'services/sample/src/modules/refunds/services/refund.service.ts':
      "import { Repo } from '@app/modules/payments/public';",
    'services/sample/src/modules/payments/public.ts':
      "export { Repo } from './repositories/payment.repository';",
  });
  assert.equal(findCrossModuleRepositoryViolations(root).length, 1);
});

test('không báo service hợp lệ khi barrel cũng export repository khác', () => {
  const root = fixture({
    'services/sample/src/modules/refunds/services/refund.service.ts':
      "import { Service } from '@app/modules/payments/public';",
    'services/sample/src/modules/payments/public.ts':
      "export { Service } from './services/service'; export { Repo } from './repositories/payment.repository';",
  });
  assert.deepEqual(findCrossModuleRepositoryViolations(root), []);
});

test('chặn import equals require tới repository module khác', () => {
  const root = fixture({
    'services/sample/src/modules/refunds/refund.ts':
      "import Repo = require('../payments/repositories/payment.repository');",
  });
  assert.equal(findCrossModuleRepositoryViolations(root).length, 1);
});

test('chặn repository tên repo ngoài thư mục repositories', () => {
  const root = fixture({
    'services/sample/src/modules/refunds/refund.ts':
      "import { Repo } from '../payments/payment.repo';",
  });
  assert.equal(findCrossModuleRepositoryViolations(root).length, 1);
});

test('chặn tệp tsx nhập repository của module khác', () => {
  const root = fixture({
    'services/sample/src/modules/refunds/refund.tsx':
      "import { Repo } from '../payments/repositories/payment.repository';",
  });
  assert.equal(findCrossModuleRepositoryViolations(root).length, 1);
});

test('service không được truy cập bảng trực tiếp qua transaction hay bí danh transaction', () => {
  for (const body of [
    'async function run(tx: PrismaDb) { return tx.payment_intents.findUnique({}); }',
    'async function run(database: DbTransaction) { return database.session.updateMany({}); }',
    'async function run(transaction: Prisma.TransactionClient) { return transaction.$queryRaw`SELECT 1`; }',
  ]) {
    const root = fixture({ 'services/sample/src/modules/orders/services/orders.service.ts': body });
    assert.equal(findServicePersistenceViolations(root).length, 1);
  }
});

test('service được truyền transaction cho repository mà không trực tiếp truy cập bảng', () => {
  const root = fixture({
    'services/sample/src/modules/orders/services/orders.service.ts':
      'async function run(tx: PrismaDb) { return repository.save(order, tx); }',
  });
  assert.deepEqual(findServicePersistenceViolations(root), []);
});

test('chặn import equals được xuất lại qua barrel', () => {
  const root = fixture({
    'services/sample/src/modules/refunds/refund.ts': "import { Repo } from '../payments/public';",
    'services/sample/src/modules/payments/public.ts':
      "import Repo = require('./repositories/payment.repository'); export { Repo };",
  });
  assert.equal(findCrossModuleRepositoryViolations(root).length, 1);
});

test('kiểm import repository xuyên module trong tệp mts và cts', () => {
  for (const extension of ['mts', 'cts']) {
    const root = fixture({
      [`services/sample/src/modules/refunds/refund.${extension}`]:
        "import Repo from '../payments/repositories/payment.repository';",
    });
    assert.equal(findCrossModuleRepositoryViolations(root).length, 1);
  }
});

test('theo barrel index tsx và ánh xạ mjs tới mts', () => {
  for (const [entry, barrel, repository] of [
    ['../payments/public', 'public/index.tsx', '../repositories/payment.repository'],
    ['../payments/public.mjs', 'public.mts', './repositories/payment.repository'],
  ]) {
    const root = fixture({
      'services/sample/src/modules/refunds/refund.ts': `import { Repo } from '${entry}';`,
      [`services/sample/src/modules/payments/${barrel}`]: `export { Repo } from '${repository}';`,
    });
    assert.equal(findCrossModuleRepositoryViolations(root).length, 1);
  }
});

test('không nhầm đối tượng tx hay import kiểu với truy cập Prisma', () => {
  for (const code of [
    'function run(tx: Message) { return tx.customer.create(); }',
    "import type { PrismaClient } from '@prisma/client'; let client: PrismaClient;",
  ]) {
    const root = fixture({ 'services/sample/src/modules/orders/services/orders.service.ts': code });
    assert.deepEqual(findServicePersistenceViolations(root), []);
  }
});

test('chặn transaction suy luận, truy cập động và tách model', () => {
  for (const code of [
    'function run() { return repo.transaction(async (database) => database.user.findMany()); }',
    "function run(tx: PrismaDb) { return tx['user'].findMany(); }",
    'function run(tx: PrismaDb) { const { user } = tx; return user.findMany(); }',
    "import * as P from '@prisma/client'; const prisma = new P.PrismaClient();",
  ]) {
    const root = fixture({ 'services/sample/src/modules/orders/services/orders.service.ts': code });
    assert.equal(findServicePersistenceViolations(root).length, 1);
  }
});

test('nhận repository theo tên lớp dù tệp không theo quy ước', () => {
  const root = fixture({
    'services/sample/src/modules/refunds/refund.ts':
      "import { PaymentRepository } from '../payments/storage/prisma-payments';",
    'services/sample/src/modules/payments/storage/prisma-payments.ts':
      'export class PaymentRepository {}',
  });
  assert.equal(findCrossModuleRepositoryViolations(root).length, 1);
});

test('chặn repository được xuất thành instance qua barrel', () => {
  const root = fixture({
    'services/sample/src/modules/refunds/refund.ts':
      "import { repository } from '../payments/public';",
    'services/sample/src/modules/payments/public.ts':
      "import { Repo } from './repositories/payment.repository'; export const repository = new Repo();",
  });
  assert.equal(findCrossModuleRepositoryViolations(root).length, 1);
});

test('service bắt model alias, method truy cập bằng ngoặc và tệp tsx', () => {
  for (const [file, code] of [
    [
      'a.service.ts',
      'function run(tx: PrismaDb) { const user = tx.user; return user.findMany(); }',
    ],
    ['a.service.ts', "function run(tx: PrismaDb) { return tx.user['findMany'](); }"],
    ['a.service.tsx', 'function run(tx: PrismaDb) { return tx.user.findMany(); }'],
  ]) {
    const root = fixture({ [`services/sample/src/modules/orders/services/${file}`]: code });
    assert.equal(findServicePersistenceViolations(root).length, 1);
  }
});

test('không nhầm kiểu transaction hoặc import PrismaService không liên quan', () => {
  for (const code of [
    'function run(db: AuditTransactionClient) { return db.customer.create(); }',
    "import { PrismaService } from './types'; export const value = PrismaService;",
    'function a(db: PrismaDb) { return repo.save(db); } function b(db: Message) { return db.customer.create(); }',
  ]) {
    const root = fixture({ 'services/sample/src/modules/orders/services/orders.service.ts': code });
    assert.deepEqual(findServicePersistenceViolations(root), []);
  }
});

test('nhận lớp repository được xuất dưới tên khác hoặc mặc định', () => {
  for (const [statement, source] of [
    [
      "import { Data } from '../payments/storage/db';",
      'class PaymentRepository {} export { PaymentRepository as Data };',
    ],
    ["import Data from '../payments/storage/db';", 'export default class PaymentRepository {}'],
  ]) {
    const root = fixture({
      'services/sample/src/modules/refunds/refund.ts': statement,
      'services/sample/src/modules/payments/storage/db.ts': source,
    });
    assert.equal(findCrossModuleRepositoryViolations(root).length, 1);
  }
});

test('nhận repository được trả từ hàm export của barrel', () => {
  const root = fixture({
    'services/sample/src/modules/refunds/refund.ts':
      "import { getRepo } from '../payments/public';",
    'services/sample/src/modules/payments/public.ts':
      "import { Repo } from './repositories/payment.repository'; export function getRepo() { return new Repo(); }",
  });
  assert.equal(findCrossModuleRepositoryViolations(root).length, 1);
});

test('nhận transaction qua thuộc tính, phép gán và callback', () => {
  for (const code of [
    'class S { constructor(private db: PrismaDb) {} go() { return this.db.user.findMany(); } }',
    'function run(db: PrismaDb) { let q; q = db; return q.user.findMany(); }',
    'function run() { return withTransaction(async db => db.user.findMany()); }',
  ]) {
    const root = fixture({ 'services/sample/src/modules/orders/services/orders.service.ts': code });
    assert.equal(findServicePersistenceViolations(root).length, 1);
  }
});

test('không nhầm biến che transaction trong block là Prisma', () => {
  const root = fixture({
    'services/sample/src/modules/orders/services/orders.service.ts':
      'function run(db: PrismaDb) { { let db: Message; db.customer.create(); } return repo.save(db); }',
  });
  assert.deepEqual(findServicePersistenceViolations(root), []);
});

test('namespace không truy cập lớp repository không được export', () => {
  const root = fixture({
    'services/sample/src/modules/refunds/refund.ts':
      "import * as payment from '../payments/storage/db';",
    'services/sample/src/modules/payments/storage/db.ts':
      'class PrivateRepository {} export class Service {}',
  });
  assert.deepEqual(findCrossModuleRepositoryViolations(root), []);
});

test('không nhầm tham số che import trong hàm barrel', () => {
  const root = fixture({
    'services/sample/src/modules/refunds/refund.ts':
      "import { getName } from '../payments/public';",
    'services/sample/src/modules/payments/public.ts':
      "import { Repo } from './repositories/payment.repository'; export function getName(Repo: { name: string }) { return Repo.name; }",
  });
  assert.deepEqual(findCrossModuleRepositoryViolations(root), []);
});

test('không nhầm method trùng tên SQL trên logger với truy cập Prisma', () => {
  const root = fixture({
    'services/sample/src/modules/orders/services/orders.service.ts':
      'function run(logger: Logger) { return logger.$queryRaw(); }',
  });
  assert.deepEqual(findServicePersistenceViolations(root), []);
});

test('controller không được nhập crypto hay repository qua import equals', () => {
  for (const specifier of ['node:crypto', '../repositories/order.repository']) {
    const root = fixture({ [controller]: `import dependency = require('${specifier}');` });
    assert.equal(findServiceControllerViolations(root).length, 1);
  }
});

test('kiểm kê nhận đủ service, controller và tệp module', () => {
  const root = fixture({
    [controller]: "import { Service } from '../services/order.service';",
    'services/sample/src/modules/order/services/order.service.ts': 'export class Service {}',
    'services/other/src/index.ts': 'export const value = 1;',
    'services/empty/README.md': 'placeholder',
  });
  assert.deepEqual(serviceBoundaryInventory(root), {
    services: 2,
    controllers: 1,
    moduleFiles: 2,
    details: [
      { name: 'other', controllers: 0, moduleFiles: 0 },
      { name: 'sample', controllers: 1, moduleFiles: 2 },
    ],
  });
});

test('controller nhập service qua barrel không bị nhầm với repository khác', () => {
  const root = fixture({
    [controller]: "import { Service } from '../public';",
    'services/sample/src/modules/order/public.ts':
      "export { Service } from './services/service'; export { Repo } from './repositories/order.repository';",
  });
  assert.deepEqual(findServiceControllerViolations(root), []);
});

test('controller không nhập repository hậu tố repo ngoài thư mục repositories', () => {
  const root = fixture({ [controller]: "import { Repo } from '../order.repo';" });
  assert.equal(findServiceControllerViolations(root).length, 1);
});

test('service không dùng model tách từ transaction trên this', () => {
  const root = fixture({
    'services/sample/src/modules/orders/services/orders.service.ts':
      'class S { constructor(private db: PrismaDb) {} go() { const user = this.db.user; return user.findMany(); } }',
  });
  assert.equal(findServicePersistenceViolations(root).length, 1);
});

test('controller không nhập lớp repository qua tệp ngoài quy ước', () => {
  const root = fixture({
    [controller]: "import { PaymentRepository as Data } from '../storage/db';",
    'services/sample/src/modules/order/storage/db.ts': 'export class PaymentRepository {}',
  });
  assert.equal(findServiceControllerViolations(root).length, 1);
});

test('nhận lớp service ngoài tệp hậu tố service', () => {
  const root = fixture({
    'services/sample/src/modules/orders/a.ts':
      "import { PrismaClient } from '@prisma/client'; export class FooService { private db = new PrismaClient(); }",
  });
  assert.equal(findServicePersistenceViolations(root).length, 1);
});

test('module không được export repository kể cả khi import đổi tên', () => {
  const root = fixture({
    'services/sample/src/modules/orders/orders.module.ts':
      "import { OrderRepository as Store } from './repositories/order.repository'; @Module({providers:[Store], exports:[Store]}) class Orders {}",
  });
  assert.equal(findNestRepositoryExports(root).length, 1);
});

test('module được giữ repository nội bộ và export service', () => {
  const root = fixture({
    'services/sample/src/modules/orders/orders.module.ts':
      "import { OrderRepository } from './repositories/order.repository'; @Module({providers:[OrderRepository], exports:[OrderService]}) class Orders {}",
  });
  assert.deepEqual(findNestRepositoryExports(root), []);
});

test('guard không được phụ thuộc repository trực tiếp hoặc qua barrel', () => {
  for (const [importPath, barrel] of [
    ['../repositories/session.repository', undefined],
    ['../public', "export { SessionRepository } from './repositories/session.repository';"],
  ]) {
    const files = {
      'services/sample/src/modules/auth/guards/session.guard.ts': `import { SessionRepository } from '${importPath}';`,
    };
    if (barrel) files['services/sample/src/modules/auth/public.ts'] = barrel;
    assert.equal(findGuardRepositoryViolations(fixture(files)).length, 1);
  }
});

test('guard được gọi service kiểm trạng thái phiên', () => {
  const root = fixture({
    'services/sample/src/modules/auth/guards/session.guard.ts':
      "import { SessionService } from '../services/session.service';",
  });
  assert.deepEqual(findGuardRepositoryViolations(root), []);
});

test('chặn repository được export qua barrel và decorator Module đổi tên', () => {
  const root = fixture({
    'services/sample/src/modules/orders/orders.module.ts':
      "import { Module as Feature } from '@nestjs/common'; import { Repo } from './public'; @Feature({exports:[Repo]}) class Orders {}",
    'services/sample/src/modules/orders/public.ts':
      "export { Repo } from './repositories/order.repository';",
  });
  assert.equal(findNestRepositoryExports(root).length, 1);
});

test('chặn repository export qua namespace và danh sách spread', () => {
  for (const metadata of ['exports:[data.Repo]', 'exports:[...providers]']) {
    const root = fixture({
      'services/sample/src/modules/orders/orders.module.ts': `import * as data from './repositories/order.repository'; const providers = [data.Repo]; @Module({${metadata}}) class Orders {}`,
    });
    assert.equal(findNestRepositoryExports(root).length, 1);
  }
});

test('tìm guard có decorator trong tệp không theo hậu tố', () => {
  const root = fixture({
    'services/sample/src/modules/auth/protect.ts':
      "import { Injectable } from '@nestjs/common'; import { Repo } from './repositories/session.repository'; @Injectable() class AccessGuard {}",
  });
  assert.equal(findGuardRepositoryViolations(root).length, 1);
});

test('namespace module chỉ export service không bị nhầm với repository khác', () => {
  const root = fixture({
    'services/sample/src/modules/orders/orders.module.ts':
      "import * as data from './public'; @Module({exports:[data.Service]}) class Orders {}",
    'services/sample/src/modules/orders/public.ts':
      "export { Repo } from './repositories/order.repository'; export { Service } from './services/order.service';",
  });
  assert.deepEqual(findNestRepositoryExports(root), []);
});

test('phát hiện Module qua namespace Nest và exports là biến mảng', () => {
  for (const source of [
    "import * as nest from '@nestjs/common'; import { Repo } from './repositories/order.repository'; @nest.Module({exports:[Repo]}) class Orders {}",
    "import { Repo } from './repositories/order.repository'; const providers=[Repo]; @Module({exports:providers}) class Orders {}",
  ]) {
    const root = fixture({ 'services/sample/src/modules/orders/orders.module.ts': source });
    assert.equal(findNestRepositoryExports(root).length, 1);
  }
});

test('guard không được import Prisma trực tiếp', () => {
  for (const path of ['@prisma/client', '@app/infrastructure/prisma/prisma.service']) {
    const root = fixture({
      'services/sample/src/modules/auth/guards/auth.guard.ts': `import { PrismaClient } from '${path}';`,
    });
    assert.equal(findGuardRepositoryViolations(root).length, 1);
  }
});

test('không export repository thông qua token của custom provider', () => {
  for (const token of ["'STORE'", 'STORE']) {
    const root = fixture({
      'services/sample/src/modules/orders/orders.module.ts': `import { Repo } from './repositories/order.repository'; const STORE = Symbol('store'); @Module({providers:[{provide:${token},useClass:Repo}],exports:[${token}]}) class Orders {}`,
    });
    assert.equal(findNestRepositoryExports(root).length, 1);
  }
});

test('chặn export token repository qua mảng spread hoặc useExisting', () => {
  for (const source of [
    "import { Repo } from './repositories/order.repository'; const TOKEN='STORE'; const exposed=[TOKEN]; @Module({providers:[{provide:TOKEN,useClass:Repo}],exports:[...exposed]}) class Orders {}",
    "import { Repo } from './repositories/order.repository'; @Module({providers:[{provide:'STORE',useExisting:Repo}],exports:['STORE']}) class Orders {}",
  ]) {
    const root = fixture({ 'services/sample/src/modules/orders/orders.module.ts': source });
    assert.equal(findNestRepositoryExports(root).length, 1);
  }
});

test('nhận Nest module ngoài tệp hậu tố module', () => {
  const root = fixture({
    'services/sample/src/modules/orders/composition.ts':
      "import { Repo } from './repositories/order.repository'; @Module({providers:[Repo],exports:[Repo]}) class Orders {}",
  });
  assert.equal(findNestRepositoryExports(root).length, 1);
});

test('nhận guard implements CanActivate dù tên lớp khác quy ước', () => {
  const root = fixture({
    'services/sample/src/modules/auth/protect.ts':
      "import { CanActivate } from '@nestjs/common'; import { Repo } from './repositories/session.repository'; export class Auth implements CanActivate { canActivate(){ return true } }",
  });
  assert.equal(findGuardRepositoryViolations(root).length, 1);
});

test('nhận guard implements CanActivate được import với bí danh', () => {
  const root = fixture({
    'services/sample/src/modules/auth/protect.ts':
      "import { CanActivate as Gate } from '@nestjs/common'; import { Repo } from './repositories/session.repository'; export class Auth implements Gate { canActivate(){ return true } }",
  });
  assert.equal(findGuardRepositoryViolations(root).length, 1);
});

test('kiểm use case nằm trong thư mục services dù không có hậu tố Service', () => {
  const root = fixture({
    'services/sample/src/modules/orders/services/create-order.ts':
      "import { PrismaService } from '@app/infrastructure/prisma/prisma.service'; export class CreateOrder { constructor(private db: PrismaService) {} run(){ return this.db.order.findMany(); } }",
  });
  assert.equal(findServicePersistenceViolations(root).length, 1);
});

test('kiểm use case trong thư mục use-cases của module', () => {
  const root = fixture({
    'services/sample/src/modules/orders/use-cases/create-order.ts':
      "import { PrismaService } from '@app/infrastructure/prisma/prisma.service'; export class CreateOrder { constructor(private db: PrismaService) {} run(){ return this.db.order.findMany(); } }",
  });
  assert.equal(findServicePersistenceViolations(root).length, 1);
});

test('kiểm service ở thư mục gốc src', () => {
  const root = fixture({
    'services/sample/src/orders.service.ts':
      "import { PrismaService } from '@app/infrastructure/prisma/prisma.service'; export class OrdersService { constructor(private db: PrismaService) {} run(){ return this.db.order.findMany(); } }",
  });
  assert.equal(findServicePersistenceViolations(root).length, 1);
});
