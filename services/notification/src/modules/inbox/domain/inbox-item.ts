export interface NewInboxItem {
  tenantId: string;
  subject: string;
  deliveryId: string;
  eventType: string;
  title: string;
  body: string;
}
