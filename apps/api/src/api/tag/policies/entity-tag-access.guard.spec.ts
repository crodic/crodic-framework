import {
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { EPostStatus } from '../../post/constants/post.constant';
import { ETaggableEntityType } from '../constants/tag.constant';
import {
  EntityTagAccessGuard,
  RequireEntityTagOwner,
} from './entity-tag-access.guard';

class Routes {
  read() {}
  @RequireEntityTagOwner()
  govern() {}
}

describe('EntityTagAccessGuard', () => {
  const findOneBy = jest.fn();
  const source = {
    getRepository: jest.fn(() => ({ findOneBy })),
  } as unknown as DataSource;
  const guard = new EntityTagAccessGuard(source);
  const context = (govern = false, userId?: string) =>
    ({
      getHandler: () =>
        govern ? Routes.prototype.govern : Routes.prototype.read,
      switchToHttp: () => ({
        getRequest: () => ({
          params: { entityType: ETaggableEntityType.POST, entityId: '1' },
          authorizationActor: userId
            ? { type: 'user', user: { id: userId } }
            : undefined,
        }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => jest.clearAllMocks());

  it('does not expose tags of a private post to another member or an anonymous caller', async () => {
    findOneBy.mockResolvedValue({
      id: '1',
      authorId: '10',
      isPublic: false,
      status: EPostStatus.PUBLISHED,
    });
    await expect(guard.canActivate(context(false, '20'))).rejects.toThrow(
      NotFoundException,
    );
    await expect(guard.canActivate(context())).rejects.toThrow(
      NotFoundException,
    );
  });

  it('allows collaborative tagging of a public post', async () => {
    findOneBy.mockResolvedValue({
      id: '1',
      authorId: '10',
      isPublic: true,
      status: EPostStatus.PUBLISHED,
    });
    await expect(guard.canActivate(context(false, '20'))).resolves.toBe(true);
  });

  it('checks the actual author before allowing tag governance, even when no tag config exists', async () => {
    findOneBy.mockResolvedValue({
      id: '1',
      authorId: '10',
      isPublic: true,
      status: EPostStatus.PUBLISHED,
    });
    await expect(guard.canActivate(context(true, '20'))).rejects.toThrow(
      ForbiddenException,
    );
    await expect(guard.canActivate(context(true, '10'))).resolves.toBe(true);
  });

  it('rejects references to missing resources', async () => {
    findOneBy.mockResolvedValue(null);
    await expect(guard.canActivate(context(false, '10'))).rejects.toThrow(
      NotFoundException,
    );
  });
});
