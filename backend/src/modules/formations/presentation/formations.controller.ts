import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public, Roles } from '../../../common/auth/decorators';
import { Role } from '../../../common/domain/role';
import { FormationsService } from '../application/formations.service';
import { CreateFeeDto, CreateFormationDto, FormationFilterDto, UpdateFeeDto, UpdateFormationDto } from './formation.dto';

@ApiTags('Formations et frais')
@Controller('api/formations')
export class FormationsController {
  constructor(private readonly formations: FormationsService) {}

  /** Public : lu par le front et par le service IA (corrections de l'admin, toutes les 60 s). */
  @Public()
  @ApiOperation({ summary: 'Formations et leurs frais (contrat lu par le service IA)' })
  @Get()
  list(@Query() filter: FormationFilterDto) { return this.formations.list(filter); }

  @Public()
  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) { return this.formations.get(id); }

  @ApiBearerAuth() @Roles(Role.Admin)
  @Post()
  create(@Body() body: CreateFormationDto) { return this.formations.create(body); }

  @ApiBearerAuth() @Roles(Role.Admin)
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateFormationDto) { return this.formations.update(id, body); }

  @ApiBearerAuth() @Roles(Role.Admin)
  @HttpCode(204) @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) { return this.formations.remove(id); }

  @ApiBearerAuth() @Roles(Role.Admin)
  @Post(':id/fees')
  addFee(@Param('id', ParseUUIDPipe) id: string, @Body() body: CreateFeeDto) { return this.formations.addFee(id, body); }

  @ApiBearerAuth() @Roles(Role.Admin)
  @Patch(':id/fees/:feeId')
  updateFee(@Param('id', ParseUUIDPipe) id: string, @Param('feeId', ParseUUIDPipe) feeId: string, @Body() body: UpdateFeeDto) {
    return this.formations.updateFee(id, feeId, body);
  }

  @ApiBearerAuth() @Roles(Role.Admin)
  @HttpCode(204) @Delete(':id/fees/:feeId')
  removeFee(@Param('id', ParseUUIDPipe) id: string, @Param('feeId', ParseUUIDPipe) feeId: string) {
    return this.formations.removeFee(id, feeId);
  }
}
