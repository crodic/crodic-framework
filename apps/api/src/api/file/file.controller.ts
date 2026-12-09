import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Optional,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  AllowedFilter,
  Paginated,
  QueryParams,
} from '../../common/query-builder';
import { AutoIncrementID } from '../../common/types/common.type';
import { CurrentUser } from '../../decorators/current-user.decorator';
import { ApiAuth, ApiPublic } from '../../decorators/http.decorators';
import {
  CheckPolicies,
  checkPolicy,
} from '../../decorators/policies.decorator';
import { FilesystemService } from '../../filesystem/filesystem.service';
import { AdminAuthGuard } from '../../guards/admin-auth.guard';
import { PoliciesGuard } from '../../guards/policies.guard';
import { ParseUploadSessionIdPipe } from '../../pipes/upload-session-id.pipe';
import { AppActions } from '../../utils/permissions.constant';
import {
  FILE_UPLOAD_CHUNK_SIZE,
  FILE_UPLOAD_SINGLE_MAX_SIZE,
  memoryStorageConfig,
} from './config/file.config';
import { UploadSingle } from './decorators/file.decorator';
import { BulkFileActionDto } from './dto/bulk-file-action.dto';
import {
  CompleteChunkUploadSessionDto,
  CreateChunkUploadSessionDto,
} from './dto/chunk-upload.dto';
import { FileResDto } from './dto/file.res.dto';
import {
  CreateFolderDto,
  FileFolderResDto,
  FileStorageStatsResDto,
  RenameFolderDto,
} from './dto/folder.dto';
import { SortableImageListResDto } from './dto/sortable-image.dto';
import { UpdateFileDto } from './dto/update-file.dto';
import { UploadSingleImageDto } from './dto/upload.dto';
import { FileChunkUploadService } from './file-chunk-upload.service';
import { FileFolderPolicy } from './file-folder.policy';
import { FileFolderService } from './file-folder.service';
import { FilePolicy } from './file.policy';
import { FileService } from './file.service';
import { SortableImageCacheService } from './sortable-image-cache.service';

@ApiTags('Files')
@Controller({ path: 'files', version: '1' })
@UseGuards(AdminAuthGuard, PoliciesGuard)
export class FileController {
  constructor(
    private readonly fileService: FileService,
    private readonly fileFolderService: FileFolderService,
    private readonly fileChunkUploadService: FileChunkUploadService,
    private readonly sortableImageCacheService: SortableImageCacheService,
    @Optional()
    private readonly storage?: FilesystemService,
  ) {}

  @Get('disks')
  @ApiAuth({ summary: 'Get configured storage disks' })
  @CheckPolicies(checkPolicy(FilePolicy, AppActions.Read))
  getDisks() {
    return this.storage?.getAvailableDisks() ?? [];
  }

  @Get('stats')
  @ApiAuth({
    type: FileStorageStatsResDto,
    summary: 'Get storage stats grouped by file category',
  })
  @CheckPolicies(checkPolicy(FilePolicy, AppActions.Read))
  getStats(@Query('folder') folder?: string) {
    return this.fileService.getStorageStats(folder);
  }

  @Get()
  @ApiAuth({
    type: FileResDto,
    summary: 'Get paginated files',
    isQueryBuilder: true,
    queryBuilderOptions: {
      sorts: [
        'id',
        'public_id',
        'original_name',
        'folder',
        'disk',
        'visibility',
        'mime',
        'size',
        'resource_type',
        'status',
        'createdAt',
        'updatedAt',
      ],
      defaultSort: '-createdAt',
      filters: [
        'public_id',
        'original_name',
        'folder',
        'disk',
        'visibility',
        'mime',
        'resource_type',
        'status',
        'is_starred',
        'createdAt',
        AllowedFilter.trashed(),
      ],
    },
  })
  @CheckPolicies(checkPolicy(FilePolicy, AppActions.Read))
  findAll(@Query() query: QueryParams): Promise<Paginated<FileResDto>> {
    return this.fileService.findAll(query);
  }

  @Get('folders')
  @ApiAuth({ type: FileFolderResDto, summary: 'Get file folders' })
  @CheckPolicies(checkPolicy(FileFolderPolicy, AppActions.Read))
  listFolders(): Promise<FileFolderResDto[]> {
    return this.fileFolderService.listFolders();
  }

  @Post('folders')
  @ApiAuth({ type: FileFolderResDto, summary: 'Create logical folder' })
  @CheckPolicies(checkPolicy(FileFolderPolicy, AppActions.Create))
  createFolder(@Body() dto: CreateFolderDto): Promise<FileFolderResDto> {
    return this.fileFolderService.createFolder(dto.folder, dto.color);
  }

  @Put('folders/:folder')
  @ApiAuth({ type: FileFolderResDto, summary: 'Rename folder' })
  @CheckPolicies(checkPolicy(FileFolderPolicy, AppActions.Update))
  renameFolder(
    @Param('folder') folder: string,
    @Body() dto: RenameFolderDto,
  ): Promise<FileFolderResDto> {
    return this.fileFolderService.renameFolder(folder, dto.folder, dto.color);
  }

  @Delete('folders/:folder')
  @ApiAuth({ summary: 'Delete empty logical folder' })
  @CheckPolicies(checkPolicy(FileFolderPolicy, AppActions.Delete))
  deleteFolder(
    @Param('folder') folder: string,
    @Query('deleteFiles') deleteFiles?: string,
  ): Promise<{ message: string }> {
    return this.fileFolderService.deleteFolder(folder, deleteFiles === 'true');
  }

  @Post('upload')
  @ApiOperation({
    summary: 'Upload file',
    description:
      'Single file upload (up to 15MB). For larger files, use chunk upload sessions.',
  })
  @UseInterceptors(
    FileInterceptor('file', {
      ...memoryStorageConfig,
      limits: { fileSize: FILE_UPLOAD_SINGLE_MAX_SIZE },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
        folder: {
          type: 'string',
          example: 'avatars',
        },
        visibility: {
          type: 'string',
          enum: ['public', 'private'],
          example: 'public',
        },
        disk: {
          type: 'string',
          enum: ['local', 'public', 's3', 's3-private'],
          example: 'public',
        },
      },
    },
  })
  @CheckPolicies(checkPolicy(FilePolicy, AppActions.Create))
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body('folder') folder?: string,
    @Body('disk') disk?: string,
    @Body('visibility') visibility?: 'public' | 'private',
    @Body('optimize') optimize?: boolean | string,
    @CurrentUser('id') adminId?: AutoIncrementID,
  ) {
    const isOptimize = optimize === true || optimize === 'true';
    return this.fileService.upload(
      file,
      folder,
      disk,
      visibility,
      adminId,
      isOptimize,
    );
  }

  @Post('uploads/sessions')
  @ApiAuth({ summary: 'Create chunk upload session' })
  @CheckPolicies(checkPolicy(FilePolicy, AppActions.Create))
  createUploadSession(@Body() dto: CreateChunkUploadSessionDto) {
    return this.fileChunkUploadService.createUploadSession(dto);
  }

  @Post('uploads/:sessionId/chunks')
  @ApiAuth({ summary: 'Upload file chunk' })
  @UseInterceptors(
    FileInterceptor('chunk', {
      ...memoryStorageConfig,
      limits: { fileSize: FILE_UPLOAD_CHUNK_SIZE },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        chunk: { type: 'string', format: 'binary' },
        index: { type: 'number', example: 0 },
      },
    },
  })
  @CheckPolicies(checkPolicy(FilePolicy, AppActions.Create))
  uploadChunk(
    @Param('sessionId', ParseUploadSessionIdPipe) sessionId: string,
    @UploadedFile() chunk: Express.Multer.File,
    @Body('index', ParseIntPipe) index: number,
  ) {
    return this.fileChunkUploadService.uploadChunk(sessionId, index, chunk);
  }

  @Post('uploads/:sessionId/complete')
  @ApiAuth({ type: FileResDto, summary: 'Complete chunk upload' })
  @CheckPolicies(checkPolicy(FilePolicy, AppActions.Create))
  completeUpload(
    @Param('sessionId', ParseUploadSessionIdPipe) sessionId: string,
    @Body() dto?: CompleteChunkUploadSessionDto,
    @CurrentUser('id') adminId?: AutoIncrementID,
  ): Promise<FileResDto> {
    return this.fileChunkUploadService.completeUploadSession(
      sessionId,
      adminId,
      dto,
    );
  }

  @Delete('uploads/:sessionId')
  @ApiAuth({ summary: 'Abort chunk upload' })
  @CheckPolicies(checkPolicy(FilePolicy, AppActions.Create))
  abortUpload(@Param('sessionId', ParseUploadSessionIdPipe) sessionId: string) {
    return this.fileChunkUploadService.abortUploadSession(sessionId);
  }

  @Get('sortable-images/:ownerKey')
  @ApiPublic({
    type: SortableImageListResDto,
    summary: 'Get cached sortable images',
    description:
      'Public endpoint for loading the cached image list in saved order.',
  })
  getSortableImages(
    @Param('ownerKey') ownerKey: string,
  ): Promise<SortableImageListResDto> {
    return this.sortableImageCacheService.findAll(ownerKey);
  }

  @CheckPolicies(checkPolicy(FilePolicy, AppActions.Create))
  @Post('sortable-images/:ownerKey')
  @ApiAuth({
    type: SortableImageListResDto,
    summary: 'Save cached sortable images',
    description:
      'Authenticated multipart/form-data endpoint. Send items as ordered JSON and append new image files to files in the same order as new items.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        items: {
          type: 'string',
          description:
            'Ordered JSON array. Existing item: {"type":"existing","id":"...","src":"..."}. New item: {"type":"new","tempId":"...","alt":"..."}.',
          example:
            '[{"type":"existing","id":"img_1","src":"https://example.com/image.png"},{"type":"new","tempId":"new-1","alt":"front.png"}]',
        },
        files: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
        coverIndex: {
          type: 'number',
          nullable: true,
          description:
            'Optional index of the image selected as cover after sorting.',
          example: 0,
        },
      },
    },
  })
  @UseInterceptors(
    FilesInterceptor('files', 20, {
      ...memoryStorageConfig,
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  saveSortableImages(
    @Param('ownerKey') ownerKey: string,
    @Body('items') items: string,
    @Body('coverIndex') coverIndex?: string,
    @UploadedFiles() files: Express.Multer.File[] = [],
  ) {
    return this.sortableImageCacheService.save(
      ownerKey,
      items,
      files,
      coverIndex,
    );
  }

  @Get(':publicId/temporary-url')
  @ApiAuth({ summary: 'Get temporary presigned access URL' })
  @CheckPolicies(
    checkPolicy(FilePolicy, AppActions.Read, {
      param: 'publicId',
      field: 'public_id',
    }),
  )
  getTemporaryUrl(
    @Param('publicId') publicId: string,
    @Query('expiresIn', new DefaultValuePipe(900), ParseIntPipe)
    expiresIn: number,
  ) {
    return this.fileService.getTemporaryUrl(publicId, expiresIn);
  }

  @Get(':publicId')
  @ApiAuth({ type: FileResDto, summary: 'Find file by publicId' })
  @CheckPolicies(
    checkPolicy(FilePolicy, AppActions.Read, {
      param: 'publicId',
      withDeleted: true,
      field: 'public_id',
    }),
  )
  findOne(@Param('publicId') publicId: string): Promise<FileResDto> {
    return this.fileService.findOne(publicId);
  }

  @Put(':publicId')
  @ApiAuth({ type: FileResDto, summary: 'Update file metadata' })
  @CheckPolicies(
    checkPolicy(FilePolicy, AppActions.Update, {
      param: 'publicId',
      withDeleted: true,
      field: 'public_id',
    }),
  )
  update(
    @Param('publicId') publicId: string,
    @Body() dto: UpdateFileDto,
    @CurrentUser('id') adminId?: AutoIncrementID,
  ): Promise<FileResDto> {
    return this.fileService.update(publicId, dto, adminId);
  }

  @Delete(':publicId')
  @ApiAuth({
    summary: 'Move file to trash',
    description: 'Soft delete file by publicId',
  })
  @CheckPolicies(
    checkPolicy(FilePolicy, AppActions.Delete, {
      param: 'publicId',
      field: 'public_id',
    }),
  )
  async delete(
    @Param('publicId') publicId: string,
    @CurrentUser('id') adminId?: AutoIncrementID,
  ) {
    return this.fileService.softDelete(publicId, adminId);
  }

  @Post(':publicId/restore')
  @ApiAuth({
    type: FileResDto,
    summary: 'Restore file from trash',
  })
  @CheckPolicies(
    checkPolicy(FilePolicy, AppActions.Update, {
      param: 'publicId',
      field: 'public_id',
      withDeleted: true,
    }),
  )
  async restore(
    @Param('publicId') publicId: string,
    @CurrentUser('id') adminId?: AutoIncrementID,
  ): Promise<FileResDto> {
    return this.fileService.restore(publicId, adminId);
  }

  @Delete(':publicId/permanent')
  @ApiAuth({
    summary: 'Permanently delete file',
    description: 'Permanently remove file record and physical storage',
  })
  @CheckPolicies(
    checkPolicy(FilePolicy, AppActions.Delete, {
      param: 'publicId',
      field: 'public_id',
      withDeleted: true,
    }),
  )
  async permanentDelete(@Param('publicId') publicId: string) {
    return this.fileService.permanentDelete(publicId);
  }

  @Post('bulk-delete')
  @ApiAuth({
    summary: 'Bulk move files to trash',
  })
  @CheckPolicies(
    checkPolicy(FilePolicy, AppActions.Delete, {
      bodyIds: 'public_ids',
      field: 'public_id',
    }),
  )
  async bulkDelete(
    @Body() dto: BulkFileActionDto,
    @CurrentUser('id') adminId?: AutoIncrementID,
  ) {
    return this.fileService.bulkSoftDelete(dto.public_ids, adminId);
  }

  @Post('bulk-restore')
  @ApiAuth({
    summary: 'Bulk restore files from trash',
  })
  @CheckPolicies(
    checkPolicy(FilePolicy, AppActions.Update, {
      bodyIds: 'public_ids',
      field: 'public_id',
      withDeleted: true,
    }),
  )
  async bulkRestore(
    @Body() dto: BulkFileActionDto,
    @CurrentUser('id') adminId?: AutoIncrementID,
  ) {
    return this.fileService.bulkRestore(dto.public_ids, adminId);
  }

  @Post('bulk-permanent-delete')
  @ApiAuth({
    summary: 'Bulk permanently delete files',
  })
  @CheckPolicies(
    checkPolicy(FilePolicy, AppActions.Delete, {
      bodyIds: 'public_ids',
      field: 'public_id',
      withDeleted: true,
    }),
  )
  async bulkPermanentDelete(@Body() dto: BulkFileActionDto) {
    return this.fileService.bulkPermanentDelete(dto.public_ids);
  }

  @Post('images/upload')
  @ApiOperation({
    summary:
      'This endpoint uploads an image. Support multiple sizes and thumbnails.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'File upload + options',
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        folder: { type: 'string', example: 'avatars' },
        sizes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', example: 'small' },
              width: { type: 'number', example: 200 },
            },
          },
        },
        generateThumbnail: { type: 'boolean', example: true },
        thumbnailWidth: { type: 'number', example: 250 },
      },
    },
  })
  @UploadSingle('file')
  @ApiResponse({ status: 201, description: 'Uploaded successfully' })
  @CheckPolicies(checkPolicy(FilePolicy, AppActions.Create))
  uploadSingle(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: UploadSingleImageDto,
  ) {
    let parsedSizes: any = undefined;
    if (body.sizes) {
      try {
        parsedSizes = JSON.parse(body.sizes);
      } catch {
        // Fallback to undefined if invalid JSON
      }
    }

    return this.fileService.uploadImage(file, {
      folder: body.folder,
      sizes: parsedSizes,
      generateThumbnail: body.generateThumbnail === 'true',
      thumbnailWidth: body.thumbnailWidth
        ? parseInt(body.thumbnailWidth, 10)
        : undefined,
    });
  }

  @Post('docs')
  @ApiOperation({ summary: 'Upload file sync' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'File upload + options',
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        folder: { type: 'string', example: 'avatars' },
      },
    },
  })
  @UploadSingle('file')
  @ApiResponse({ status: 201, description: 'Uploaded successfully' })
  @CheckPolicies(checkPolicy(FilePolicy, AppActions.Create))
  uploadFile(@UploadedFile() file: Express.Multer.File) {
    return this.fileService.uploadFile(file, {
      folder: 'docs',
      allowedMimeTypes: ['text/plain'],
      maxFileSize: 5 * 1024 * 1024,
    });
  }
}
