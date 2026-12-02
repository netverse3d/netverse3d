import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseAllDocuments, parse } from 'yaml';
import {
  GENERATED_HEADER,
  renderAll,
  STATIC_CONFIG_FILES,
  findMissingBackends,
  findUntrustedBackends,
  renderCompose,
  renderKubernetes,
  renderKubernetesMiddlewares,
  validateRoutes,
  validateStaticConfig,
} from './lib.mjs';

test('cấu hình HTTPS kế thừa bảo vệ gateway và chỉ bật TLS trên cổng web', () => {
  const files = renderAll(baseDoc([identity]));
  const config = parse(files['infra/gateway/compose/traefik-https.yaml'] ?? '{}');
  assert.deepEqual(config.entryPoints?.web.http?.tls, {});
  assert.equal(config.entryPoints.storage.http?.tls, undefined);
  assert.equal(config.providers.file.filename, undefined);
  assert.equal(config.providers.file.directory, '/etc/traefik/https');
  assert.deepEqual(validateStaticConfig(config), []);
  assert.equal(config.accessLog.fields.headers.defaultMode, 'drop');
});

function baseDoc(routes) {
  return {
    version: 1,
    entrypoints: { web: { port: 8000 }, storage: { port: 8333 } },
    policies: {
      'rate-api': { rateLimit: { average: 100, period: '1s', burst: 200 } },
      'rate-auth': { rateLimit: { average: 30, period: '1m', burst: 10 } },
      'body-1m': { maxRequestBodyBytes: 1048576 },
    },
    routes,
  };
}

const identity = {
  id: 'identity',
  entrypoint: 'web',
  prefix: '/api/identity/v1',
  strip: '/api/identity',
  backend: { service: 'identity', port: 3000 },
  policies: ['rate-api', 'body-1m'],
};
const identityAuth = {
  ...identity,
  id: 'identity-auth',
  prefix: '/api/identity/v1/auth',
  policies: ['rate-auth', 'body-1m'],
  priority: 200,
};
const media = {
  id: 'media',
  entrypoint: 'web',
  prefix: '/api/media/v1',
  strip: '/api/media',
  backend: { service: 'media', port: 3000 },
  policies: ['rate-api'],
};
const storage = {
  id: 'storage',
  entrypoint: 'storage',
  prefix: '/',
  backend: { service: 'object-store', port: 8333, namespace: 'netverse-data' },
  policies: [],
};
const web = {
  id: 'web',
  entrypoint: 'web',
  prefix: '/',
  backend: { service: 'web-3d', port: 80 },
  policies: ['rate-api'],
  priority: 1,
};
const wsGame = {
  id: 'ws-game',
  entrypoint: 'web',
  prefix: '/ws/game',
  backend: { service: 'game', port: 8080 },
  policies: [],
  enabled: false,
};
const wsProbe = {
  id: 'ws-probe',
  entrypoint: 'web',
  prefix: '/ws/_probe',
  strip: '/ws/_probe',
  backend: { service: 'gateway-probe', port: 80 },
  policies: [],
  environments: ['compose', 'k8s-conformance'],
};
const apiDocs = {
  id: 'api-docs',
  entrypoint: 'web',
  prefix: '/docs',
  backend: { service: 'api-docs', port: 8080 },
  policies: ['rate-api'],
  environments: ['compose-dev', 'k8s-local'],
};

function k8sDocs(doc, environment) {
  return parseAllDocuments(renderKubernetes(doc, { environment })).map((item) => item.toJS());
}

test('từ chối hai route trùng prefix trên cùng entrypoint', () => {
  const errors = validateRoutes(baseDoc([identity, { ...identity, id: 'identity-copy' }]));
  assert.ok(errors.some((error) => error.includes('duplicate prefix /api/identity/v1')));
});

test('cho phép cùng prefix ở hai entrypoint khác nhau', () => {
  assert.deepEqual(validateRoutes(baseDoc([web, storage])), []);
});

test('từ chối route API không theo dạng /api/<service>/v<n>', () => {
  const errors = validateRoutes(baseDoc([{ ...identity, prefix: '/identity/v1' }]));
  assert.ok(
    errors.some((error) => error.includes('identity') && error.includes('/api/<service>/v<n>')),
  );
});

test('từ chối strip không khớp tiền tố service', () => {
  const errors = validateRoutes(baseDoc([{ ...media, strip: '/api/identity' }]));
  assert.ok(errors.some((error) => error.includes('media') && error.includes('strip')));
});

test('từ chối prefix chứa .., ký tự mã hoá hoặc //', () => {
  for (const prefix of [
    '/api/media/v1/..',
    '/api/media/v1/%2e',
    '/api/media//v1',
    '/api/media/v1/',
  ]) {
    const errors = validateRoutes(baseDoc([{ ...media, prefix }]));
    assert.ok(errors.length > 0, `prefix ${prefix} must be rejected`);
  }
});

test('từ chối policy chưa khai báo', () => {
  const errors = validateRoutes(baseDoc([{ ...media, policies: ['rate-unknown'] }]));
  assert.ok(errors.some((error) => error.includes('rate-unknown')));
});

test('rule Compose khớp theo phần tử đường dẫn', () => {
  const config = parse(renderCompose(baseDoc([media])));
  assert.equal(
    config.http.routers.media.rule,
    'Path(`/api/media/v1`) || PathPrefix(`/api/media/v1/`)',
  );
});

test('strip đứng cuối danh sách middleware', () => {
  const config = parse(renderCompose(baseDoc([identity])));
  assert.deepEqual(config.http.routers.identity.middlewares, [
    'rate-api',
    'body-1m',
    'strip-identity',
  ]);
  assert.deepEqual(config.http.middlewares['strip-identity'], {
    stripPrefix: { prefixes: ['/api/identity'] },
  });
});

test('route auth có priority cao hơn route identity', () => {
  const config = parse(renderCompose(baseDoc([identity, identityAuth])));
  const authPriority = config.http.routers['identity-auth'].priority;
  const identityRule = config.http.routers.identity.rule;
  assert.equal(authPriority, 200);
  assert.ok(authPriority > identityRule.length);
});

test('route tắt hoặc khác môi trường không được sinh', () => {
  const doc = baseDoc([media, wsGame, wsProbe]);
  const compose = parse(renderCompose(doc));
  assert.deepEqual(Object.keys(compose.http.routers).sort(), ['media', 'ws-probe']);
  const k8sNames = k8sDocs(doc, 'k8s').map((item) => item.metadata.name);
  assert.deepEqual(k8sNames, ['media']);
  const conformanceNames = k8sDocs(doc, 'k8s-conformance').map((item) => item.metadata.name);
  assert.deepEqual(conformanceNames, ['ws-probe']);
});

test('tài liệu chỉ có route ở Compose dev và k3d local', () => {
  const doc = baseDoc([apiDocs, identity]);
  assert.deepEqual(validateRoutes(doc), []);
  assert.equal(parse(renderCompose(doc)).http.routers['api-docs'], undefined);
  assert.equal(
    parse(renderCompose(doc, { environment: 'compose-dev' })).http.routers['api-docs'].service,
    'api-docs',
  );
  assert.ok(parse(renderCompose(doc, { environment: 'compose-dev' })).http.routers.identity);
  assert.deepEqual(
    k8sDocs(doc, 'k8s').map((item) => item.metadata.name),
    ['identity'],
  );
  assert.deepEqual(
    k8sDocs(doc, 'k8s-local').map((item) => item.metadata.name),
    ['api-docs'],
  );
});

test('từ chối tài liệu trên môi trường production và route nội bộ', () => {
  for (const route of [
    { ...apiDocs, environments: ['compose'] },
    { ...apiDocs, environments: ['k8s'] },
    { ...apiDocs, prefix: '/api/identity/docs-json' },
    { ...apiDocs, strip: '/docs' },
    { ...apiDocs, backend: { service: 'identity', port: 3000 } },
  ]) {
    assert.ok(validateRoutes(baseDoc([route])).length > 0);
  }
});

test('Compose dev gắn UI và route, Compose gốc không gắn tài liệu', () => {
  const base = parse(readFileSync('infra/compose/compose.yaml', 'utf8'));
  const dev = parse(readFileSync('infra/compose/compose.dev.yaml', 'utf8'));
  const prodRoutes = parse(readFileSync('infra/gateway/compose/dynamic.yaml', 'utf8'));
  const devRoutes = parse(readFileSync('infra/gateway/compose/dynamic-dev.yaml', 'utf8'));
  assert.equal(base.services['api-docs'], undefined);
  assert.ok(base.services.gateway.volumes.some((volume) => volume.includes('/dynamic.yaml:')));
  assert.ok(dev.services.gateway.volumes.some((volume) => volume.includes('dynamic-dev.yaml:')));
  assert.equal(dev.services['api-docs'].profiles.includes('apps'), true);
  assert.equal(prodRoutes.http.routers['api-docs'], undefined);
  assert.equal(devRoutes.http.routers['api-docs'].service, 'api-docs');
});

test('cookie phiên không tới upstream ngoài Identity ở Compose và Kubernetes', () => {
  const doc = parse(readFileSync('infra/gateway/routes.yaml', 'utf8'));
  const compose = parse(renderCompose(doc));
  assert.equal(compose.http.middlewares['strip-cookies'].headers.customRequestHeaders.Cookie, '');
  for (const route of doc.routes.filter((item) => item.backend.service !== 'identity')) {
    assert.ok(route.policies.includes('strip-cookies'), route.id);
  }
  for (const route of doc.routes.filter((item) => item.backend.service === 'identity')) {
    assert.equal(route.policies.includes('strip-cookies'), false, route.id);
  }
  const middleware = parseAllDocuments(renderKubernetesMiddlewares(doc))
    .map((item) => item.toJS())
    .find((item) => item.metadata.name === 'strip-cookies');
  assert.equal(middleware.spec.headers.customRequestHeaders.Cookie, '');
});

test('HTTPRoute cắt tiền tố bằng ReplacePrefixMatch giữ /v1', () => {
  const [route] = k8sDocs(baseDoc([identityAuth]), 'k8s');
  const rule = route.spec.rules[0];
  assert.deepEqual(rule.matches, [
    { path: { type: 'PathPrefix', value: '/api/identity/v1/auth' } },
  ]);
  assert.deepEqual(rule.filters.at(-1), {
    type: 'URLRewrite',
    urlRewrite: { path: { type: 'ReplacePrefixMatch', replacePrefixMatch: '/v1/auth' } },
  });
  assert.deepEqual(rule.filters[0], {
    type: 'ExtensionRef',
    extensionRef: { group: 'traefik.io', kind: 'Middleware', name: 'rate-auth' },
  });
  const [probe] = k8sDocs(baseDoc([wsProbe]), 'k8s-conformance');
  assert.equal(probe.spec.rules[0].filters.at(-1).urlRewrite.path.replacePrefixMatch, '/');
});

test('route sang namespace khác sinh kèm ReferenceGrant', () => {
  const docs = k8sDocs(baseDoc([storage]), 'k8s');
  const route = docs.find((item) => item.kind === 'HTTPRoute');
  const grant = docs.find((item) => item.kind === 'ReferenceGrant');
  assert.deepEqual(route.spec.rules[0].backendRefs, [
    { name: 'object-store', namespace: 'netverse-data', port: 8333 },
  ]);
  assert.equal(grant.metadata.namespace, 'netverse-data');
  assert.deepEqual(grant.spec.from, [
    { group: 'gateway.networking.k8s.io', kind: 'HTTPRoute', namespace: 'netverse' },
  ]);
  assert.deepEqual(grant.spec.to, [{ group: '', kind: 'Service', name: 'object-store' }]);
});

test('tệp sinh chỉ có một dòng chú thích là header Code generated', () => {
  const doc = baseDoc([identity, identityAuth, media, storage, web, wsProbe]);
  for (const output of [
    renderCompose(doc),
    renderKubernetes(doc, { environment: 'k8s' }),
    renderKubernetes(doc, { environment: 'k8s-conformance' }),
    renderKubernetesMiddlewares(doc),
  ]) {
    const commentLines = output.split('\n').filter((line) => /^\s*#/.test(line) || / #/.test(line));
    assert.deepEqual(commentLines, [GENERATED_HEADER]);
    assert.ok(output.startsWith(`${GENERATED_HEADER}\n`));
  }
});

test('báo service sau cổng chưa đặt TRUST_PROXY_HOPS=1', () => {
  const compose = {
    services: {
      identity: { environment: { TRUST_PROXY_HOPS: '1' } },
      media: { environment: { NODE_ENV: 'development' } },
      'web-3d': {},
    },
  };
  assert.deepEqual(findUntrustedBackends(baseDoc([identity, media, web]), compose), ['media']);
});

test('chỉ xét tin proxy với service đã có trong Compose', () => {
  const compose = { services: { identity: { environment: { TRUST_PROXY_HOPS: 1 } } } };
  assert.deepEqual(findUntrustedBackends(baseDoc([identity, media]), compose), []);
});

test('báo backend của route chưa có trong Compose', () => {
  const compose = { services: { identity: {}, 'web-3d': {} } };
  assert.deepEqual(findMissingBackends(baseDoc([identity, media, web, storage, wsGame]), compose), [
    'media',
    'object-store',
  ]);
});

function safeStatic() {
  return {
    entryPoints: {
      web: { address: ':8000', forwardedHeaders: { insecure: false } },
      storage: { address: ':8333', forwardedHeaders: { insecure: false } },
      traefik: { address: ':8082' },
    },
    api: { dashboard: false },
    accessLog: { fields: { headers: { defaultMode: 'drop', names: { 'X-Request-Id': 'keep' } } } },
    providers: { file: { filename: '/etc/traefik/dynamic.yaml' } },
  };
}

test('cấu hình tĩnh không bật dashboard và không dùng provider docker', () => {
  assert.deepEqual(validateStaticConfig(safeStatic()), []);
  const dashboard = { ...safeStatic(), api: { dashboard: true } };
  assert.ok(validateStaticConfig(dashboard).some((error) => error.includes('dashboard')));
  const insecureApi = { ...safeStatic(), api: { dashboard: false, insecure: true } };
  assert.ok(validateStaticConfig(insecureApi).some((error) => error.includes('api.insecure')));
  const docker = { ...safeStatic(), providers: { docker: {} } };
  assert.ok(validateStaticConfig(docker).some((error) => error.includes('docker')));
});

test('cấu hình tĩnh từ chối tin X-Forwarded-For của client', () => {
  const insecure = safeStatic();
  insecure.entryPoints.web.forwardedHeaders = { insecure: true };
  assert.ok(validateStaticConfig(insecure).some((error) => error.includes('web')));
  const trusted = safeStatic();
  trusted.entryPoints.storage.forwardedHeaders = { trustedIPs: ['0.0.0.0/0'] };
  assert.ok(validateStaticConfig(trusted).some((error) => error.includes('storage')));
});

test('access log không ghi Authorization và Cookie', () => {
  for (const header of ['Authorization', 'Cookie']) {
    const config = safeStatic();
    config.accessLog.fields.headers.names[header] = 'keep';
    assert.ok(validateStaticConfig(config).some((error) => error.includes(header)));
  }
  const keepAll = safeStatic();
  keepAll.accessLog.fields.headers.defaultMode = 'keep';
  assert.ok(validateStaticConfig(keepAll).some((error) => error.includes('defaultMode')));
});

test('cấu hình tĩnh thật của repo qua kiểm', () => {
  for (const file of STATIC_CONFIG_FILES) {
    const config = parse(readFileSync(file, 'utf8'));
    assert.deepEqual(validateStaticConfig(config), [], file);
  }
  assert.equal(STATIC_CONFIG_FILES.length, 2);
});

test('payment là backend sau cổng phải tin một proxy', () => {
  const payment = {
    id: 'payment-webhooks',
    entrypoint: 'web',
    prefix: '/api/payment/v1/webhooks',
    strip: '/api/payment',
    backend: { service: 'payment', port: 3000 },
    policies: ['rate-api'],
  };
  const compose = { services: { payment: { environment: { NODE_ENV: 'development' } } } };
  assert.deepEqual(findUntrustedBackends(baseDoc([payment]), compose), ['payment']);
  compose.services.payment.environment.TRUST_PROXY_HOPS = '1';
  assert.deepEqual(findUntrustedBackends(baseDoc([payment]), compose), []);
});
