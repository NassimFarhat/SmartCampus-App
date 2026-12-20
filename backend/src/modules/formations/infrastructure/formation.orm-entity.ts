import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn,
} from 'typeorm';
import { Currency, Level, School } from '../domain/formation';

/** numeric(10,3) arrive de PostgreSQL en texte : converti en nombre à la lecture. */
const decimal = { to: (v: number) => v, from: (v: string | null) => (v === null ? null : Number(v)) };

@Entity('formations')
export class FormationOrmEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'varchar', length: 8 }) school: School;
  @Column({ type: 'varchar', length: 200 }) name: string;
  @Column({ type: 'varchar', length: 32 }) level: Level;
  @Column({ type: 'text', nullable: true }) description: string | null;
  @Column({ type: 'text', nullable: true }) admission: string | null;
  @Column({ type: 'varchar', length: 500, nullable: true }) url: string | null;
  @Column({ type: 'boolean', default: true }) active: boolean;
  @CreateDateColumn({ type: 'timestamp' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamp' }) updatedAt: Date;
  @OneToMany(() => FeeOrmEntity, (fee) => fee.formation, { cascade: false }) fees: FeeOrmEntity[];
}

@Entity('fees')
export class FeeOrmEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid', nullable: true }) formationId: string;
  @ManyToOne(() => FormationOrmEntity, (f) => f.fees, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'formationId' }) formation: FormationOrmEntity;
  @Column({ type: 'varchar', length: 120 }) label: string;
  @Column({ type: 'numeric', precision: 10, scale: 3, transformer: decimal }) amount: number;
  @Column({ type: 'varchar', length: 8 }) currency: Currency;
  @Column({ type: 'varchar', length: 40, nullable: true }) period: string | null;
  @Column({ type: 'varchar', length: 20, nullable: true }) academicYear: string | null;
  @Column({ type: 'varchar', length: 500, nullable: true }) sourceUrl: string | null;
  @UpdateDateColumn({ type: 'timestamp' }) updatedAt: Date;
}
