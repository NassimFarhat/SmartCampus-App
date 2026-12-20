import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai/ai.module';
import { FaqService } from './application/faq.service';
import { FaqRepository } from './domain/faq';
import { FaqOrmEntity } from './infrastructure/faq.orm-entity';
import { TypeOrmFaqRepository } from './infrastructure/typeorm-faq.repository';
import { FaqController } from './presentation/faq.controller';

@Module({
  imports: [TypeOrmModule.forFeature([FaqOrmEntity]), AiModule],
  controllers: [FaqController],
  providers: [FaqService, { provide: FaqRepository, useClass: TypeOrmFaqRepository }],
  exports: [FaqRepository],
})
export class FaqModule {}
