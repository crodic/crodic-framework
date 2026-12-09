import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { SettingEntity } from './entities/setting.entity';

export class SettingPolicy extends EntityPolicy<SettingEntity> {
  readonly subject = AppSubjects.Setting;

  get entity(): string {
    return 'SettingEntity';
  }
  readonly actions = [AppActions.Read, AppActions.Update];
}
