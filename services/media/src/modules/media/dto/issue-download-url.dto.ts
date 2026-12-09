import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { AVATAR_SIZES, type AvatarSize } from '../domain/avatar-image';

export const DOWNLOAD_BATCH_LIMIT = 100;

export class IssueDownloadUrlDto {
  @ApiPropertyOptional({ minimum: 60, maximum: 3600 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(60)
  @Max(3600)
  ttlSeconds?: number;

  @ApiPropertyOptional({ example: 'inline; filename="photo.jpg"', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  contentDisposition?: string;
}

export class IssueDownloadUrlsDto {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    minItems: 1,
    maxItems: DOWNLOAD_BATCH_LIMIT,
    description: 'Ids the caller cannot read or download are left out of the result',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(DOWNLOAD_BATCH_LIMIT)
  @IsUUID('all', { each: true })
  mediaIds: string[];

  @ApiPropertyOptional({
    enum: AVATAR_SIZES,
    description: 'Avatar size in px; ignored for media that are not avatars',
  })
  @IsOptional()
  @Type(() => Number)
  @IsIn(AVATAR_SIZES)
  variant?: AvatarSize;

  @ApiPropertyOptional({ minimum: 60, maximum: 3600 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(60)
  @Max(3600)
  ttlSeconds?: number;
}
