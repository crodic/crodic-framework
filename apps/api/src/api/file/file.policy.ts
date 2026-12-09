import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { FileEntity } from './entities/file.entity';

export class FilePolicy extends EntityPolicy<FileEntity> {
  readonly subject = AppSubjects.File;

  authorizePrivateRead(context: AuthorizationContext, file: FileEntity): void {
    if (
      context.actor.type === 'admin' &&
      this.isOwner(context, { adminId: file.createdByAdminId })
    )
      return;
    this.authorize(context, AppActions.Read, file);
  }

  get entity(): string {
    return 'FileEntity';
  }
}
