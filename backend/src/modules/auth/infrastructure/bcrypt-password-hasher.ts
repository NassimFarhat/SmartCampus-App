import { Injectable } from '@nestjs/common';
import { compare, hash } from 'bcryptjs';
import { PasswordHasher } from '../domain/password-hasher';

/** bcrypt (coût 10), en JavaScript pur : aucune compilation native à l'installation sous Windows. */
@Injectable()
export class BcryptPasswordHasher extends PasswordHasher {
  hash(plain: string): Promise<string> { return hash(plain, 10); }
  verify(plain: string, digest: string): Promise<boolean> { return compare(plain, digest); }
}
