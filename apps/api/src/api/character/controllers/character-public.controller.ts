import { QueryParams } from '../../../common/query-builder';
import { ApiPublic } from '../../../decorators/http.decorators';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  CharacterCosplayerResDto,
  CharacterDetailResDto,
  CharacterSummaryResDto,
} from '../dto/character.dto';
import { CharacterService } from '../services/character.service';

@ApiTags('Characters (Public)')
@Controller({
  path: 'public/characters',
  version: '1',
})
export class CharacterPublicController {
  constructor(private readonly characterService: CharacterService) {}

  @Get()
  @ApiPublic({
    type: CharacterSummaryResDto,
    summary: 'Browse active characters',
    isQueryBuilder: true,
  })
  @ApiQuery({ name: 'locale', required: false, example: 'vi' })
  findAll(@Query() query: QueryParams, @Query('locale') locale?: string) {
    return this.characterService.findAll(query, locale || 'en', true);
  }

  @Get(':slug')
  @ApiPublic({
    type: CharacterDetailResDto,
    summary: 'Get character detail by slug',
  })
  @ApiParam({ name: 'slug', type: String, example: 'yixuan' })
  @ApiQuery({ name: 'locale', required: false, example: 'vi' })
  findBySlug(@Param('slug') slug: string, @Query('locale') locale?: string) {
    return this.characterService.findBySlug(slug, locale || 'en');
  }

  @Get(':slug/cosplayers')
  @ApiPublic({
    type: CharacterCosplayerResDto,
    summary: 'List cosplayers who have cosplayed this character',
  })
  @ApiParam({ name: 'slug', type: String, example: 'yixuan' })
  @ApiQuery({ name: 'limit', required: false, example: 24 })
  getCosplayers(@Param('slug') slug: string, @Query('limit') limit?: string) {
    return this.characterService.getCosplayersBySlug(
      slug,
      limit ? Number(limit) : 24,
    );
  }
}
