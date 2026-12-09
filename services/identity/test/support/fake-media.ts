import { randomUUID } from 'node:crypto';
import { createServer, IncomingMessage, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { decodeJwt } from 'jose';

export interface FakeMediaObject {
  id: string;
  status: string;
  purpose: string | null;
  mediaClass: string;
  ownerType: string | null;
  ownerId: string | null;
  visibility: string;
}

export class FakeMedia {
  readonly objects = new Map<string, FakeMediaObject>();
  readonly callers: { subject: string; audience: unknown }[] = [];
  readonly imports: { subject: string; contentType: string; bytes: number }[] = [];
  importStatus = 201;
  failing = false;

  private constructor(
    private readonly server: Server,
    readonly baseUrl: string,
  ) {}

  static async start(): Promise<FakeMedia> {
    const server = createServer((request, response) => void instance.handle(request, response));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    server.unref();
    const { port } = server.address() as AddressInfo;
    const instance = new FakeMedia(server, `http://127.0.0.1:${port}`);
    return instance;
  }

  stop(): Promise<void> {
    return new Promise((resolve) => this.server.close(() => resolve()));
  }

  private async handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const send = (status: number, body: unknown) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(body));
    };
    if (this.failing) return send(503, { code: 'MEDIA.STORAGE_UNAVAILABLE' });
    const bearer = request.headers.authorization?.replace(/^Bearer /, '');
    if (!bearer) return send(401, { code: 'COMMON.UNAUTHENTICATED' });
    const claims = decodeJwt(bearer);
    this.callers.push({ subject: String(claims.sub), audience: claims.aud });
    if (request.method === 'POST' && request.url === '/v1/media/avatars') {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(chunk as Buffer);
      this.imports.push({
        subject: String(claims.sub),
        contentType: String(request.headers['content-type']),
        bytes: Buffer.concat(chunks).length,
      });
      if (this.importStatus !== 201)
        return send(this.importStatus, { code: 'MEDIA.INVALID_IMAGE' });
      const id = randomUUID();
      this.objects.set(id, {
        id,
        status: 'ACTIVE',
        purpose: 'AVATAR',
        mediaClass: 'USER_CONTENT',
        ownerType: 'account',
        ownerId: String(claims.sub),
        visibility: 'PUBLIC',
      });
      return send(201, { result: this.objects.get(id) });
    }
    const match = /^\/v1\/media\/([^/]+)$/.exec(request.url ?? '');
    const found = match ? this.objects.get(decodeURIComponent(match[1] as string)) : undefined;
    const readable =
      found && (found.visibility === 'PUBLIC' || found.ownerId === String(claims.sub));
    if (request.method !== 'GET' || !readable) return send(404, { code: 'MEDIA.NOT_FOUND' });
    send(200, { result: found });
  }
}
