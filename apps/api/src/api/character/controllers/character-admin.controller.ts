import { AllowedFilter, QueryParams } from '../../../common/query-builder';
import { AutoIncrementID } from '../../../common/types/common.type';
import { ApiAuth } from '../../../decorators/http.decorators';
import { AdminAuthGuard } from '../../../guards/admin-auth.guard';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CharacterDetailResDto,
  CharacterSummaryResDto,
  CreateCharacterReqDto,
  UpdateCharacterReqDto,
} from '../dto/character.dto';
import { CharacterService } from '../services/character.service';

@ApiTags('Characters (Admin)')
@UseGuards(AdminAuthGuard)
@Controller({
  path: 'admin/characters',
  version: '1',
})
export class CharacterAdminController {
  constructor(private readonly characterService: CharacterService) {}

  @Get()
  @ApiAuth({
    type: CharacterSummaryResDto,
    summary: 'Admin: List all characters',
    isQueryBuilder: true,
    queryBuilderOptions: {
      filters: [
        'name',
        'slug',
        'search',
        AllowedFilter.exact('seriesId'),
        AllowedFilter.exact('safetyRating'),
        AllowedFilter.exact('isOfficial'),
        AllowedFilter.exact('status'),
      ],
      sorts: [
        'name',
        'postsCount',
        'cosplayersCount',
        'createdAt',
        'updatedAt',
      ],
      defaultSort: '-postsCount',
    },
  })
  findAll(@Query() query: QueryParams, @Query('locale') locale?: string) {
    return this.characterService.findAll(query, locale || 'en', false);
  }

  @Get(':id')
  @ApiAuth({
    type: CharacterDetailResDto,
    summary: 'Admin: Get character by ID',
  })
  findOne(@Param('id') id: AutoIncrementID, @Query('locale') locale?: string) {
    return this.characterService.findById(id, locale || 'en');
  }

  @Post()
  @ApiAuth({
    type: CharacterDetailResDto,
    summary: 'Admin: Create a new character',
  })
  create(@Body() dto: CreateCharacterReqDto, @Query('locale') locale?: string) {
    return this.characterService.create(dto, locale || 'en');
  }

  @Put(':id')
  @ApiAuth({
    type: CharacterDetailResDto,
    summary: 'Admin: Update a character',
  })
  update(
    @Param('id') id: AutoIncrementID,
    @Body() dto: UpdateCharacterReqDto,
    @Query('locale') locale?: string,
  ) {
    return this.characterService.update(id, dto, locale || 'en');
  }

  @Post(':id/merge')
  @ApiAuth({
    summary: 'Admin: Merge a duplicate character into a target character',
  })
  merge(
    @Param('id') id: AutoIncrementID,
    @Body('targetId') targetId: AutoIncrementID,
  ) {
    return this.characterService.merge(id, targetId);
  }

  @Delete(':id')
  @ApiAuth({
    summary: 'Admin: Soft delete a character',
  })
  remove(@Param('id') id: AutoIncrementID) {
    return this.characterService.remove(id);
  }
}
