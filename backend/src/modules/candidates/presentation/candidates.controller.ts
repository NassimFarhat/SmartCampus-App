import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../../../common/auth/decorators';
import { AuthUser, Role } from '../../../common/domain/role';
import { CandidatesService } from '../application/candidates.service';
import { AdminCandidateDto, CandidateFilterDto, ImportCandidatesDto, UpdateCandidateDto, UpdateMyProfileDto } from './candidate.dto';

@ApiTags('Candidats')
@ApiBearerAuth()
@Controller('api/candidates')
export class CandidatesController {
  constructor(private readonly candidates: CandidatesService) {}

  @Roles(Role.Candidate) @Get('me')
  me(@CurrentUser() user: AuthUser) { return this.candidates.forUser(user.id, user.fullName, user.email); }

  @Roles(Role.Candidate) @Patch('me')
  updateMe(@CurrentUser() user: AuthUser, @Body() body: UpdateMyProfileDto) {
    return this.candidates.updateForUser(user.id, user.fullName, user.email, body);
  }

  @Roles(Role.Admin) @Get()
  list(@Query() query: CandidateFilterDto) {
    const { page, size, ...filter } = query;
    return this.candidates.list(filter, { page, size });
  }

  @Roles(Role.Admin) @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) { return this.candidates.get(id); }

  @Roles(Role.Admin) @Post()
  create(@Body() body: AdminCandidateDto) { return this.candidates.create(body); }

  @Roles(Role.Admin) @Post('import')
  import(@Body() body: ImportCandidatesDto) { return this.candidates.importMany(body.candidates); }

  @Roles(Role.Admin) @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateCandidateDto) { return this.candidates.update(id, body); }

  @Roles(Role.Admin) @HttpCode(204) @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) { return this.candidates.remove(id); }
}
