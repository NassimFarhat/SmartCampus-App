import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FormationsService } from './application/formations.service';
import { FormationRepository } from './domain/formation';
import { FeeOrmEntity, FormationOrmEntity } from './infrastructure/formation.orm-entity';
import { TypeOrmFormationRepository } from './infrastructure/typeorm-formation.repository';
import { FormationsController } from './presentation/formations.controller';

@Module({
  imports: [TypeOrmModule.forFeature([FormationOrmEntity, FeeOrmEntity])],
  controllers: [FormationsController],
  providers: [FormationsService, { provide: FormationRepository, useClass: TypeOrmFormationRepository }],
  exports: [FormationRepository],
})
export class FormationsModule {}
