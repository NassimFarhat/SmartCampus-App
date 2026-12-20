import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CandidateEventsListener } from './application/candidate-events.listener';
import { CandidatesService } from './application/candidates.service';
import { CandidateRepository } from './domain/candidate';
import { CandidateOrmEntity } from './infrastructure/candidate.orm-entity';
import { TypeOrmCandidateRepository } from './infrastructure/typeorm-candidate.repository';
import { CandidatesController } from './presentation/candidates.controller';

@Module({
  imports: [TypeOrmModule.forFeature([CandidateOrmEntity])],
  controllers: [CandidatesController],
  providers: [CandidatesService, CandidateEventsListener, { provide: CandidateRepository, useClass: TypeOrmCandidateRepository }],
  exports: [CandidatesService, CandidateRepository],
})
export class CandidatesModule {}
