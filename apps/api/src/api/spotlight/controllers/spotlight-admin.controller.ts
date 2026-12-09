import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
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
  CreateSpotlightBannerReqDto,
  UpdateSpotlightBannerReqDto,
} from '../dto/spotlight-req.dto';
import { SpotlightBannerAdminResDto } from '../dto/spotlight-res.dto';
import { SpotlightService } from '../services/spotlight.service';
import { SpotlightPolicy } from '../spotlight.policy';

@ApiTags('Admin Spotlight Banners Management')
@Controller({ path: 'admin/spotlight-banners', version: '1' })
@UseGuards(AdminAuthGuard, PoliciesGuard)
export class SpotlightAdminController {
  constructor(private readonly spotlightService: SpotlightService) {}

  @Get()
  @ApiAuth({
    type: SpotlightBannerAdminResDto,
    summary: 'List all spotlight banners with filters and sorting for Admin',
    isQueryBuilder: true,
    queryBuilderOptions: {
      filters: ['search', 'badge', AllowedFilter.exact('isActive')],
      sorts: ['sortOrder', 'createdAt', 'updatedAt'],
      defaultSort: 'sortOrder',
    },
  })
  @CheckPolicies(checkPolicy(SpotlightPolicy, AppActions.Read))
  findAll(@Query() query: QueryParams) {
    return this.spotlightService.findAllAdmin(query);
  }

  @Post()
  @ApiAuth({
    type: SpotlightBannerAdminResDto,
    summary: 'Create a new spotlight hero banner',
    statusCode: HttpStatus.CREATED,
  })
  @CheckPolicies(checkPolicy(SpotlightPolicy, AppActions.Create))
  create(@Body() dto: CreateSpotlightBannerReqDto) {
    return this.spotlightService.createBanner(dto);
  }

  @Get(':id')
  @ApiAuth({
    type: SpotlightBannerAdminResDto,
    summary: 'Get spotlight banner by ID',
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(SpotlightPolicy, AppActions.Read, { param: 'id' }))
  findOne(@Param('id') id: AutoIncrementID) {
    return this.spotlightService.findById(id);
  }

  @Put(':id')
  @ApiAuth({
    type: SpotlightBannerAdminResDto,
    summary: 'Update spotlight banner details',
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(
    checkPolicy(SpotlightPolicy, AppActions.Update, { param: 'id' }),
  )
  update(
    @Param('id') id: AutoIncrementID,
    @Body() dto: UpdateSpotlightBannerReqDto,
  ) {
    return this.spotlightService.updateBanner(id, dto);
  }

  @Patch(':id/toggle')
  @ApiAuth({
    type: SpotlightBannerAdminResDto,
    summary: 'Toggle spotlight banner active state',
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(
    checkPolicy(SpotlightPolicy, AppActions.Update, { param: 'id' }),
  )
  toggle(@Param('id') id: AutoIncrementID) {
    return this.spotlightService.toggleBanner(id);
  }

  @Delete(':id')
  @ApiAuth({
    summary: 'Delete spotlight banner',
    statusCode: HttpStatus.NO_CONTENT,
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(
    checkPolicy(SpotlightPolicy, AppActions.Delete, { param: 'id' }),
  )
  remove(@Param('id') id: AutoIncrementID) {
    return this.spotlightService.deleteBanner(id);
  }
}
