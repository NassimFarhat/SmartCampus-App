import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';
import { CandidateOrmEntity } from '../../candidates/infrastructure/candidate.orm-entity';
import { CampaignChannel, CampaignLang, CampaignPhase, CampaignStatus, MessageStatus } from '../domain/campaign';

@Entity('app_campaigns')
export class CampaignOrmEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'varchar', length: 120 }) name: string;
  @Column({ type: 'varchar', length: 16 }) channel: CampaignChannel;
  @Column({ type: 'varchar', length: 8 }) lang: CampaignLang;
  @Column({ type: 'varchar', length: 16 }) phase: CampaignPhase;
  @Column({ type: 'varchar', length: 16, default: 'draft' }) status: CampaignStatus;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}

@Entity('app_campaign_messages')
@Unique(['campaignId', 'candidateId'])
export class CampaignMessageOrmEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) campaignId: string;
  @Column({ type: 'uuid' }) candidateId: string;
  @ManyToOne(() => CandidateOrmEntity, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'candidateId' }) candidate?: CandidateOrmEntity;
  @Column({ type: 'text', nullable: true }) content: string | null;
  @Column({ type: 'varchar', length: 16, default: 'pending' }) status: MessageStatus;
  @Column({ type: 'text', nullable: true }) error: string | null;
  @Column({ type: 'timestamptz', nullable: true }) sentAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
