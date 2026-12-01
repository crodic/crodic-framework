import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CharacterModule } from '../character/character.module';
import { SeriesModule } from '../series/series.module';
import { TagModule } from '../tag/tag.module';
import { UserEntity } from '../user/entities/user.entity';
import { CosplayerPublicController } from './controllers/cosplayer-public.controller';
import { CosplayerUserController } from './controllers/cosplayer-user.controller';
import { CosplayerCharacterEntity } from './entities/cosplayer-character.entity';
import { CosplayerProfileEntity } from './entities/cosplayer-profile.entity';
import { CosplayerService } from './services/cosplayer.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CosplayerProfileEntity,
      CosplayerCharacterEntity,
      UserEntity,
    ]),
    TagModule,
    SeriesModule,
    CharacterModule,
  ],
  controllers: [CosplayerPublicController, CosplayerUserController],
  providers: [CosplayerService],
  exports: [TypeOrmModule, CosplayerService],
})
export class CosplayerModule {}
