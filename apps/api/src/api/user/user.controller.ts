import { AutoIncrementID } from '../../common/types/common.type';
import { ApiAuth } from '../../decorators/http.decorators';
import { CheckPolicies } from '../../decorators/policies.decorator';
import { AdminAuthGuard } from '../../guards/admin-auth.guard';
import { PoliciesGuard } from '../../guards/policies.guard';
import { AppAbility } from '../../shared/casl/ability.factory';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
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
import {
  AllowedFilter,
  Paginated,
  QueryParams,
} from '../../common/query-builder';
import { CosplayerCharacterResDto } from '../cosplayer/dto/cosplayer-res.dto';
import { CreateUserReqDto } from './dto/create-user.req.dto';
import {
  AdjustCosplayerLevelReqDto,
  HandleCosplayerRequestReqDto,
  UpdateUserReqDto,
} from './dto/update-user.req.dto';
import { UserResDto } from './dto/user.res.dto';
import { UserService } from './user.service';

@ApiTags('Users')
@Controller({
  path: 'users',
  version: '1',
})
@UseGuards(AdminAuthGuard, PoliciesGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @ApiAuth({
    type: UserResDto,
    summary: 'Get paginated list of users',
    description: `Retrieve a paginated list of users for Admin.

Features:
- Pagination (page, limit)
- Full-text search on: email, id, fullName
- Sorting on: id, email, createdAt, updatedAt (default: id DESC)
- Advanced filters:
  • createdAt: BETWEEN, GTE, LTE
  • email: ILIKE
  • fullName: ILIKE
  • id: EQ

Response includes paginated data, metadata, and navigation links.`,
    isQueryBuilder: true,
    queryBuilderOptions: {
      sorts: ['id', 'email', 'username', 'createdAt', 'updatedAt'],
      defaultSort: '-id',
      filters: [
        'email',
        'fullName',
        'username',
        'search',
        AllowedFilter.exact('id'),
        AllowedFilter.trashed(),
        AllowedFilter.callback('verifiedAt', () => {}),
        AllowedFilter.callback('createdAt', () => {}),
      ],
    },
  })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Read, AppSubjects.User),
  )
  findAll(@Query() query: QueryParams): Promise<Paginated<UserResDto>> {
    return this.userService.findAllUser(query);
  }

  @Post()
  @ApiAuth({
    type: UserResDto,
    summary: 'Create user',
    statusCode: HttpStatus.CREATED,
  })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Create, AppSubjects.User),
  )
  async createUser(
    @Body() createUserDto: CreateUserReqDto,
  ): Promise<UserResDto> {
    return await this.userService.create(createUserDto);
  }

  @Get(':id')
  @ApiAuth({ type: UserResDto, summary: 'Find user by id' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Read, AppSubjects.User),
  )
  async findUser(@Param('id') id: AutoIncrementID): Promise<UserResDto> {
    return await this.userService.findOne(id);
  }

  @Get(':id/characters')
  @ApiAuth({
    type: CosplayerCharacterResDto,
    summary: "List user's cosplayer portfolio characters for Admin",
    isQueryBuilder: true,
    queryBuilderOptions: {
      filters: [
        'characterName',
        'seriesName',
        'search',
        AllowedFilter.exact('characterId'),
      ],
      sorts: [
        'sortOrder',
        'characterName',
        'seriesName',
        'albumsCount',
        'photosCount',
        'createdAt',
      ],
      defaultSort: 'sortOrder,-createdAt',
    },
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Read, AppSubjects.User),
  )
  findUserCharacters(
    @Param('id') id: AutoIncrementID,
    @Query() query: QueryParams,
  ) {
    return this.userService.findUserCharacters(id, query);
  }

  @Put(':id')
  @ApiAuth({ type: UserResDto, summary: 'Update user' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Update, AppSubjects.User),
  )
  updateUser(
    @Param('id') id: AutoIncrementID,
    @Body() reqDto: UpdateUserReqDto,
  ) {
    return this.userService.update(id, reqDto);
  }

  @Patch(':id/verify')
  @ApiAuth({
    type: UserResDto,
    summary: 'Toggle email verification status for user',
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Update, AppSubjects.User),
  )
  toggleVerify(@Param('id') id: AutoIncrementID): Promise<UserResDto> {
    return this.userService.toggleVerify(id);
  }

  @Patch(':id/cosplayer-verify')
  @ApiAuth({
    type: UserResDto,
    summary:
      'Toggle cosplayer verified badge (isVerified) for cosplayer profile',
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Update, AppSubjects.User),
  )
  toggleCosplayerVerify(@Param('id') id: AutoIncrementID): Promise<UserResDto> {
    return this.userService.toggleCosplayerVerify(id);
  }

  @Patch(':id/cosplayer-level')
  @ApiAuth({
    type: UserResDto,
    summary: 'Admin adjust cosplayer EXP or set cosplayer level',
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Update, AppSubjects.User),
  )
  adjustCosplayerLevel(
    @Param('id') id: AutoIncrementID,
    @Body() dto: AdjustCosplayerLevelReqDto,
  ): Promise<UserResDto> {
    return this.userService.adjustCosplayerLevel(id, dto);
  }

  @Patch(':id/cosplayer-request')
  @ApiAuth({
    type: UserResDto,
    summary: 'Approve or reject a user request to become a Cosplayer',
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Update, AppSubjects.User),
  )
  handleCosplayerRequest(
    @Param('id') id: AutoIncrementID,
    @Body() dto: HandleCosplayerRequestReqDto,
  ): Promise<UserResDto> {
    return this.userService.handleCosplayerRequest(id, dto.approved);
  }

  @Delete(':id/permanent')
  @ApiAuth({
    summary: 'Permanently hard-delete user and all related records',
    errorResponses: [400, 401, 403, 404, 500],
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Delete, AppSubjects.User),
  )
  hardRemoveUser(@Param('id') id: AutoIncrementID) {
    return this.userService.hardRemove(id);
  }

  @Delete(':id')
  @ApiAuth({
    summary: 'Delete user (soft delete by default, hard delete if hard=true)',
    errorResponses: [400, 401, 403, 404, 500],
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Delete, AppSubjects.User),
  )
  removeUser(@Param('id') id: AutoIncrementID, @Query('hard') hard?: string) {
    if (hard === 'true' || hard === '1') {
      return this.userService.hardRemove(id);
    }
    return this.userService.remove(id);
  }

  @Post(':id/restore')
  @ApiAuth({
    summary: 'Restore a soft-deleted user',
    statusCode: HttpStatus.OK,
    type: UserResDto,
    errorResponses: [400, 401, 403, 404, 409, 500],
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies((ability: AppAbility) =>
    ability.can(AppActions.Update, AppSubjects.User),
  )
  restoreUser(@Param('id') id: AutoIncrementID): Promise<UserResDto> {
    return this.userService.restore(id);
  }
}
