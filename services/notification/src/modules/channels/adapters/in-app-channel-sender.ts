import { Injectable } from '@nestjs/common';
import { InboxService } from '../../inbox/services/inbox.service';
import { ChannelSender, OutboundMessage, SendReceipt } from '../ports/channel-sender';

@Injectable()
export class InAppChannelSender extends ChannelSender {
  constructor(private readonly inbox: InboxService) {
    super();
  }

  async send(message: OutboundMessage): Promise<SendReceipt> {
    const itemId = await this.inbox.store({
      tenantId: message.tenantId,
      subject: message.destination,
      deliveryId: message.deliveryId,
      eventType: message.eventType,
      title: message.subject,
      body: message.body,
    });
    return { providerMessageId: itemId };
  }
}
