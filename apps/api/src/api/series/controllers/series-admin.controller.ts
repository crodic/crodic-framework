import { AllowedFilter, QueryParams } from '../../../common/query-builder';
import { AutoIncrementID } from '../../../common/types/common.type';
import { ApiAuth } from '../../../decorators/http.decorators';
import { AdminAuthGuard } from '../../../guards/admin-auth.guard';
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
import {
  CreateSeriesReqDto,
  SeriesDetailResDto,
  SeriesSummaryResDto,
  UpdateSeriesReqDto,
} from '../dto/series.dto';
import { SeriesService } from '../services/series.service';

@ApiTags('Series (Admin)')
@UseGuards(AdminAuthGuard)
@Controller({
  path: 'admin/series',
  version: '1',
})
export class SeriesAdminController {
  constructor(private readonly seriesService: SeriesService) {}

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

  @Get(':id')
  @ApiAuth({
    type: SeriesDetailResDto,
    summary: 'Admin: Get series by ID',
  })
  findOne(@Param('id') id: AutoIncrementID, @Query('locale') locale?: string) {
    return this.seriesService.findById(id, locale || 'en');
  }

  @Post()
  @ApiAuth({
    type: SeriesDetailResDto,
    summary: 'Admin: Create a new series',
  })
  create(@Body() dto: CreateSeriesReqDto, @Query('locale') locale?: string) {
    return this.seriesService.create(dto, locale || 'en');
  }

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

  @Delete(':id')
  @ApiAuth({
    summary: 'Admin: Soft delete a series',
  })
  remove(@Param('id') id: AutoIncrementID) {
    return this.seriesService.remove(id);
  }
}
