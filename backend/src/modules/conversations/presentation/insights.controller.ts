import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Roles } from '../../../common/auth/decorators';
import { Role } from '../../../common/domain/role';
import { InsightsService } from '../application/insights.service';

class UnansweredQueryDto {
  @ApiPropertyOptional({ default: 100 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500) limit = 100;
}

class GapsDto {
  @ApiPropertyOptional({ description: 'Nombre de groupes (automatique si absent)' })
  @IsOptional() @IsInt() @Min(1) @Max(12) k?: number;
}

@ApiTags('Lacunes de la base')
@ApiBearerAuth()
@Roles(Role.Admin)
@Controller('api/admin/insights')
export class InsightsController {
  constructor(private readonly insights: InsightsService) {}

  @Get('unanswered')
  unanswered(@Query() query: UnansweredQueryDto) { return this.insights.unanswered(query.limit); }

  @HttpCode(200) @Post('gaps')
  gaps(@Body() body: GapsDto) { return this.insights.gaps(body.k); }
}
