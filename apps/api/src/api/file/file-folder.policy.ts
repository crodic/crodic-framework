import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppSubjects } from '../../utils/permissions.constant';
import { FileFolderEntity } from './entities/file-folder.entity';

export class FileFolderPolicy extends EntityPolicy<FileFolderEntity> {
  readonly subject = AppSubjects.File;
  get entity(): string {
    return 'FileFolderEntity';
  }
}
