import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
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
import { AutoIncrementID } from '../../../common/types/common.type';
import { ApiAuth } from '../../../decorators/http.decorators';
import { CheckPolicies } from '../../../decorators/policies.decorator';
import { AdminAuthGuard } from '../../../guards/admin-auth.guard';
import { PoliciesGuard } from '../../../guards/policies.guard';
import { AppAbility } from '../../../shared/casl/ability.factory';
import { AppActions, AppSubjects } from '../../../utils/permissions.constant';
import { CosplayerLevelService } from '../services/cosplayer-level.service';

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
  @IsString()
  @MaxLength(64)
  frameCode!: string;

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

@ApiTags('Admin Cosplayer Levels & Avatar Frames')
@Controller({ path: 'admin/cosplayer-levels', version: '1' })
@UseGuards(AdminAuthGuard, PoliciesGuard)
export class CosplayerAdminLevelController {
  constructor(private readonly levelService: CosplayerLevelService) {}

  @Get('config')
  @ApiAuth({ summary: 'Get cosplayer maxLevel, level configs, and all frames' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Read, AppSubjects.User),
  )
  getConfig() {
    return this.levelService.getAdminLevelAndFrameConfig();
  }

  @Put('config')
  @ApiAuth({
    summary:
      'Update maxLevel, level EXP thresholds, titles, and assigned frames',
  })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Update, AppSubjects.User),
  )
  updateConfig(@Body() dto: UpdateAdminLevelConfigDto) {
    return this.levelService.updateAdminLevelConfig(dto);
  }

  @Post('frames')
  @ApiAuth({ summary: 'Create a new avatar frame' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Update, AppSubjects.User),
  )
  createFrame(@Body() dto: CreateAvatarFrameDto) {
    return this.levelService.createAvatarFrame(dto);
  }

  @Patch('frames/:id')
  @ApiAuth({ summary: 'Update an avatar frame' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Update, AppSubjects.User),
  )
  updateFrame(
    @Param('id') id: AutoIncrementID,
    @Body() dto: UpdateAvatarFrameDto,
  ) {
    return this.levelService.updateAvatarFrame(id, dto);
  }

  @Delete('frames/:id')
  @ApiAuth({ summary: 'Delete an avatar frame' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Update, AppSubjects.User),
  )
  deleteFrame(@Param('id') id: AutoIncrementID) {
    return this.levelService.deleteAvatarFrame(id);
  }

  @Get('users/:userId/frames')
  @ApiAuth({ summary: 'Get avatar frames granted directly to a user' })
  @ApiParam({ name: 'userId', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Read, AppSubjects.User),
  )
  getUserGrantedFrames(@Param('userId') userId: AutoIncrementID) {
    return this.levelService.getUserGrantedFrames(userId);
  }

  @Post('users/:userId/frames')
  @ApiAuth({ summary: 'Grant an event/special avatar frame to a user' })
  @ApiParam({ name: 'userId', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Update, AppSubjects.User),
  )
  grantFrameToUser(
    @Param('userId') userId: AutoIncrementID,
    @Body() dto: GrantUserFrameDto,
  ) {
    return this.levelService.grantFrameToUser(userId, dto);
  }

  @Delete('users/:userId/frames/:frameCode')
  @ApiAuth({ summary: 'Revoke a granted avatar frame from a user' })
  @ApiParam({ name: 'userId', type: 'String' })
  @ApiParam({ name: 'frameCode', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Update, AppSubjects.User),
  )
  revokeFrameFromUser(
    @Param('userId') userId: AutoIncrementID,
    @Param('frameCode') frameCode: string,
  ) {
    return this.levelService.revokeFrameFromUser(userId, frameCode);
  }
}
