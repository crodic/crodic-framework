import { instanceToPlain, plainToInstance } from 'class-transformer';
import { AdminUserResDto } from './admin-user.res.dto';

describe('admin capability serialization', () => {
  it('preserves every capability through the listing whitelist and response serializer', () => {
    const capabilities = {
      update: true,
      delete: false,
      assignRoles: true,
      delegateRoles: false,
    };
    const dto = plainToInstance(
      AdminUserResDto,
      { id: '1', capabilities },
      { excludeExtraneousValues: true },
    );
    expect(instanceToPlain(dto).capabilities).toEqual(capabilities);
  });
});
