import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AllowedFilter, QueryParams } from '../../../common/query-builder';
import { AutoIncrementID } from '../../../common/types/common.type';
import { CurrentUser } from '../../../decorators/current-user.decorator';
import { ApiAuthOptional } from '../../../decorators/http.decorators';
import { SkipPolicies } from '../../../decorators/skip-policies.decorator';
import { PoliciesGuard } from '../../../guards/policies.guard';
import { UserAuthGuard } from '../../../guards/user-auth.guard';
import {
  PostCommentResDto,
  PostDetailResDto,
  PostSummaryResDto,
} from '../dto/post-res.dto';
import { PostService } from '../services/post.service';

@ApiTags('Public Posts & Studio Feed')
@Controller({ path: 'public/posts', version: '1' })
@UseGuards(UserAuthGuard, PoliciesGuard)
export class PostPublicController {
  constructor(private readonly postService: PostService) {}

  @SkipPolicies()
  @Get()
  @ApiAuthOptional({
    type: PostSummaryResDto,
    summary: 'Browse and search posts / studio albums feed',
    isQueryBuilder: true,
    queryBuilderOptions: {
      filters: [
        'excludeSelf',
        'title',
        'characterName',
        'fandomName',
        'search',
        AllowedFilter.exact('postType'),
        AllowedFilter.exact('albumCategory'),
        AllowedFilter.exact('authorId'),
        AllowedFilter.exact('isPublic'),
        AllowedFilter.exact('status'),
        AllowedFilter.exact('isFeaturedWork'),
        AllowedFilter.exact('hasCharacterOrSeries'),
        AllowedFilter.exact('seriesId'),
        AllowedFilter.exact('primaryCharacterId'),
        AllowedFilter.exact('characterId'),
        AllowedFilter.exact('copyrightTagId'),
        AllowedFilter.exact('characterTagId'),
        AllowedFilter.exact('tagId'),
      ],
      sorts: [
        'discovery',
        'publishedAt',
        'trendingScore',
        'likesCount',
        'viewsCount',
        'commentsCount',
        'createdAt',
      ],
      defaultSort: '-publishedAt',
    },
  })
  findAll(
    @Query() query: QueryParams,
    @CurrentUser('id') currentUserId?: AutoIncrementID,
  ) {
    return this.postService.findAll(query, currentUserId);
  }

  @SkipPolicies()
  @Get(':slug')
  @ApiAuthOptional({
    type: PostDetailResDto,
    summary: 'Get full post details by slug (includes media array and author)',
  })
  @ApiParam({
    name: 'slug',
    type: String,
    example: 'acheron-loi-than-khoi-nguyen',
  })
  findBySlug(
    @Param('slug') slug: string,
    @CurrentUser('id') currentUserId?: AutoIncrementID,
    @Query('trackView') trackView?: string,
    @Req() req?: Request,
  ) {
    const shouldTrack = trackView !== 'false' && trackView !== '0';
    const forwardedFor = req?.headers?.['x-forwarded-for'];
    const clientIp = Array.isArray(forwardedFor)
      ? forwardedFor[0]
      : typeof forwardedFor === 'string'
        ? forwardedFor.split(',')[0]?.trim()
        : req?.ip;
    const viewerKey = currentUserId
      ? `u:${currentUserId}`
      : `ip:${clientIp || 'unknown'}`;

    return this.postService.findBySlug(
      slug,
      currentUserId,
      shouldTrack,
      viewerKey,
    );
  }

  @SkipPolicies()
  @Get(':id/comments')
  @ApiAuthOptional({
    type: PostCommentResDto,
    summary: 'Get paginated comments for a post',
    isQueryBuilder: true,
    queryBuilderOptions: {
      sorts: ['createdAt', 'likesCount'],
      defaultSort: 'createdAt',
    },
  })
  @ApiParam({ name: 'id', type: String })
  findComments(
    @Param('id') postId: AutoIncrementID,
    @Query() query: QueryParams,
    @CurrentUser('id') currentUserId?: AutoIncrementID,
  ) {
    return this.postService.findComments(postId, query, currentUserId);
  }
}
