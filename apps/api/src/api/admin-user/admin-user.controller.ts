import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import {
  AllowedFilter,
  Paginated,
  QueryParams,
} from '../../common/query-builder';
import { AutoIncrementID } from '../../common/types/common.type';
import { CurrentUser } from '../../decorators/current-user.decorator';
import { ApiAuth } from '../../decorators/http.decorators';
import {
  CheckPolicies,
  checkPolicy,
} from '../../decorators/policies.decorator';
import { AdminAuthGuard } from '../../guards/admin-auth.guard';
import { PoliciesGuard } from '../../guards/policies.guard';
import { AppActions } from '../../utils/permissions.constant';
import { AdminUserPolicy } from './admin-user.policy';
import { AdminUserService } from './admin-user.service';
import { AdminUserResDto } from './dto/admin-user.res.dto';
import { CreateAdminUserReqDto } from './dto/create-admin-user.req.dto';
import { UpdateAdminUserReqDto } from './dto/update-admin-user.req.dto';

@ApiTags('Admin Users')
@Controller({
  path: 'admin-users',
  version: '1',
})
@UseGuards(AdminAuthGuard, PoliciesGuard)
export class AdminUserController {
  constructor(private readonly adminUserService: AdminUserService) {}

  @Get()
  @ApiAuth({
    type: AdminUserResDto,
    summary: 'Find all users',
    description: 'Admin can find all users in the system with pagination',
    isQueryBuilder: true,
    queryBuilderOptions: {
      sorts: ['id', 'email', 'fullName', 'createdAt', 'updatedAt'],
      defaultSort: '-id',
      filters: [
        'email',
        'fullName',
        'search',
        AllowedFilter.exact('roles.id'),
        AllowedFilter.trashed(),
        AllowedFilter.callback('verifiedAt', () => {}),
      ],
    },
  })
  @CheckPolicies(checkPolicy(AdminUserPolicy, AppActions.Read))
  findAll(@Query() query: QueryParams): Promise<Paginated<AdminUserResDto>> {
    return this.adminUserService.findAllUser(query);
  }

  // --------------------------------------------------

  @Post()
  @ApiAuth({
    type: AdminUserResDto,
    summary: 'Create user',
    statusCode: HttpStatus.CREATED,
  })
  @CheckPolicies(checkPolicy(AdminUserPolicy, AppActions.Create))
  async createUser(
    @Body() createAdminUserDto: CreateAdminUserReqDto,
  ): Promise<AdminUserResDto> {
    return await this.adminUserService.create(createAdminUserDto);
  }

  // --------------------------------------------------

  @Get(':id')
  @ApiAuth({ type: AdminUserResDto, summary: 'Find user by id' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(
    checkPolicy(AdminUserPolicy, AppActions.Read, {
      param: 'id',
      withDeleted: true,
    }),
  )
  async findUser(@Param('id') id: AutoIncrementID): Promise<AdminUserResDto> {
    return await this.adminUserService.findOne(id);
  }

  // --------------------------------------------------

  @Put(':id')
  @ApiAuth({ type: AdminUserResDto, summary: 'Update user' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(
    checkPolicy(AdminUserPolicy, AppActions.Update, { param: 'id' }),
  )
  updateUser(
    @Param('id') id: AutoIncrementID,
    @Body() reqDto: UpdateAdminUserReqDto,
  ) {
    return this.adminUserService.update(id, reqDto);
  }

  // --------------------------------------------------

  @Post(':id/resend-verification')
  @ApiAuth({
    summary: 'Resend verification email to admin user',
    statusCode: HttpStatus.OK,
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(
    checkPolicy(AdminUserPolicy, AppActions.Update, { param: 'id' }),
  )
  async resendVerification(
    @Param('id') id: AutoIncrementID,
  ): Promise<{ message: string }> {
    return await this.adminUserService.resendVerification(id);
  }

  // --------------------------------------------------

  @Delete(':id/permanent')
  @ApiAuth({
    summary: 'Permanently delete a trashed admin account',
    errorResponses: [400, 401, 403, 404, 500],
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(
    checkPolicy(AdminUserPolicy, AppActions.Delete, {
      param: 'id',
      withDeleted: true,
    }),
  )
  hardRemoveUser(
    @Param('id') id: AutoIncrementID,
    @CurrentUser('id') actorId: AutoIncrementID,
  ) {
    return this.adminUserService.hardRemove(id, actorId);
  }

  @Delete(':id')
  @ApiAuth({
    summary: 'Delete user',
    errorResponses: [400, 401, 403, 404, 500],
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(
    checkPolicy(AdminUserPolicy, AppActions.Delete, { param: 'id' }),
  )
  removeUser(@Param('id') id: AutoIncrementID) {
    return this.adminUserService.remove(id);
  }

  // --------------------------------------------------

  @Post(':id/restore')
  @ApiAuth({
    summary: 'Restore a soft-deleted admin user',
    statusCode: HttpStatus.OK,
    type: AdminUserResDto,
    errorResponses: [400, 401, 403, 404, 409, 500],
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(
    checkPolicy(AdminUserPolicy, AppActions.Update, {
      param: 'id',
      withDeleted: true,
    }),
  )
  restoreUser(@Param('id') id: AutoIncrementID): Promise<AdminUserResDto> {
    return this.adminUserService.restore(id);
  }
}
