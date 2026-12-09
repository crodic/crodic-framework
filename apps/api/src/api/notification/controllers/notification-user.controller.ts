import {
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
import { CurrentUser } from '../../../decorators/current-user.decorator';
import { ApiAuth } from '../../../decorators/http.decorators';
import {
  CheckPolicies,
  checkPolicy,
} from '../../../decorators/policies.decorator';
import { PoliciesGuard } from '../../../guards/policies.guard';
import { UserAuthGuard } from '../../../guards/user-auth.guard';
import { AppActions } from '../../../utils/permissions.constant';
import {
  NotificationResDto,
  UnreadCountResDto,
} from '../dto/notification-res.dto';
import { NotificationPolicy } from '../notification.policy';
import { NotificationService } from '../services/notification.service';

@ApiTags('User Notifications Inbox')
@Controller({ path: 'notifications', version: '1' })
@UseGuards(UserAuthGuard, PoliciesGuard)
export class NotificationUserController {
  constructor(private readonly notificationService: NotificationService) {}

  @CheckPolicies(checkPolicy(NotificationPolicy, AppActions.Read))
  @Get()
  @ApiAuth({
    type: NotificationResDto,
    summary:
      'Get paginated notifications with filters (category, type, isRead)',
    isQueryBuilder: true,
    queryBuilderOptions: {
      filters: [
        AllowedFilter.exact('category'),
        AllowedFilter.exact('type'),
        AllowedFilter.exact('isRead'),
      ],
      sorts: ['createdAt'],
      defaultSort: '-createdAt',
    },
  })
  getMyNotifications(
    @CurrentUser('id') userId: AutoIncrementID,
    @Query() query: QueryParams,
  ) {
    return this.notificationService.getMyNotifications(userId, query);
  }

  @CheckPolicies(checkPolicy(NotificationPolicy, AppActions.Read))
  @Get('unread-count')
  @ApiAuth({
    type: UnreadCountResDto,
    summary: 'Get total unread notifications count for badge counter',
  })
  getUnreadCount(@CurrentUser('id') userId: AutoIncrementID) {
    return this.notificationService.getUnreadCount(userId);
  }

  @CheckPolicies(
    checkPolicy(NotificationPolicy, AppActions.Update, { param: 'id' }),
  )
  @Patch(':id/read')
  @ApiAuth({
    summary: 'Mark a notification as read',
    statusCode: HttpStatus.NO_CONTENT,
  })
  @ApiParam({ name: 'id', type: String })
  async markAsRead(
    @CurrentUser('id') userId: AutoIncrementID,
    @Param('id') notificationId: AutoIncrementID,
  ) {
    await this.notificationService.markAsRead(userId, notificationId);
  }

  @CheckPolicies(checkPolicy(NotificationPolicy, AppActions.Update))
  @Patch('read-all')
  @ApiAuth({
    summary: 'Mark all notifications as read',
    statusCode: HttpStatus.NO_CONTENT,
  })
  async markAllAsRead(@CurrentUser('id') userId: AutoIncrementID) {
    await this.notificationService.markAllAsRead(userId);
  }

  @CheckPolicies(
    checkPolicy(NotificationPolicy, AppActions.Delete, { param: 'id' }),
  )
  @Delete(':id')
  @ApiAuth({
    summary: 'Delete a notification',
    statusCode: HttpStatus.NO_CONTENT,
  })
  @ApiParam({ name: 'id', type: String })
  async deleteNotification(
    @CurrentUser('id') userId: AutoIncrementID,
    @Param('id') notificationId: AutoIncrementID,
  ) {
    await this.notificationService.deleteNotification(userId, notificationId);
  }
}
