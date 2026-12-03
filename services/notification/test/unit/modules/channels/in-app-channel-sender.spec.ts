import { InAppChannelSender } from '../../../../src/modules/channels/adapters/in-app-channel-sender';
import { InboxService } from '../../../../src/modules/inbox/services/inbox.service';

it('lỗi lưu hộp thư được chuyển cho bộ gửi để thử lại', async () => {
  const failure = new Error('storage unavailable');
  const inbox = { store: jest.fn().mockRejectedValue(failure) } as unknown as InboxService;
  const sender = new InAppChannelSender(inbox);
  await expect(
    sender.send({
      deliveryId: 'delivery-1',
      tenantId: 'tenant-1',
      eventType: 'example',
      channel: 'IN_APP',
      destination: 'subject-1',
      subject: 'subject',
      body: 'body',
    }),
  ).rejects.toBe(failure);
});
