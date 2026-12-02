import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class AdminLevelItemInputDto {
  @ApiProperty({ example: 1, minimum: 1, maximum: 50 })
  @IsInt()
  @Min(1)
  @Max(50)
  level!: number;

  @ApiProperty({ example: 0, minimum: 0 })
  @IsInt()
  @Min(0)
  minExp!: number;

  @ApiProperty({ example: 'Tân Binh', maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title!: string;

  @ApiPropertyOptional({ example: 'novice', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  titleKey?: string | null;

  @ApiPropertyOptional({ example: '1', nullable: true })
  @IsOptional()
  @IsString()
  frameId?: string | null;
}

export class UpdateAdminLevelConfigDto {
  @ApiProperty({ example: 10, minimum: 1, maximum: 50 })
  @IsInt()
  @Min(1)
  @Max(50)
  maxLevel!: number;

  @ApiProperty({ type: [AdminLevelItemInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AdminLevelItemInputDto)
  levels!: AdminLevelItemInputDto[];
}

export class CreateAvatarFrameDto {
  @ApiProperty({ example: 'Celestial Sovereign', maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: '/frames/lv10_sovereign.svg' })
  @IsString()
  @IsNotEmpty()
  imageUrl!: string;

  @ApiPropertyOptional({ example: 1.45, minimum: 1, maximum: 2.5 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(2.5)
  scaleRatio?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class UpdateAvatarFrameDto {
  @ApiPropertyOptional({ example: 'Celestial Sovereign', maxLength: 120 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ example: '/frames/lv10_sovereign.svg' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  imageUrl?: string;

  @ApiPropertyOptional({ example: 1.45, minimum: 1, maximum: 2.5 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(2.5)
  scaleRatio?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class GrantUserFrameDto {
  @ApiProperty({ example: '10' })
  @IsString()
  @IsNotEmpty()
  frameId!: string;

  @ApiPropertyOptional({ example: 'event', maxLength: 32 })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  source?: string;

  @ApiPropertyOptional({ nullable: true, maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  sourceRefId?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 240 })
  @IsOptional()
  @IsString()
  @MaxLength(240)
  note?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  expiresAt?: string | null;
}

export class EquipAvatarFrameDto {
  @ApiPropertyOptional({ example: '10', nullable: true })
  @IsOptional()
  @IsString()
  frameId?: string | null;
}
