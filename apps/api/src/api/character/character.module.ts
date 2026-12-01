import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeriesEntity } from '../series/entities/series.entity';
import { SeriesModule } from '../series/series.module';
import { CharacterAdminController } from './controllers/character-admin.controller';
import { CharacterPublicController } from './controllers/character-public.controller';
import { CharacterEntity } from './entities/character.entity';
import { CharacterService } from './services/character.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([CharacterEntity, SeriesEntity]),
    SeriesModule,
  ],
  controllers: [CharacterPublicController, CharacterAdminController],
  providers: [CharacterService],
  exports: [TypeOrmModule, CharacterService],
})
export class CharacterModule {}
