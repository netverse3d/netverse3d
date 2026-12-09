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
  failing = false;

  private constructor(
    private readonly server: Server,
    readonly baseUrl: string,
  ) {}

  static async start(): Promise<FakeMedia> {
    const server = createServer((request, response) => instance.handle(request, response));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    server.unref();
    const { port } = server.address() as AddressInfo;
    const instance = new FakeMedia(server, `http://127.0.0.1:${port}`);
    return instance;
  }

  stop(): Promise<void> {
    return new Promise((resolve) => this.server.close(() => resolve()));
  }

  private handle(request: IncomingMessage, response: ServerResponse): void {
    const send = (status: number, body: unknown) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(body));
    };
    if (this.failing) return send(503, { code: 'MEDIA.STORAGE_UNAVAILABLE' });
    const bearer = request.headers.authorization?.replace(/^Bearer /, '');
    if (!bearer) return send(401, { code: 'COMMON.UNAUTHENTICATED' });
    const claims = decodeJwt(bearer);
    this.callers.push({ subject: String(claims.sub), audience: claims.aud });
    const match = /^\/v1\/media\/([^/]+)$/.exec(request.url ?? '');
    const found = match ? this.objects.get(decodeURIComponent(match[1] as string)) : undefined;
    const readable =
      found && (found.visibility === 'PUBLIC' || found.ownerId === String(claims.sub));
    if (request.method !== 'GET' || !readable) return send(404, { code: 'MEDIA.NOT_FOUND' });
    send(200, { result: found });
  }
}
