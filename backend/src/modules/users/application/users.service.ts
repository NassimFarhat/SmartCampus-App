import { Injectable } from '@nestjs/common';
import { ForbiddenError, NotFoundError } from '../../../common/domain/domain-error';
import { Page, PageQuery } from '../../../common/domain/page';
import { AuthUser, Role } from '../../../common/domain/role';
import { publicUser, User, UserRepository } from '../domain/user';

type PublicUser = ReturnType<typeof publicUser>;

@Injectable()
export class UsersService {
  constructor(private readonly users: UserRepository) {}

  async list(query: PageQuery): Promise<Page<PublicUser>> {
    const page = await this.users.list(query);
    return { ...page, items: page.items.map(publicUser) };
  }

  async changeRole(actor: AuthUser, id: string, role: Role): Promise<PublicUser> {
    if (actor.id === id && role !== Role.Admin) {
      throw new ForbiddenError('Un administrateur ne peut pas se retirer lui-même ses droits.');
    }
    const user: User | null = await this.users.updateRole(id, role);
    if (!user) throw new NotFoundError('Compte');
    return publicUser(user);
  }
}
