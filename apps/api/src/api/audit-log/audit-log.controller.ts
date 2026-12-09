import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import {
  AllowedFilter,
  Paginated,
  QueryParams,
} from '../../common/query-builder';
import { AutoIncrementID } from '../../common/types/common.type';
import { ApiAuth } from '../../decorators/http.decorators';
import {
  CheckPolicies,
  checkPolicy,
} from '../../decorators/policies.decorator';
import { AdminAuthGuard } from '../../guards/admin-auth.guard';
import { PoliciesGuard } from '../../guards/policies.guard';
import { AppActions } from '../../utils/permissions.constant';
import { ActivityLogPolicy } from './activity-log.policy';
import { AuditLogService } from './audit-log.service';
import { AuditLogResDto } from './dto/audit-log.res.dto';

@ApiTags('Audit & Activity Logs')
@Controller({ path: ['audit-logs', 'activity-logs'], version: '1' })
@UseGuards(AdminAuthGuard, PoliciesGuard)
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Get()
  @ApiAuth({
    type: AuditLogResDto,
    statusCode: 200,
    summary: 'Get paginated audit and activity logs',
    isQueryBuilder: true,
    queryBuilderOptions: {
      sorts: [
        'id',
        'createdAt',
        'logName',
        'event',
        'subjectType',
        'causerType',
      ],
      defaultSort: '-createdAt',
      filters: [
        'event',
        'logName',
        'subjectType',
        'subjectId',
        'causerType',
        'causerId',
        'batchUuid',
        'description',
        'search',
        AllowedFilter.exact('event'),
        AllowedFilter.exact('logName'),
        AllowedFilter.exact('subjectId'),
        AllowedFilter.exact('causerId'),
        AllowedFilter.exact('batchUuid'),
        AllowedFilter.partial('subjectType'),
        AllowedFilter.partial('causerType'),
        AllowedFilter.partial('description'),
      ],
    },
  })
  @CheckPolicies(checkPolicy(ActivityLogPolicy, AppActions.Read))
  findAll(@Query() query: QueryParams): Promise<Paginated<AuditLogResDto>> {
    return this.auditLogService.findAll(query);
  }

  @Get(':id')
  @ApiAuth({ type: AuditLogResDto, summary: 'Find audit log by id' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(
    checkPolicy(ActivityLogPolicy, AppActions.Read, { param: 'id' }),
  )
  async findOne(@Param('id') id: AutoIncrementID): Promise<AuditLogResDto> {
    return await this.auditLogService.findOne(id);
  }
}
