import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { Paginated, QueryParams } from '../../../common/query-builder';
import { AutoIncrementID } from '../../../common/types/common.type';
import { CurrentUser } from '../../../decorators/current-user.decorator';
import { ApiAuth } from '../../../decorators/http.decorators';
import {
  CheckPolicies,
  checkPolicy,
} from '../../../decorators/policies.decorator';
import { AdminAuthGuard } from '../../../guards/admin-auth.guard';
import { PoliciesGuard } from '../../../guards/policies.guard';
import { AppActions } from '../../../utils/permissions.constant';
import { CosplayerApplicationPolicy } from '../cosplayer-application.policy';
import { CosplayerApplicationService } from '../cosplayer-application.service';
import { CosplayerApplicationResDto } from '../dto/cosplayer-application.res.dto';
import { ReviewCosplayerApplicationReqDto } from '../dto/review-cosplayer-application.req.dto';

@ApiTags('Cosplayer Applications (Admin)')
@Controller({ path: 'admin/cosplayer-applications', version: '1' })
@UseGuards(AdminAuthGuard, PoliciesGuard)
export class AdminCosplayerApplicationController {
  constructor(
    private readonly applicationService: CosplayerApplicationService,
  ) {}

  @Get()
  @ApiAuth({
    type: CosplayerApplicationResDto,
    summary: 'Get paginated list of cosplayer applications',
    isQueryBuilder: true,
    queryBuilderOptions: {
      sorts: ['id', 'createdAt', 'updatedAt', 'status', 'stageName'],
      defaultSort: '-id',
      filters: ['status', 'createdAt', 'stageName', 'bio'],
    },
  })
  @CheckPolicies(checkPolicy(CosplayerApplicationPolicy, AppActions.Read))
  findAll(
    @Query() query: QueryParams,
  ): Promise<Paginated<CosplayerApplicationResDto>> {
    return this.applicationService.findAll(query);
  }

  @Get(':id')
  @ApiAuth({
    type: CosplayerApplicationResDto,
    summary: 'Find cosplayer application by id',
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(
    checkPolicy(CosplayerApplicationPolicy, AppActions.Read, { param: 'id' }),
  )
  findOne(
    @Param('id') id: AutoIncrementID,
  ): Promise<CosplayerApplicationResDto> {
    return this.applicationService.findOne(id);
  }

  @Patch(':id/review')
  @ApiAuth({
    type: CosplayerApplicationResDto,
    summary: 'Review (approve/reject) a cosplayer application',
    statusCode: HttpStatus.OK,
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(
    checkPolicy(CosplayerApplicationPolicy, AppActions.Update, { param: 'id' }),
  )
  review(
    @Param('id') id: AutoIncrementID,
    @CurrentUser('id') adminId: AutoIncrementID,
    @Body() dto: ReviewCosplayerApplicationReqDto,
  ): Promise<CosplayerApplicationResDto> {
    return this.applicationService.review(id, adminId, dto);
  }
}
