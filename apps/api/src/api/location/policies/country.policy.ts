import { EntityPolicy } from '../../../shared/casl/entity.policy';
import { AppSubjects } from '../../../utils/permissions.constant';
import { CountryEntity } from '../entities/country.entity';

export class CountryPolicy extends EntityPolicy<CountryEntity> {
  readonly subject = AppSubjects.Location;

  get entity(): string {
    return 'CountryEntity';
  }
}
