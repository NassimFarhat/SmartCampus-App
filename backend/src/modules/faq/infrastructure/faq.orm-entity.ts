import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { School } from '../../formations/domain/formation';

@Entity('app_faq')
export class FaqOrmEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'text' }) question: string;
  @Column({ type: 'text' }) answer: string;
  @Column({ type: 'varchar', length: 8, nullable: true }) school: School | null;
  @Column({ type: 'boolean', default: true }) published: boolean;
  @Column({ type: 'timestamptz', nullable: true }) syncedAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}
