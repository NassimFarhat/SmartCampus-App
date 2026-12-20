import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { AppConfig } from '../../config/app-config';
import { UsersModule } from '../users/users.module';
import { AdminSeeder } from './application/admin-seeder';
import { AuthService } from './application/auth.service';
import { PasswordHasher } from './domain/password-hasher';
import { BcryptPasswordHasher } from './infrastructure/bcrypt-password-hasher';
import { AuthController } from './presentation/auth.controller';

@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      global: true,
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({ secret: config.jwtSecret, signOptions: { expiresIn: config.jwtExpiresIn as never } }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AdminSeeder,
    { provide: PasswordHasher, useClass: BcryptPasswordHasher },
    { provide: APP_GUARD, useClass: JwtAuthGuard }, // toute route exige un jeton, sauf @Public()
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AuthModule {}
