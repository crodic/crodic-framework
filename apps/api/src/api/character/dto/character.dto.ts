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
  LocalizedContentMap,
} from '../../series/constants/series.constant';
import { IsArray, IsObject, IsOptional, IsString } from 'class-validator';

export class CharacterSeriesBriefDto {
  @ApiProperty({ type: String })
  id!: AutoIncrementID;

  @ApiProperty()
  slug!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  posterUrl?: string | null;
}

export class CharacterSummaryResDto {
  @ApiProperty({ type: String })
  id!: AutoIncrementID;

  @ApiPropertyOptional({ type: String, nullable: true })
  seriesId?: AutoIncrementID | null;

  @ApiPropertyOptional({ type: CharacterSeriesBriefDto, nullable: true })
  series?: CharacterSeriesBriefDto | null;

  @ApiProperty()
  slug!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  translatedName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  shortSummary?: string | null;

  @ApiPropertyOptional({ nullable: true })
  avatarUrl?: string | null;

  @ApiPropertyOptional({ nullable: true })
  bannerUrl?: string | null;

  @ApiProperty({ enum: EEntitySafetyRating })
  safetyRating!: EEntitySafetyRating;

  @ApiProperty({ enum: EEntityStatus })
  status!: EEntityStatus;

  @ApiProperty()
  isOfficial!: boolean;

  @ApiProperty()
  postsCount!: number;

  @ApiProperty()
  cosplayersCount!: number;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class CharacterDetailResDto extends CharacterSummaryResDto {
  @ApiProperty({ type: 'object', additionalProperties: true })
  translations!: LocalizedContentMap;

  @ApiProperty({ type: [String] })
  aliases!: string[];
}

export class CharacterCosplayerResDto {
  @ApiProperty({ type: String })
  id!: AutoIncrementID;

  @ApiProperty()
  characterName!: string;

  @ApiProperty()
  seriesName!: string;

  @ApiProperty()
  coverImageUrl!: string;

  @ApiProperty()
  albumsCount!: number;

  @ApiProperty()
  photosCount!: number;

  @ApiProperty({ type: 'object', additionalProperties: true })
  cosplayer!: {
    id: AutoIncrementID;
    userId: AutoIncrementID;
    slug: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified: boolean;
    roleBadge: string | null;
  };
}

export class CreateCharacterReqDto {
  @StringField({ maxLength: 160 })
  @Trim()
  name!: string;

  @StringFieldOptional({ maxLength: 140 })
  @Trim()
  slug?: string;

  @StringFieldOptional()
  seriesId?: AutoIncrementID;

  @StringFieldOptional({ maxLength: 500 })
  avatarUrl?: string;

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

export class UpdateCharacterReqDto {
  @StringFieldOptional({ maxLength: 160 })
  @Trim()
  name?: string;

  @StringFieldOptional({ maxLength: 140 })
  @Trim()
  slug?: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  seriesId?: AutoIncrementID | null;

  @StringFieldOptional({ maxLength: 500 })
  avatarUrl?: string;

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
