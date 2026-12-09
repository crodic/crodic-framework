import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AllowedFilter, QueryParams } from '../../../common/query-builder';
import { AutoIncrementID } from '../../../common/types/common.type';
import { ApiAuth } from '../../../decorators/http.decorators';
import {
  CheckPolicies,
  checkPolicy,
} from '../../../decorators/policies.decorator';
import { AdminAuthGuard } from '../../../guards/admin-auth.guard';
import { PoliciesGuard } from '../../../guards/policies.guard';
import { AppActions } from '../../../utils/permissions.constant';
import {
  CreateSeriesReqDto,
  SeriesDetailResDto,
  SeriesSummaryResDto,
  UpdateSeriesReqDto,
} from '../dto/series.dto';
import { SeriesPolicy } from '../series.policy';
import { SeriesService } from '../services/series.service';

@ApiTags('Series (Admin)')
@UseGuards(AdminAuthGuard, PoliciesGuard)
@Controller({
  path: 'admin/series',
  version: '1',
})
export class SeriesAdminController {
  constructor(private readonly seriesService: SeriesService) {}

  @CheckPolicies(checkPolicy(SeriesPolicy, AppActions.Read))
  @Get()
  @ApiAuth({
    type: SeriesSummaryResDto,
    summary: 'Admin: List all series',
    isQueryBuilder: true,
    queryBuilderOptions: {
      filters: [
        'name',
        'slug',
        'search',
        AllowedFilter.exact('mediaType'),
        AllowedFilter.exact('safetyRating'),
        AllowedFilter.exact('isOfficial'),
        AllowedFilter.exact('status'),
      ],
      sorts: [
        'name',
        'postsCount',
        'charactersCount',
        'createdAt',
        'updatedAt',
      ],
      defaultSort: '-postsCount',
    },
  })
  findAll(@Query() query: QueryParams, @Query('locale') locale?: string) {
    return this.seriesService.findAll(query, locale || 'en', false);
  }

  @CheckPolicies(checkPolicy(SeriesPolicy, AppActions.Read, { param: 'id' }))
  @Get(':id')
  @ApiAuth({
    type: SeriesDetailResDto,
    summary: 'Admin: Get series by ID',
  })
  findOne(@Param('id') id: AutoIncrementID, @Query('locale') locale?: string) {
    return this.seriesService.findById(id, locale || 'en');
  }

  @CheckPolicies(checkPolicy(SeriesPolicy, AppActions.Create))
  @Post()
  @ApiAuth({
    type: SeriesDetailResDto,
    summary: 'Admin: Create a new series',
  })
  create(@Body() dto: CreateSeriesReqDto, @Query('locale') locale?: string) {
    return this.seriesService.create(dto, locale || 'en');
  }

  @CheckPolicies(checkPolicy(SeriesPolicy, AppActions.Update, { param: 'id' }))
  @Put(':id')
  @ApiAuth({
    type: SeriesDetailResDto,
    summary: 'Admin: Update a series',
  })
  update(
    @Param('id') id: AutoIncrementID,
    @Body() dto: UpdateSeriesReqDto,
    @Query('locale') locale?: string,
  ) {
    return this.seriesService.update(id, dto, locale || 'en');
  }

  @CheckPolicies(checkPolicy(SeriesPolicy, AppActions.Create))
  @Post(':id/merge')
  @ApiAuth({
    summary: 'Admin: Merge a duplicate series into a target series',
  })
  merge(
    @Param('id') id: AutoIncrementID,
    @Body('targetId') targetId: AutoIncrementID,
  ) {
    return this.seriesService.merge(id, targetId);
  }

  @CheckPolicies(checkPolicy(SeriesPolicy, AppActions.Delete, { param: 'id' }))
  @Delete(':id')
  @ApiAuth({
    summary: 'Admin: Soft delete a series',
  })
  remove(@Param('id') id: AutoIncrementID) {
    return this.seriesService.remove(id);
  }
}
