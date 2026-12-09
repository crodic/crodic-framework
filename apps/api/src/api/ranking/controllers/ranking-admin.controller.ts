import { Body, Controller, Get, Post, Put, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ApiAuth } from '../../../decorators/http.decorators';
import {
  CheckAnyPolicies,
  CheckPolicies,
  checkPolicy,
} from '../../../decorators/policies.decorator';
import { AdminAuthGuard } from '../../../guards/admin-auth.guard';
import { PoliciesGuard } from '../../../guards/policies.guard';
import { AppActions } from '../../../utils/permissions.constant';
import { LeaderboardItemResDto } from '../dto/ranking-res.dto';
import {
  RankingSettingsDto,
  TriggerSnapshotResDto,
  UpdateRankingSettingsReqDto,
} from '../dto/ranking-settings.dto';
import { RankingPolicy } from '../ranking.policy';
import { RankingService } from '../services/ranking.service';

@ApiTags('Admin Ranking & Leaderboard Management')
@Controller({ path: 'admin/rankings', version: '1' })
@UseGuards(AdminAuthGuard, PoliciesGuard)
export class RankingAdminController {
  constructor(private readonly rankingService: RankingService) {}

  @Get('settings')
  @ApiAuth({
    type: RankingSettingsDto,
    summary: 'Get ranking formula weights and cron automation settings',
  })
  @CheckPolicies(checkPolicy(RankingPolicy, AppActions.Read))
  async getSettings(): Promise<RankingSettingsDto> {
    return this.rankingService.getSettings();
  }

  @Put('settings')
  @ApiAuth({
    type: RankingSettingsDto,
    summary: 'Update ranking formula weights and cron automation options',
  })
  @CheckPolicies(checkPolicy(RankingPolicy, AppActions.Update))
  async updateSettings(
    @Body() dto: UpdateRankingSettingsReqDto,
  ): Promise<RankingSettingsDto> {
    return this.rankingService.updateSettings(dto);
  }

  @Post('recalculate')
  @ApiAuth({
    type: TriggerSnapshotResDto,
    summary: 'Manually trigger ranking recalculation and take new snapshots',
  })
  @CheckAnyPolicies(
    checkPolicy(RankingPolicy, AppActions.Update),
    checkPolicy(RankingPolicy, AppActions.Manage),
  )
  async triggerRecalculate(): Promise<TriggerSnapshotResDto> {
    return this.rankingService.triggerSnapshotRecalculate();
  }

  @Get('preview')
  @ApiAuth({
    type: LeaderboardItemResDto,
    isPaginated: false,
    summary: 'Get top 10 live preview of rankings with current weights',
  })
  @CheckPolicies(checkPolicy(RankingPolicy, AppActions.Read))
  async getPreview(): Promise<LeaderboardItemResDto[]> {
    return this.rankingService.getPreviewRanking();
  }
}
