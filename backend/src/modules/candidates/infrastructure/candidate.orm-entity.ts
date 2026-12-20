import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { School } from '../../formations/domain/formation';
import { CandidateStatus, Stage } from '../domain/candidate';

const decimal = { to: (v: number | null) => v, from: (v: string | null) => (v === null ? null : Number(v)) };

@Entity('app_candidates')
export class CandidateOrmEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid', nullable: true, unique: true }) userId: string | null;
  @Column({ type: 'varchar', length: 60 }) firstName: string;
  @Column({ type: 'varchar', length: 60, nullable: true }) lastName: string | null;
  @Column({ type: 'varchar', length: 200, nullable: true }) email: string | null;
  @Column({ type: 'varchar', length: 30, nullable: true }) phone: string | null;
  /** Clé du téléphone (normalizePhone), tenue à jour par le dépôt ; jamais renvoyée par l'API. */
  @Column({ type: 'varchar', length: 20, nullable: true, select: false }) phoneKey?: string | null;
  @Column({ type: 'varchar', length: 60, nullable: true }) bacSection: string | null;
  @Column({ type: 'numeric', precision: 4, scale: 2, nullable: true, transformer: decimal }) average: number | null;
  @Column({ type: 'text', array: true, default: () => "'{}'" }) interests: string[];
  @Column({ type: 'varchar', length: 8, nullable: true }) school: School | null;
  @Column({ type: 'varchar', length: 16, nullable: true }) status: CandidateStatus | null;
  @Column({ type: 'varchar', length: 16, default: 'decouverte' }) stage: Stage;
  @Column({ type: 'boolean', default: false }) optOut: boolean;
  @Column({ type: 'boolean', default: false }) handoff: boolean;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}
