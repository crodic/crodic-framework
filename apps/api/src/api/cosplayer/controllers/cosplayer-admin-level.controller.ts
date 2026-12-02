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
import { AutoIncrementID } from '../../../common/types/common.type';
import { ApiAuth } from '../../../decorators/http.decorators';
import { CheckPolicies } from '../../../decorators/policies.decorator';
import { AdminAuthGuard } from '../../../guards/admin-auth.guard';
import { PoliciesGuard } from '../../../guards/policies.guard';
import { AppAbility } from '../../../shared/casl/ability.factory';
import { AppActions, AppSubjects } from '../../../utils/permissions.constant';
import {
  CreateAvatarFrameDto,
  GrantUserFrameDto,
  UpdateAdminLevelConfigDto,
  UpdateAvatarFrameDto,
} from '../dto/cosplayer-level-admin.req.dto';
import { CosplayerLevelService } from '../services/cosplayer-level.service';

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

  @Get('users/:userId/summary')
  @ApiAuth({
    summary:
      'Get cosplayer level summary, active frame, and unlocked frames for a user',
  })
  @ApiParam({ name: 'userId', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Read, AppSubjects.User),
  )
  getUserLevelSummary(@Param('userId') userId: AutoIncrementID) {
    return this.levelService.getMyLevelSummary(userId);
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

  @Delete('users/:userId/frames/:frameId')
  @ApiAuth({ summary: 'Revoke a granted avatar frame from a user' })
  @ApiParam({ name: 'userId', type: 'String' })
  @ApiParam({ name: 'frameId', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Update, AppSubjects.User),
  )
  revokeFrameFromUser(
    @Param('userId') userId: AutoIncrementID,
    @Param('frameId') frameId: AutoIncrementID,
  ) {
    return this.levelService.revokeFrameFromUser(userId, frameId);
  }
}
