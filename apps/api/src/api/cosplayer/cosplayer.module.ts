import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CharacterModule } from '../character/character.module';
import { SeriesModule } from '../series/series.module';
import { TagModule } from '../tag/tag.module';
import { UserEntity } from '../user/entities/user.entity';
import { CosplayerPublicController } from './controllers/cosplayer-public.controller';
import { CosplayerUserController } from './controllers/cosplayer-user.controller';
import { CosplayerCharacterEntity } from './entities/cosplayer-character.entity';
import { CosplayerExpLogEntity } from './entities/cosplayer-exp-log.entity';
import { CosplayerProfileEntity } from './entities/cosplayer-profile.entity';
import { CosplayerLevelService } from './services/cosplayer-level.service';
import { CosplayerService } from './services/cosplayer.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CosplayerProfileEntity,
      CosplayerCharacterEntity,
      CosplayerExpLogEntity,
      UserEntity,
    ]),
    TagModule,
    SeriesModule,
    CharacterModule,
  ],
  controllers: [CosplayerPublicController, CosplayerUserController],
  providers: [CosplayerService, CosplayerLevelService],
  exports: [TypeOrmModule, CosplayerService, CosplayerLevelService],
})
export class CosplayerModule {}
