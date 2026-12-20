import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { AuthUser, Role } from '../domain/role';
import { IS_PUBLIC } from './decorators';

interface TokenPayload {
  sub: string;
  email: string;
  role: Role;
  name: string;
}

/** Garde global : toute route exige un jeton « Bearer » valide, sauf celles marquées @Public(). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()])) {
      return true;
    }
    const request = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Connexion requise.');
    try {
      const payload = await this.jwt.verifyAsync<TokenPayload>(token);
      request.user = { id: payload.sub, email: payload.email, role: payload.role, fullName: payload.name };
      return true;
    } catch {
      throw new UnauthorizedException('Session expirée ou jeton invalide.');
    }
  }
}
