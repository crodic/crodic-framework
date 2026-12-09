import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';

export class RankingPolicy extends EntityPolicy {
  readonly subject = AppSubjects.Ranking;
  readonly actions = [...this.defaultActions, AppActions.Manage];

  get entity(): string {
    return 'LeaderboardSnapshotEntity';
  }
}
