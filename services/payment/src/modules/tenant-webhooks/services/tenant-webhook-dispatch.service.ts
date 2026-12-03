import { Injectable } from '@nestjs/common';
import { PrismaDb } from '@app/infrastructure/prisma/transaction-runner';
import { TenantWebhookRepository } from '../repositories/tenant-webhook.repository';

@Injectable()
export class TenantWebhookDispatchService {
  constructor(private readonly repository: TenantWebhookRepository) {}

  async subscribers(tenantId: string, eventType: string, transaction: PrismaDb): Promise<string[]> {
    const endpoints = await this.repository.findActiveSubscribers(tenantId, eventType, transaction);
    return endpoints.map((endpoint) => endpoint.id);
  }

  async recordDelivery(endpointId: string, delivered: boolean): Promise<void> {
    await this.repository.markDeliveryResult(endpointId, delivered);
  }
}
