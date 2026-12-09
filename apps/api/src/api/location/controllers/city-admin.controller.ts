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
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { Paginated, QueryParams } from '../../../common/query-builder';
import { AutoIncrementID } from '../../../common/types/common.type';
import { ApiAuth } from '../../../decorators/http.decorators';
import {
  CheckPolicies,
  checkPolicy,
} from '../../../decorators/policies.decorator';
import { AdminAuthGuard } from '../../../guards/admin-auth.guard';
import { PoliciesGuard } from '../../../guards/policies.guard';
import { AppActions } from '../../../utils/permissions.constant';
import { CreateCityReqDto, UpdateCityReqDto } from '../dto/city.req.dto';
import { CityResDto } from '../dto/city.res.dto';
import { CityPolicy } from '../policies/city.policy';
import { CityService } from '../services/city.service';

@ApiTags('Cities')
@Controller({ path: 'cities', version: '1' })
@UseGuards(AdminAuthGuard, PoliciesGuard)
export class CityAdminController {
  constructor(private readonly cityService: CityService) {}

  @Get()
  @ApiAuth({
    type: CityResDto,
    summary: 'Get paginated list of cities',
    isQueryBuilder: true,
    queryBuilderOptions: {
      sorts: [
        'id',
        'name',
        'stateId',
        'stateCode',
        'countryId',
        'countryCode',
        'code',
        'createdAt',
        'updatedAt',
      ],
      defaultSort: 'name',
      filters: [
        'stateId',
        'countryId',
        'countryCode',
        'stateCode',
        'code',
        'name',
      ],
    },
  })
  @CheckPolicies(checkPolicy(CityPolicy, AppActions.Read))
  findAll(@Query() query: QueryParams): Promise<Paginated<CityResDto>> {
    return this.cityService.findAll(query);
  }

  @Post()
  @ApiAuth({ type: CityResDto, summary: 'Create city' })
  @CheckPolicies(checkPolicy(CityPolicy, AppActions.Create))
  create(@Body() dto: CreateCityReqDto): Promise<CityResDto> {
    return this.cityService.create(dto);
  }

  @Get(':id')
  @ApiAuth({ type: CityResDto, summary: 'Find city by id' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(CityPolicy, AppActions.Read, { param: 'id' }))
  findOne(@Param('id') id: AutoIncrementID): Promise<CityResDto> {
    return this.cityService.findOne(id);
  }

  @Put(':id')
  @ApiAuth({ type: CityResDto, summary: 'Update city' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(CityPolicy, AppActions.Update, { param: 'id' }))
  update(
    @Param('id') id: AutoIncrementID,
    @Body() dto: UpdateCityReqDto,
  ): Promise<CityResDto> {
    return this.cityService.update(id, dto);
  }

  @Delete(':id')
  @ApiAuth({ summary: 'Delete city' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(CityPolicy, AppActions.Delete, { param: 'id' }))
  remove(@Param('id') id: AutoIncrementID): Promise<{ message: string }> {
    return this.cityService.remove(id);
  }
}
