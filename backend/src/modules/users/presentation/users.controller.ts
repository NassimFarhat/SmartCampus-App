import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { CurrentUser, Roles } from '../../../common/auth/decorators';
import { AuthUser, Role } from '../../../common/domain/role';
import { PageQueryDto } from '../../../common/presentation/page-query.dto';
import { UsersService } from '../application/users.service';

class ChangeRoleDto {
  @ApiProperty({ enum: Role }) @IsEnum(Role) role: Role;
}

@ApiTags('Comptes')
@ApiBearerAuth()
@Roles(Role.Admin)
@Controller('api/users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Query() query: PageQueryDto) { return this.users.list(query); }

  @Patch(':id/role')
  changeRole(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: ChangeRoleDto) {
    return this.users.changeRole(actor, id, body.role);
  }
}
