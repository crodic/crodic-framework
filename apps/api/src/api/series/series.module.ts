import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CharacterEntity } from '../character/entities/character.entity';
import { SeriesAdminController } from './controllers/series-admin.controller';
import { SeriesPublicController } from './controllers/series-public.controller';
import { SeriesEntity } from './entities/series.entity';
import { SeriesService } from './services/series.service';

@Module({
  imports: [TypeOrmModule.forFeature([SeriesEntity, CharacterEntity])],
  controllers: [SeriesPublicController, SeriesAdminController],
  providers: [SeriesService],
  exports: [TypeOrmModule, SeriesService],
})
export class SeriesModule {}
