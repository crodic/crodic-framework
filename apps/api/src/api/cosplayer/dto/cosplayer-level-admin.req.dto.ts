import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class AdminLevelItemInputDto {
  @IsInt()
  @Min(1)
  @Max(50)
  level!: number;

  @IsInt()
  @Min(0)
  minExp!: number;

  @IsString()
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  titleKey?: string | null;

  @IsOptional()
  @IsString()
  frameId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  frameCode?: string | null;
}

export class UpdateAdminLevelConfigDto {
  @IsInt()
  @Min(1)
  @Max(50)
  maxLevel!: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AdminLevelItemInputDto)
  levels!: AdminLevelItemInputDto[];
}

export class CreateAvatarFrameDto {
  @IsString()
  @MaxLength(64)
  code!: string;

  @IsString()
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  svgPreset?: string | null;

  @IsOptional()
  @IsString()
  svgCode?: string | null;

  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  isAnimated?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(2)
  scaleRatio?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class UpdateAvatarFrameDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  svgPreset?: string | null;

  @IsOptional()
  @IsString()
  svgCode?: string | null;

  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  isAnimated?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(2)
  scaleRatio?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class GrantUserFrameDto {
  @IsOptional()
  @IsString()
  frameId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  frameCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  source?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  sourceRefId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  note?: string | null;

  @IsOptional()
  @IsString()
  expiresAt?: string | null;
}
