ALTER TABLE "principals" ADD COLUMN "username" VARCHAR(20),
ADD COLUMN "username_changed_at" TIMESTAMPTZ;

CREATE UNIQUE INDEX "principals_username_key" ON "principals"("username");

CREATE TABLE "username_holds" (
    "username" VARCHAR(20) NOT NULL,
    "principal_id" UUID NOT NULL,
    "releases_at" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "username_holds_pkey" PRIMARY KEY ("username")
);

CREATE INDEX "username_holds_releases_at_idx" ON "username_holds"("releases_at");
