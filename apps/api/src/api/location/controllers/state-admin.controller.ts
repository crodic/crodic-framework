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
import { CityResDto } from '../dto/city.res.dto';
import { CreateStateReqDto, UpdateStateReqDto } from '../dto/state.req.dto';
import { StateResDto } from '../dto/state.res.dto';
import { StatePolicy } from '../policies/state.policy';
import { StateService } from '../services/state.service';

@ApiTags('States')
@Controller({ path: 'states', version: '1' })
@UseGuards(AdminAuthGuard, PoliciesGuard)
export class StateAdminController {
  constructor(private readonly stateService: StateService) {}

  @Get()
  @ApiAuth({
    type: StateResDto,
    summary: 'Get paginated list of states',
    isQueryBuilder: true,
    queryBuilderOptions: {
      sorts: [
        'id',
        'name',
        'countryId',
        'countryCode',
        'type',
        'iso2',
        'createdAt',
        'updatedAt',
      ],
      defaultSort: 'name',
      filters: ['countryId', 'countryCode', 'iso2', 'name'],
    },
  })
  @CheckPolicies(checkPolicy(StatePolicy, AppActions.Read))
  findAll(@Query() query: QueryParams): Promise<Paginated<StateResDto>> {
    return this.stateService.findAll(query);
  }

  @Post()
  @ApiAuth({ type: StateResDto, summary: 'Create state' })
  @CheckPolicies(checkPolicy(StatePolicy, AppActions.Create))
  create(@Body() dto: CreateStateReqDto): Promise<StateResDto> {
    return this.stateService.create(dto);
  }

  @Get(':id')
  @ApiAuth({ type: StateResDto, summary: 'Find state by id' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(StatePolicy, AppActions.Read, { param: 'id' }))
  findOne(@Param('id') id: AutoIncrementID): Promise<StateResDto> {
    return this.stateService.findOne(id);
  }

  @Get(':id/cities')
  @ApiAuth({ type: CityResDto, summary: 'Get cities of state' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(StatePolicy, AppActions.Read, { param: 'id' }))
  findCities(@Param('id') id: AutoIncrementID): Promise<CityResDto[]> {
    return this.stateService.findCitiesByState(id);
  }

  @Put(':id')
  @ApiAuth({ type: StateResDto, summary: 'Update state' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(StatePolicy, AppActions.Update, { param: 'id' }))
  update(
    @Param('id') id: AutoIncrementID,
    @Body() dto: UpdateStateReqDto,
  ): Promise<StateResDto> {
    return this.stateService.update(id, dto);
  }

  @Delete(':id')
  @ApiAuth({ summary: 'Delete state' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(StatePolicy, AppActions.Delete, { param: 'id' }))
  remove(@Param('id') id: AutoIncrementID): Promise<{ message: string }> {
    return this.stateService.remove(id);
  }
}
