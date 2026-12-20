import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Public } from '../../../common/auth/decorators';
import { AuthUser } from '../../../common/domain/role';
import { AuthService } from '../application/auth.service';
import { LoginDto, RegisterDto } from './auth.dto';

@ApiTags('Authentification')
@Controller('api/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } }) // freine les essais de mots de passe
  @Post('register')
  register(@Body() body: RegisterDto) { return this.auth.register(body.email, body.password, body.fullName); }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('login')
  login(@Body() body: LoginDto) { return this.auth.login(body.email, body.password); }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthUser) { return this.auth.me(user); }
}
