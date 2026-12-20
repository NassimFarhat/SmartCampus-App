import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { Role } from '../../../common/domain/role';

@Entity('app_users')
export class UserOrmEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'varchar', length: 200, unique: true }) email: string;
  @Column({ type: 'varchar', length: 120 }) fullName: string;
  @Column({ type: 'varchar', length: 16 }) role: Role;
  @Column({ type: 'varchar', length: 100 }) passwordHash: string;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
