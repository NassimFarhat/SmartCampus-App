import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/auth/decorators';
import { Role } from '../../common/domain/role';
import { StatsService } from './stats.service';

@ApiTags('Tableau de bord')
@ApiBearerAuth()
@Roles(Role.Admin)
@Controller('api/stats')
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get()
  overview() { return this.stats.overview(); }
}
