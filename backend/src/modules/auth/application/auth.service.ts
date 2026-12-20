import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import { ConflictError, NotFoundError, UnauthorizedError } from '../../../common/domain/domain-error';
import { AuthUser, Role } from '../../../common/domain/role';
import { publicUser, User, UserRepository } from '../../users/domain/user';
import { UserRegisteredEvent } from '../../../common/domain/events';
import { PasswordHasher } from '../domain/password-hasher';

export interface Session {
  accessToken: string;
  user: ReturnType<typeof publicUser>;
}

/** Cas d'usage des comptes : inscription d'un candidat, connexion, profil courant. */
@Injectable()
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly jwt: JwtService,
    private readonly events: EventEmitter2,
  ) {}

  async register(email: string, password: string, fullName: string): Promise<Session> {
    if (await this.users.findByEmail(email)) throw new ConflictError('Un compte existe déjà avec cet e-mail.');
    const user = await this.users.create({
      email, fullName: fullName.trim(), role: Role.Candidate, passwordHash: await this.hasher.hash(password),
    });
    await this.events.emitAsync(UserRegisteredEvent.NAME, new UserRegisteredEvent(user.id, user.email, user.fullName));
    return this.session(user);
  }

  async login(email: string, password: string): Promise<Session> {
    const user = await this.users.findByEmail(email);
    // même message que le compte existe ou non : on ne révèle pas quels e-mails sont inscrits
    if (!user || !(await this.hasher.verify(password, user.passwordHash))) throw new UnauthorizedError();
    return this.session(user);
  }

  async me(actor: AuthUser): Promise<ReturnType<typeof publicUser>> {
    const user = await this.users.findById(actor.id);
    if (!user) throw new NotFoundError('Compte');
    return publicUser(user);
  }

  /** Crée l'administrateur initial (variables ADMIN_EMAIL / ADMIN_PASSWORD) s'il n'y a encore aucun administrateur. */
  async ensureAdmin(email: string, password: string): Promise<boolean> {
    if ((await this.users.countByRole(Role.Admin)) > 0 || (await this.users.findByEmail(email))) return false;
    await this.users.create({ email, fullName: 'Administration', role: Role.Admin, passwordHash: await this.hasher.hash(password) });
    return true;
  }

  private async session(user: User): Promise<Session> {
    const accessToken = await this.jwt.signAsync({ sub: user.id, email: user.email, role: user.role, name: user.fullName });
    return { accessToken, user: publicUser(user) };
  }
}
