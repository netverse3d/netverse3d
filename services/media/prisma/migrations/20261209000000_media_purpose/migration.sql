CREATE TYPE "MediaPurpose" AS ENUM ('AVATAR');

ALTER TABLE "media_objects" ADD COLUMN "purpose" "MediaPurpose";
