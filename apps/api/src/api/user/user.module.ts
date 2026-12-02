import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { UserSessionEntity } from '../auth/entities/user-session.entity';
import { CosplayerModule } from '../cosplayer/cosplayer.module';
import { UserAccountEntity } from './entities/user-account.entity';
import { UserEntity } from './entities/user.entity';
import { UserController } from './user.controller';
import { UserService } from './user.service';

@Module({
  imports: [
    AuthModule,
    CosplayerModule,
    TypeOrmModule.forFeature([
      UserEntity,
      UserAccountEntity,
      UserSessionEntity,
    ]),
  ],
  controllers: [UserController],
  providers: [UserService],
  exports: [UserService, TypeOrmModule],
})
export class UserModule {}
