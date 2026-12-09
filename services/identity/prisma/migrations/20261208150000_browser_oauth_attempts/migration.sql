CREATE TABLE "browser_oauth_attempts" (
    "state_hash" VARCHAR(64) NOT NULL,
    "browser_hash" VARCHAR(64) NOT NULL,
    "provider" "SocialProvider" NOT NULL,
    "session_id" UUID,
    "previous_session_id" UUID,
    "link" BOOLEAN NOT NULL,
    "verifier" VARCHAR(128) NOT NULL,
    "nonce" VARCHAR(128) NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "exchanged_at" TIMESTAMPTZ,
    "principal_id" UUID,
    "principal_version" INTEGER,
    "email" VARCHAR(320),
    "provider_subject" VARCHAR(255),
    "consumed_at" TIMESTAMPTZ,
    "otp_hash" VARCHAR(64),
    "otp_issued_at" TIMESTAMPTZ,
    "otp_attempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "browser_oauth_attempts_pkey" PRIMARY KEY ("state_hash")
);

CREATE INDEX "browser_oauth_attempts_expires_at_idx" ON "browser_oauth_attempts"("expires_at");
