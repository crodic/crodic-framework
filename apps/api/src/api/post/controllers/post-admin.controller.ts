import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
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
  TogglePostFeaturedReqDto,
  UpdatePostStatusReqDto,
} from '../dto/post-req.dto';
import { PostDetailResDto, PostSummaryResDto } from '../dto/post-res.dto';
import { PostPolicy } from '../post.policy';
import { PostService } from '../services/post.service';

@ApiTags('Admin Posts & Studio Feeds')
@Controller({ path: 'admin/posts', version: '1' })
@UseGuards(AdminAuthGuard, PoliciesGuard)
export class PostAdminController {
  constructor(private readonly postService: PostService) {}

  @Get()
  @ApiAuth({
    type: PostSummaryResDto,
    summary: 'List all posts/albums with filtering for Admin',
    isQueryBuilder: true,
    queryBuilderOptions: {
      filters: [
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
        AllowedFilter.exact('copyrightTagId'),
        AllowedFilter.exact('characterTagId'),
      ],
      sorts: [
        'id',
        'title',
        'status',
        'publishedAt',
        'createdAt',
        'trendingScore',
        'likesCount',
        'viewsCount',
        'commentsCount',
        'photosCount',
      ],
      defaultSort: '-createdAt',
    },
  })
  @CheckPolicies(checkPolicy(PostPolicy, AppActions.Read))
  findAll(@Query() query: QueryParams) {
    return this.postService.findAllAdmin(query);
  }

  @Get(':id')
  @ApiAuth({
    type: PostDetailResDto,
    summary: 'Get full post details including media list and tags',
  })
  @ApiParam({ name: 'id', type: String })
  @CheckPolicies(checkPolicy(PostPolicy, AppActions.Read, { param: 'id' }))
  findOne(@Param('id') id: AutoIncrementID) {
    return this.postService.findOneAdmin(id);
  }

  @Patch(':id/feature')
  @ApiAuth({
    type: PostDetailResDto,
    summary: 'Toggle featured work spotlight placement',
  })
  @ApiParam({ name: 'id', type: String })
  @CheckPolicies(checkPolicy(PostPolicy, AppActions.Publish, { param: 'id' }))
  toggleFeature(
    @Param('id') id: AutoIncrementID,
    @Body() dto: TogglePostFeaturedReqDto,
  ) {
    return this.postService.toggleFeatureAdmin(id, dto.isFeatured);
  }

  @Patch(':id/status')
  @ApiAuth({
    type: PostDetailResDto,
    summary: 'Update post moderation status and visibility',
  })
  @ApiParam({ name: 'id', type: String })
  @CheckPolicies(checkPolicy(PostPolicy, AppActions.Update, { param: 'id' }))
  updateStatus(
    @Param('id') id: AutoIncrementID,
    @Body() dto: UpdatePostStatusReqDto,
  ) {
    return this.postService.updateStatusAdmin(
      id,
      dto.status,
      dto.isPublic,
      dto.reason,
    );
  }

  @Delete(':id')
  @ApiAuth({
    summary: 'Soft-delete an infringing or inappropriate post',
    statusCode: HttpStatus.NO_CONTENT,
  })
  @ApiParam({ name: 'id', type: String })
  @CheckPolicies(checkPolicy(PostPolicy, AppActions.Delete, { param: 'id' }))
  async delete(@Param('id') id: AutoIncrementID) {
    await this.postService.deleteAdmin(id);
  }
}
