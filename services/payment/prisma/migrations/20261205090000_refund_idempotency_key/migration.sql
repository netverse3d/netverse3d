-- AlterTable
ALTER TABLE "refunds" ADD COLUMN     "idempotency_key" VARCHAR(120);

-- CreateIndex
CREATE UNIQUE INDEX "refunds_tenant_id_idempotency_key_key" ON "refunds"("tenant_id", "idempotency_key");
