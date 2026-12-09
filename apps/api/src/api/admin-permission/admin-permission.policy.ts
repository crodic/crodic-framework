import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppSubjects } from '../../utils/permissions.constant';
import { AdminPermissionEntity } from './entities/admin-permission.entity';

export class AdminPermissionPolicy extends EntityPolicy<AdminPermissionEntity> {
  readonly subject = AppSubjects.Role;
  get entity(): string {
    return 'AdminPermissionEntity';
  }
}
