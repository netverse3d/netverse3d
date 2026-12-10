import { InvalidEventError } from '../../../../../src/modules/outbox/domain/event-contracts';
import { readEnvelope } from '../../../../../src/modules/outbox/domain/event-envelope';

describe('đọc vỏ sự kiện', () => {
  it.each([
    ['không phải JSON', Buffer.from('{oops')],
    ['là mảng', Buffer.from('[]')],
    ['là chuỗi', Buffer.from('"event"')],
    ['thiếu nguồn', Buffer.from(JSON.stringify({ id: 'x', type: 'user.registered' }))],
    ['nguồn không phải chuỗi', Buffer.from(JSON.stringify({ source: 7 }))],
  ])('thân %s không đọc được thành vỏ sự kiện', (_name, payload) => {
    expect(() => readEnvelope(payload)).toThrow(InvalidEventError);
  });
});
