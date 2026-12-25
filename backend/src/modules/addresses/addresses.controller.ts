import { ApiCookieAuth } from '@nestjs/swagger';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { SessionUser } from '../auth/auth.types';
import { AddressesService } from './addresses.service';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';

@Controller('addresses') @ApiCookieAuth('bluebook_session') @UseGuards(AuthGuard)
export class AddressesController {
  constructor(private readonly addresses: AddressesService) {}
  @Get() list(@CurrentUser() user: SessionUser) { return this.addresses.list(user.id); }
  @Post() create(@CurrentUser() user: SessionUser, @Body() dto: CreateAddressDto) { return this.addresses.create(user.id, dto); }
  @Patch(':id') update(@CurrentUser() user: SessionUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateAddressDto) { return this.addresses.update(user.id, id, dto); }
  @Delete(':id') remove(@CurrentUser() user: SessionUser, @Param('id', ParseIntPipe) id: number) { return this.addresses.remove(user.id, id); }
  @Patch(':id/default') setDefault(@CurrentUser() user: SessionUser, @Param('id', ParseIntPipe) id: number) { return this.addresses.setDefault(user.id, id); }
}
