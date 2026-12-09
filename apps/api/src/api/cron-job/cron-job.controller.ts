import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import {
  AllowedFilter,
  Paginated,
  QueryParams,
} from '../../common/query-builder';
import { AutoIncrementID } from '../../common/types/common.type';
import { CurrentUser } from '../../decorators/current-user.decorator';
import { ApiAuth } from '../../decorators/http.decorators';
import {
  CheckPolicies,
  checkPolicy,
} from '../../decorators/policies.decorator';
import { AdminAuthGuard } from '../../guards/admin-auth.guard';
import { PoliciesGuard } from '../../guards/policies.guard';
import { AppActions } from '../../utils/permissions.constant';
import { CronJobPolicy } from './cron-job.policy';
import { CronJobService } from './cron-job.service';
import { CronJobLogResDto } from './dto/cron-job-log.res.dto';
import { CronJobResDto } from './dto/cron-job.res.dto';
import { TriggerCronJobResDto } from './dto/trigger-cron-job.res.dto';
import { ECronJobTriggerType } from './entities/cron-job-log.entity';

@ApiTags('Cron Jobs Management')
@Controller({ path: 'cron-jobs', version: '1' })
@UseGuards(AdminAuthGuard, PoliciesGuard)
export class CronJobController {
  constructor(private readonly cronJobService: CronJobService) {}

  @Get()
  @ApiAuth({
    type: CronJobResDto,
    statusCode: 200,
    summary: 'Get all registered scheduled cron jobs with latest status',
  })
  @CheckPolicies(checkPolicy(CronJobPolicy, AppActions.Read))
  async getRegisteredJobs(): Promise<CronJobResDto[]> {
    return this.cronJobService.getRegisteredJobs();
  }

  @Get('logs')
  @ApiAuth({
    type: CronJobLogResDto,
    statusCode: 200,
    summary: 'Get paginated cron job execution logs',
    isQueryBuilder: true,
    queryBuilderOptions: {
      sorts: [
        'id',
        'startedAt',
        'finishedAt',
        'durationMs',
        'status',
        'triggerType',
        'jobKey',
      ],
      defaultSort: '-id',
      filters: [
        'status',
        'jobKey',
        'triggerType',
        'search',
        AllowedFilter.exact('status'),
        AllowedFilter.exact('jobKey'),
        AllowedFilter.exact('triggerType'),
      ],
    },
  })
  @CheckPolicies(checkPolicy(CronJobPolicy, AppActions.Read))
  async getLogs(
    @Query() query: QueryParams,
  ): Promise<Paginated<CronJobLogResDto>> {
    return this.cronJobService.findAllLogs(query);
  }

  @Get('logs/:id')
  @ApiAuth({
    type: CronJobLogResDto,
    statusCode: 200,
    summary: 'Get single cron job execution log by ID',
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(CronJobPolicy, AppActions.Read, { param: 'id' }))
  async getLogDetail(
    @Param('id') id: AutoIncrementID,
  ): Promise<CronJobLogResDto> {
    return this.cronJobService.findOneLog(id);
  }

  @Post(':jobKey/trigger')
  @HttpCode(HttpStatus.OK)
  @ApiAuth({
    type: TriggerCronJobResDto,
    statusCode: 200,
    summary: 'Manually trigger a cron job execution immediately',
  })
  @ApiParam({ name: 'jobKey', type: 'String', example: 'purge-expired-users' })
  @CheckPolicies(checkPolicy(CronJobPolicy, AppActions.Manage))
  async triggerJob(
    @Param('jobKey') jobKey: string,
    @CurrentUser('id') adminId: AutoIncrementID,
  ): Promise<TriggerCronJobResDto> {
    return this.cronJobService.runJob(
      jobKey,
      ECronJobTriggerType.MANUAL,
      adminId,
    );
  }
}
