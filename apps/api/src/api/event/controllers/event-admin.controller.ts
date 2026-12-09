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
import { CurrentUser } from '../../../decorators/current-user.decorator';
import { ApiAuth } from '../../../decorators/http.decorators';
import {
  CheckPolicies,
  checkPolicy,
} from '../../../decorators/policies.decorator';
import { AdminAuthGuard } from '../../../guards/admin-auth.guard';
import { PoliciesGuard } from '../../../guards/policies.guard';
import { AppActions } from '../../../utils/permissions.constant';
import {
  CreateEventReqDto,
  UpdateEventReqDto,
  UpdateEventStatusReqDto,
} from '../dto/event-req.dto';
import {
  EventDetailResDto,
  EventParticipantResDto,
  EventSummaryResDto,
} from '../dto/event-res.dto';
import { EventPolicy } from '../event.policy';
import { EventService } from '../services/event.service';

@ApiTags('Admin Events & Conventions Management')
@Controller({ path: 'admin/events', version: '1' })
@UseGuards(AdminAuthGuard, PoliciesGuard)
export class EventAdminController {
  constructor(private readonly eventService: EventService) {}

  @Get()
  @ApiAuth({
    type: EventSummaryResDto,
    summary: 'List all events for Admin with filtering and search',
    isQueryBuilder: true,
    queryBuilderOptions: {
      filters: [
        'title',
        'venue',
        'locationLabel',
        'search',
        AllowedFilter.exact('status'),
        AllowedFilter.exact('cityId'),
        AllowedFilter.exact('isFeaturedFestival'),
        AllowedFilter.exact('isRecruiting'),
      ],
      sorts: ['startAt', 'createdAt', 'interestedCount', 'participantsCount'],
      defaultSort: '-startAt',
    },
  })
  @CheckPolicies(checkPolicy(EventPolicy, AppActions.Read))
  findAll(@Query() query: QueryParams) {
    return this.eventService.findAll(query);
  }

  @Post()
  @ApiAuth({
    type: EventDetailResDto,
    summary: 'Create a new cosplay event/convention as admin',
    statusCode: HttpStatus.CREATED,
  })
  @CheckPolicies(checkPolicy(EventPolicy, AppActions.Create))
  create(
    @CurrentUser('id') adminId: AutoIncrementID,
    @Body() dto: CreateEventReqDto,
  ) {
    return this.eventService.createEvent(adminId, dto);
  }

  @Get(':id')
  @ApiAuth({ type: EventDetailResDto, summary: 'Get event details by ID' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(EventPolicy, AppActions.Read, { param: 'id' }))
  findOne(@Param('id') id: AutoIncrementID) {
    return this.eventService.findById(id);
  }

  @Get(':id/participants')
  @ApiAuth({
    type: EventParticipantResDto,
    summary: 'Get paginated participants for an event',
    isQueryBuilder: true,
    queryBuilderOptions: {
      filters: [],
      sorts: ['sortOrder', 'id'],
      includes: [],
      defaultSort: 'sortOrder,id',
      defaultLimit: 20,
      maxLimit: 100,
    },
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(EventPolicy, AppActions.Read, { param: 'id' }))
  getParticipants(
    @Param('id') id: AutoIncrementID,
    @Query() query: QueryParams,
  ) {
    return this.eventService.getAdminParticipants(id, query);
  }

  @Put(':id')
  @ApiAuth({ type: EventDetailResDto, summary: 'Update event details' })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(EventPolicy, AppActions.Update, { param: 'id' }))
  update(@Param('id') id: AutoIncrementID, @Body() dto: UpdateEventReqDto) {
    return this.eventService.updateEvent(id, dto);
  }

  @Patch(':id/status')
  @ApiAuth({
    type: EventDetailResDto,
    summary: 'Update event status, featured and recruitment flags',
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(EventPolicy, AppActions.Publish, { param: 'id' }))
  updateStatus(
    @Param('id') id: AutoIncrementID,
    @Body() dto: UpdateEventStatusReqDto,
  ) {
    return this.eventService.updateEventStatus(id, dto);
  }

  @Delete(':id')
  @ApiAuth({
    summary: 'Delete event',
    statusCode: HttpStatus.NO_CONTENT,
  })
  @ApiParam({ name: 'id', type: 'String' })
  @CheckPolicies(checkPolicy(EventPolicy, AppActions.Delete, { param: 'id' }))
  remove(@Param('id') id: AutoIncrementID) {
    return this.eventService.deleteEvent(id);
  }
}
