import { EntityPolicy } from '../../../shared/casl/entity.policy';
import { AppSubjects } from '../../../utils/permissions.constant';
import { RegionEntity } from '../entities/region.entity';

export class RegionPolicy extends EntityPolicy<RegionEntity> {
  readonly subject = AppSubjects.Location;

  get entity(): string {
    return 'RegionEntity';
  }
}
