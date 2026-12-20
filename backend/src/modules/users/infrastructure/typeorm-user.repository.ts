import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Page, PageQuery, pageOf } from '../../../common/domain/page';
import { Role } from '../../../common/domain/role';
import { NewUser, User, UserRepository } from '../domain/user';
import { UserOrmEntity } from './user.orm-entity';

@Injectable()
export class TypeOrmUserRepository extends UserRepository {
  constructor(@InjectRepository(UserOrmEntity) private readonly repo: Repository<UserOrmEntity>) { super(); }

  findById(id: string): Promise<User | null> { return this.repo.findOneBy({ id }); }

  findByEmail(email: string): Promise<User | null> { return this.repo.findOneBy({ email: email.toLowerCase() }); }

  create(user: NewUser): Promise<User> {
    return this.repo.save(this.repo.create({ ...user, email: user.email.toLowerCase() }));
  }

  async list(query: PageQuery): Promise<Page<User>> {
    const [items, total] = await this.repo.findAndCount({
      order: { createdAt: 'DESC' }, skip: (query.page - 1) * query.size, take: query.size,
    });
    return pageOf(items, total, query);
  }

  async updateRole(id: string, role: Role): Promise<User | null> {
    await this.repo.update({ id }, { role });
    return this.findById(id);
  }

  countByRole(role: Role): Promise<number> { return this.repo.countBy({ role }); }
}
