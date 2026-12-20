import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { UserOrmEntity } from '../../users/infrastructure/user.orm-entity';
import { ConversationStatus, MessageMeta, MessageRole } from '../domain/conversation';

@Entity('app_conversations')
export class ConversationOrmEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid', nullable: true }) userId: string | null;
  @ManyToOne(() => UserOrmEntity, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId' }) user?: UserOrmEntity;
  @Column({ type: 'uuid', nullable: true }) candidateId: string | null;
  @Column({ type: 'varchar', length: 200 }) title: string;
  @Column({ type: 'varchar', length: 16, default: 'web' }) channel: string;
  @Column({ type: 'varchar', length: 16, default: 'open' }) status: ConversationStatus;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @Column({ type: 'timestamptz', default: () => 'now()' }) lastMessageAt: Date;
}

@Entity('app_messages')
@Index(['conversationId', 'createdAt'])
export class MessageOrmEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) conversationId: string;
  @Column({ type: 'varchar', length: 16 }) role: MessageRole;
  @Column({ type: 'text' }) content: string;
  @Column({ type: 'jsonb', default: () => "'{}'" }) meta: MessageMeta;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
