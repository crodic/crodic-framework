import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  AllowedFilter,
  AllowedSort,
  QueryParams,
} from '../../../common/query-builder';
import { AutoIncrementID } from '../../../common/types/common.type';
import { CurrentUser } from '../../../decorators/current-user.decorator';
import {
  ApiAuthOptional,
  ApiPublic,
} from '../../../decorators/http.decorators';
import { SkipPolicies } from '../../../decorators/skip-policies.decorator';
import { PoliciesGuard } from '../../../guards/policies.guard';
import { UserAuthGuard } from '../../../guards/user-auth.guard';
import {
  CosplayerCharacterResDto,
  CosplayerDetailResDto,
  CosplayerSummaryResDto,
} from '../dto/cosplayer-res.dto';
import { CosplayerService } from '../services/cosplayer.service';

@ApiTags('Public Cosplayers')
@Controller({ path: 'public/cosplayers', version: '1' })
@UseGuards(UserAuthGuard, PoliciesGuard)
export class CosplayerPublicController {
  constructor(private readonly cosplayerService: CosplayerService) {}

  @SkipPolicies()
  @Get()
  @ApiAuthOptional({
    type: CosplayerSummaryResDto,
    summary: 'Browse and search cosplayer directory',
    isQueryBuilder: true,
    queryBuilderOptions: {
      filters: [
        'excludeSelf',
        'displayName',
        'slug',
        'workArea',
        'search',
        AllowedFilter.exact('cityId'),
        AllowedFilter.exact('countryId'),
        AllowedFilter.exact('isVerified'),
        AllowedFilter.exact('isCraftingCreator'),
      ],
      sorts: [
        'rankingScore',
        'totalLikesCount',
        AllowedSort.field('followersCount', 'user.followersCount'),
        'albumsCount',
        'createdAt',
      ],
      defaultSort: '-rankingScore',
    },
  })
  findAll(
    @Query() query: QueryParams,
    @CurrentUser('id') currentUserId?: AutoIncrementID,
  ) {
    return this.cosplayerService.findAll(query, currentUserId);
  }

  @SkipPolicies()
  @Get('suggested')
  @ApiAuthOptional({
    type: CosplayerSummaryResDto,
    summary: 'Get smart suggested cosplayers excluding self and followed',
  })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 4 })
  @ApiQuery({
    name: 'includeWorks',
    required: false,
    type: Boolean,
    description: 'Include up to three public featured works per creator',
  })
  getSuggested(
    @CurrentUser('id') currentUserId?: AutoIncrementID,
    @Query('limit') limit?: number,
    @Query('includeWorks') includeWorks?: string,
  ) {
    return this.cosplayerService.getSuggested(
      currentUserId,
      limit ? Number(limit) : 4,
      includeWorks === 'true',
    );
  }

  @Get(':slug')
  @ApiPublic({
    type: CosplayerDetailResDto,
    summary: 'Get full public cosplayer portfolio by slug or handle',
  })
  @ApiParam({ name: 'slug', type: String, example: 'kiriko-cos' })
  findBySlug(@Param('slug') slug: string) {
    return this.cosplayerService.findBySlugOrHandle(slug);
  }

  @Get(':slug/characters')
  @ApiPublic({
    type: CosplayerCharacterResDto,
    summary: 'Get showcased cosplay characters of a cosplayer',
  })
  @ApiParam({ name: 'slug', type: String, example: 'kiriko-cos' })
  async getCharacters(@Param('slug') slug: string) {
    const profile = await this.cosplayerService.findBySlugOrHandle(slug);
    return profile.characters;
  }
}
