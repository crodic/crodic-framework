import {
  AbilityBuilder,
  createMongoAbility,
  detectSubjectType,
  ForcedSubject,
  MongoAbility,
} from '@casl/ability';
import { Injectable } from '@nestjs/common';
import { AdminUserEntity } from '../../api/admin-user/entities/admin-user.entity';
import { UserEntity } from '../../api/user/entities/user.entity';
import { AutoIncrementID } from '../../common/types/common.type';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { AuthorizationActor } from './authorization.type';

export type Subjects =
  AppSubjects | ({ id: AutoIncrementID } & Partial<ForcedSubject<AppSubjects>>);

export type AppAbility = MongoAbility<[AppActions, Subjects]>;

const entitySubjects: Record<string, AppSubjects> = {
  AdminUserEntity: AppSubjects.Admin,
  AdminRoleEntity: AppSubjects.Role,
  AdminPermissionEntity: AppSubjects.Role,
  UserEntity: AppSubjects.User,
  WhiteLabelEntity: AppSubjects.WhiteLabel,
  ActivityLogEntity: AppSubjects.Log,
  EmailLogEntity: AppSubjects.EmailLog,
  SettingEntity: AppSubjects.Setting,
  CronJobLogEntity: AppSubjects.CronJob,
  FileEntity: AppSubjects.File,
  FileFolderEntity: AppSubjects.File,
  TagEntity: AppSubjects.Tag,
  TagCategoryEntity: AppSubjects.Tag,
  TagEncyclopediaEntity: AppSubjects.TagEncyclopedia,
  RegionEntity: AppSubjects.Location,
  CountryEntity: AppSubjects.Location,
  StateEntity: AppSubjects.Location,
  CityEntity: AppSubjects.Location,
  CmsPageEntity: AppSubjects.Page,
  PostEntity: AppSubjects.Post,
  EventEntity: AppSubjects.Event,
  SpotlightBannerEntity: AppSubjects.Spotlight,
  ContentReportEntity: AppSubjects.ContentReport,
  SeriesEntity: AppSubjects.Tag,
  CharacterEntity: AppSubjects.Tag,
  CosplayerApplicationEntity: AppSubjects.User,
  AvatarFrameEntity: AppSubjects.User,
  CosplayerProfileEntity: AppSubjects.Cosplayer,
};

@Injectable()
export class CaslAbilityFactory {
  createForActor(actor: AuthorizationActor): AppAbility {
    return actor.type === 'admin'
      ? this.createForAdmin(actor.user)
      : this.createForUser(actor.user);
  }

  createForAdmin(admin: AdminUserEntity): AppAbility {
    const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);
    const actions = new Set<string>(Object.values(AppActions));
    const subjects = new Set<string>(Object.values(AppSubjects));

    for (const role of admin.roles ?? []) {
      for (const permission of role.permissionEntities ?? []) {
        const [action, subject, ...extra] = permission.key.split(':');
        if (
          extra.length === 0 &&
          actions.has(action) &&
          subjects.has(subject)
        ) {
          can(action as AppActions, subject as AppSubjects);
        }
      }
    }

    // CASL detects entity constructor names and explicitly tagged plain objects.
    return build({
      detectSubjectType: (record) =>
        (entitySubjects[detectSubjectType(record)] ??
          detectSubjectType(record)) as AppSubjects,
    });
  }

  createForUser(user: UserEntity): AppAbility {
    const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

    // Member permissions are defined in code; admin roles never apply to users.
    can(AppActions.Read, AppSubjects.User, { id: user.id });
    can(AppActions.Update, AppSubjects.User, { id: user.id });

    can(
      [
        AppActions.Create,
        AppActions.Read,
        AppActions.Update,
        AppActions.Delete,
      ],
      [AppSubjects.Post, AppSubjects.Collection, AppSubjects.Cosplayer],
    );
    can(
      [AppActions.Read, AppActions.Update, AppActions.Delete],
      AppSubjects.Notification,
    );
    can(
      [AppActions.Create, AppActions.Read],
      [
        AppSubjects.Comment,
        AppSubjects.ContentReport,
        AppSubjects.Event,
        AppSubjects.Social,
      ],
    );
    can([AppActions.Read, AppActions.Delete], AppSubjects.Comment);
    can([AppActions.Read, AppActions.Update], AppSubjects.Tag);
    can(AppActions.Update, AppSubjects.TagEncyclopedia);

    return build({
      detectSubjectType: (record) =>
        (entitySubjects[detectSubjectType(record)] ??
          detectSubjectType(record)) as AppSubjects,
    });
  }
}
