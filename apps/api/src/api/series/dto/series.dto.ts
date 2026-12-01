import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AutoIncrementID } from '../../../common/types/common.type';
import {
  BooleanFieldOptional,
  EnumFieldOptional,
  StringField,
  StringFieldOptional,
} from '../../../decorators/field.decorators';
import { Trim } from '../../../decorators/transform.decorators';
import {
  EEntitySafetyRating,
  EEntityStatus,
  ESeriesMediaType,
  LocalizedContentMap,
} from '../constants/series.constant';
import { IsArray, IsObject, IsOptional, IsString } from 'class-validator';

export class SeriesSummaryResDto {
  @ApiProperty({ type: String })
  id!: AutoIncrementID;

  @ApiProperty()
  slug!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  translatedName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  shortSummary?: string | null;

  @ApiProperty({ enum: ESeriesMediaType })
  mediaType!: ESeriesMediaType;

  @ApiPropertyOptional({ nullable: true })
  posterUrl?: string | null;

  @ApiPropertyOptional({ nullable: true })
  bannerUrl?: string | null;

  @ApiProperty({ enum: EEntitySafetyRating })
  safetyRating!: EEntitySafetyRating;

  @ApiProperty({ enum: EEntityStatus })
  status!: EEntityStatus;

  @ApiProperty()
  isOfficial!: boolean;

  @ApiProperty()
  charactersCount!: number;

  @ApiProperty()
  postsCount!: number;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class SeriesCharacterBriefDto {
  @ApiProperty({ type: String })
  id!: AutoIncrementID;

  @ApiProperty()
  slug!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  translatedName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  avatarUrl?: string | null;

  @ApiProperty()
  postsCount!: number;

  @ApiProperty()
  cosplayersCount!: number;
}

export class SeriesDetailResDto extends SeriesSummaryResDto {
  @ApiProperty({ type: 'object', additionalProperties: true })
  translations!: LocalizedContentMap;

  @ApiProperty({ type: [String] })
  aliases!: string[];

  @ApiProperty({ type: [SeriesCharacterBriefDto] })
  characters!: SeriesCharacterBriefDto[];
}

export class CreateSeriesReqDto {
  @StringField({ maxLength: 160 })
  @Trim()
  name!: string;

  @StringFieldOptional({ maxLength: 140 })
  @Trim()
  slug?: string;

  @EnumFieldOptional(() => ESeriesMediaType, {
    default: ESeriesMediaType.OTHER,
  })
  mediaType?: ESeriesMediaType;

  @StringFieldOptional({ maxLength: 500 })
  posterUrl?: string;

  @StringFieldOptional({ maxLength: 500 })
  bannerUrl?: string;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  translations?: LocalizedContentMap;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  aliases?: string[];

  @EnumFieldOptional(() => EEntitySafetyRating, {
    default: EEntitySafetyRating.SAFE,
  })
  safetyRating?: EEntitySafetyRating;

  @EnumFieldOptional(() => EEntityStatus, { default: EEntityStatus.ACTIVE })
  status?: EEntityStatus;

  @BooleanFieldOptional()
  isOfficial?: boolean;
}

export class UpdateSeriesReqDto {
  @StringFieldOptional({ maxLength: 160 })
  @Trim()
  name?: string;

  @StringFieldOptional({ maxLength: 140 })
  @Trim()
  slug?: string;

  @EnumFieldOptional(() => ESeriesMediaType)
  mediaType?: ESeriesMediaType;

  @StringFieldOptional({ maxLength: 500 })
  posterUrl?: string;

  @StringFieldOptional({ maxLength: 500 })
  bannerUrl?: string;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  translations?: LocalizedContentMap;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  aliases?: string[];

  @EnumFieldOptional(() => EEntitySafetyRating)
  safetyRating?: EEntitySafetyRating;

  @EnumFieldOptional(() => EEntityStatus)
  status?: EEntityStatus;

  @BooleanFieldOptional()
  isOfficial?: boolean;
}
