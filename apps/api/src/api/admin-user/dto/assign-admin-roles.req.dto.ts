import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsString } from 'class-validator';
import { AutoIncrementID } from '../../../common/types/common.type';

export class AssignAdminRolesReqDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsString({ each: true })
  roleIds!: AutoIncrementID[];
}

export class DelegateAdminRolesReqDto {
  @ApiProperty({
    type: [String],
    description:
      'Roles this admin may assign or revoke. Empty revokes all delegation.',
  })
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  roleIds!: AutoIncrementID[];
}
