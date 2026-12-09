import { EntityPolicy } from '../../../shared/casl/entity.policy';
import { AppSubjects } from '../../../utils/permissions.constant';
import { CityEntity } from '../entities/city.entity';

export class CityPolicy extends EntityPolicy<CityEntity> {
  readonly subject = AppSubjects.Location;

  get entity(): string {
    return 'CityEntity';
  }
}
