import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { findServiceControllerViolations } from './service-controller.mjs';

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
