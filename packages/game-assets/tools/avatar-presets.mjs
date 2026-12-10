import { createHash } from 'node:crypto';
import {
  createReadStream,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { launchChrome } from '../../../scripts/browser/cdp.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const threeRoot = dirname(dirname(createRequire(import.meta.url).resolve('three')));
export const PRESETS_FILE = join(root, 'avatar-presets.json');
export const AVATARS_DIR = join(root, 'exported', 'avatars');
export const MANIFEST_FILE = join(AVATARS_DIR, 'manifest.json');
const RENDER_TIMEOUT = 10 * 60 * 1000;
const TYPES = {
  '.html': 'text/html',
  '.mjs': 'text/javascript',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
};

export function avatarFileName(id, size) {
  return `${id}-${size}.webp`;
}

export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export function manifestOf(plan, readImage) {
  return {
    sizes: plan.outputs,
    presets: plan.presets.map(({ id }) => ({
      id,
      images: Object.fromEntries(
        plan.outputs.map((size) => {
          const file = avatarFileName(id, size);
          const bytes = readImage(file);
          return [String(size), { file, bytes: bytes.length, sha256: sha256(bytes) }];
        }),
      ),
    })),
  };
}

function serve() {
  const server = createServer((request, response) => {
    const pathname = decodeURIComponent(request.url.split('?')[0]);
    const [base, rest] = pathname.startsWith('/three/')
      ? [threeRoot, pathname.slice('/three/'.length)]
      : [root, pathname.slice(1)];
    const file = resolve(base, rest);
    const inside = file === base || file.startsWith(base + sep);
    if (!inside || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    });
    createReadStream(file).pipe(response);
  });
  return new Promise((ready) => server.listen(0, '127.0.0.1', () => ready(server)));
}

export async function renderAvatarPresets({ out = AVATARS_DIR, only = null } = {}) {
  const plan = JSON.parse(readFileSync(PRESETS_FILE, 'utf8'));
  const wanted = only ? plan.presets.filter(({ id }) => only.includes(id)) : plan.presets;
  if (wanted.length === 0) throw new RangeError('no preset matches the selection');
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await launchChrome({ width: plan.size, height: plan.size });
  try {
    await browser.openPage(`${origin}/tools/avatar-presets/render.html`);
    await browser.waitFor('typeof window.__avatarPresets === "string"', RENDER_TIMEOUT);
    const { results, error } = JSON.parse(String(await browser.evaluate('window.__avatarPresets')));
    if (error) throw new Error(`render failed: ${error}`);
    if (!only) rmSync(out, { recursive: true, force: true });
    mkdirSync(out, { recursive: true });
    const chosen = new Set(wanted.map(({ id }) => id));
    for (const { id, images } of results) {
      if (!chosen.has(id)) continue;
      for (const [size, url] of Object.entries(images)) {
        writeFileSync(
          join(out, avatarFileName(id, size)),
          Buffer.from(url.split(',')[1], 'base64'),
        );
      }
    }
    if (!only) {
      const manifest = manifestOf(plan, (file) => readFileSync(join(out, file)));
      const file = join(out, 'manifest.json');
      const prettier = await import('prettier');
      const options = (await prettier.resolveConfig(file)) ?? {};
      writeFileSync(
        file,
        await prettier.format(JSON.stringify(manifest), { ...options, filepath: file }),
      );
    }
    return { out, count: chosen.size };
  } finally {
    await browser.close();
    server.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: { out: { type: 'string' }, only: { type: 'string' } },
  });
  const only = values.only ? values.only.split(',') : null;
  if (only && !values.out) {
    console.error('--only renders a sample; pass --out so the shipped set stays whole');
    process.exit(2);
  }
  const { out, count } = await renderAvatarPresets({
    out: values.out ? resolve(values.out) : AVATARS_DIR,
    only,
  });
  console.log(`${count} avatar presets → ${relative(process.cwd(), out) || '.'}`);
}
