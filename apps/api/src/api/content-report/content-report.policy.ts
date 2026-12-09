import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { ContentReportEntity } from './entities/content-report.entity';

export class ContentReportPolicy extends EntityPolicy<ContentReportEntity> {
  readonly subject = AppSubjects.ContentReport;

  get entity(): string {
    return 'ContentReportEntity';
  }

  protected condition(
    context: AuthorizationContext,
    _action: AppActions,
    record?: ContentReportEntity,
  ): boolean {
    if (context.actor.type === 'admin') return true;
    return !record || this.isOwner(context, { userId: record.reporterUserId });
  }
}
