import { Page, PageQuery } from '../../../common/domain/page';
import { Role } from '../../../common/domain/role';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  passwordHash: string;
  createdAt: Date;
}

export type NewUser = Omit<User, 'id' | 'createdAt'>;

/** Ce que le domaine attend du stockage des comptes (port) ; l'adaptateur TypeORM l'implémente. */
export abstract class UserRepository {
  abstract findById(id: string): Promise<User | null>;
  abstract findByEmail(email: string): Promise<User | null>;
  abstract create(user: NewUser): Promise<User>;
  abstract list(query: PageQuery): Promise<Page<User>>;
  abstract updateRole(id: string, role: Role): Promise<User | null>;
  abstract countByRole(role: Role): Promise<number>;
}

/** Vue publique d'un compte : le hachage du mot de passe ne sort jamais du domaine. */
export function publicUser({ passwordHash: _hash, ...user }: User): Omit<User, 'passwordHash'> {
  return user;
}
