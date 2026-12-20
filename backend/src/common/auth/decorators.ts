import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { AuthUser, Role } from '../domain/role';

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';

/** Route ouverte sans jeton (connexion, inscription, contrat GET /api/formations du service IA, santé). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Rôles autorisés sur une route (sinon : tout utilisateur connecté). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

/** L'utilisateur connecté, lu dans le jeton par JwtAuthGuard. */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser =>
  ctx.switchToHttp().getRequest().user);
