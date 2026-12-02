CREATE TABLE "browser_session_bindings" (
    "browser_hash" VARCHAR(64) NOT NULL,
    "session_id" UUID,
    "expires_at" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "browser_session_bindings_pkey" PRIMARY KEY ("browser_hash")
);

CREATE INDEX "browser_session_bindings_expires_at_idx" ON "browser_session_bindings"("expires_at");
