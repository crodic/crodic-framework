import {
  StringField,
  StringFieldOptional,
} from '../../../decorators/field.decorators';
import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, IsArray, IsString } from 'class-validator';

export class CreateAdminRoleReqDto {
  @StringField({ example: 'STAFF' })
  name!: string;

  @StringFieldOptional({ minLength: 0 })
  description?: string;

  @ApiProperty({
    type: [String],
    example: ['1', '2'],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  permissionIds!: string[];
}
