import { QueryParams } from '../../../common/query-builder';
import { ApiPublic } from '../../../decorators/http.decorators';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SeriesDetailResDto, SeriesSummaryResDto } from '../dto/series.dto';
import { SeriesService } from '../services/series.service';

@ApiTags('Series (Public)')
@Controller({
  path: 'public/series',
  version: '1',
})
export class SeriesPublicController {
  constructor(private readonly seriesService: SeriesService) {}

  @Get()
  @ApiPublic({
    type: SeriesSummaryResDto,
    summary: 'Browse active series/franchises',
    isQueryBuilder: true,
  })
  @ApiQuery({ name: 'locale', required: false, example: 'vi' })
  findAll(@Query() query: QueryParams, @Query('locale') locale?: string) {
    return this.seriesService.findAll(query, locale || 'en', true);
  }

  @Get(':slug')
  @ApiPublic({
    type: SeriesDetailResDto,
    summary: 'Get series detail and its characters by slug',
  })
  @ApiParam({ name: 'slug', type: String, example: 'zenless-zone-zero' })
  @ApiQuery({ name: 'locale', required: false, example: 'vi' })
  findBySlug(@Param('slug') slug: string, @Query('locale') locale?: string) {
    return this.seriesService.findBySlug(slug, locale || 'en');
  }
}
