import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { WhiteLabelEntity } from './entities/white-label.entity';

export class WhiteLabelPolicy extends EntityPolicy<WhiteLabelEntity> {
  readonly subject = AppSubjects.WhiteLabel;

  get entity(): string {
    return 'WhiteLabelEntity';
  }
  readonly actions = [
    AppActions.Read,
    AppActions.Create,
    AppActions.Update,
    AppActions.Delete,
    AppActions.Publish,
  ];
}
