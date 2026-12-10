CREATE TYPE "AvatarSource" AS ENUM ('UPLOAD', 'PRESET', 'PROVIDER');

ALTER TABLE "principals" ADD COLUMN "avatar_source" "AvatarSource",
ADD COLUMN "avatar_media_id" UUID,
ADD COLUMN "provider_avatar_media_id" UUID;
