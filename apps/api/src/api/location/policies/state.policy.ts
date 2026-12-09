import { EntityPolicy } from '../../../shared/casl/entity.policy';
import { AppSubjects } from '../../../utils/permissions.constant';
import { StateEntity } from '../entities/state.entity';

export class StatePolicy extends EntityPolicy<StateEntity> {
  readonly subject = AppSubjects.Location;

  get entity(): string {
    return 'StateEntity';
  }
}
