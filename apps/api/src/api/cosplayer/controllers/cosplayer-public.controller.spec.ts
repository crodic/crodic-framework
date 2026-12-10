import { Test, TestingModule } from '@nestjs/testing';
import { AutoIncrementID } from '../../../common/types/common.type';
import { PoliciesGuard } from '../../../guards/policies.guard';
import { UserAuthGuard } from '../../../guards/user-auth.guard';
import { CosplayerService } from '../services/cosplayer.service';
import { CosplayerPublicController } from './cosplayer-public.controller';

const id = (val: string) => val as unknown as AutoIncrementID;

describe('CosplayerPublicController', () => {
  let controller: CosplayerPublicController;
  let service: Partial<Record<keyof CosplayerService, jest.Mock>>;

  beforeEach(async () => {
    service = {
      getSuggested: jest.fn().mockResolvedValue([]),
      findAll: jest.fn().mockResolvedValue({ data: [], meta: {} }),
      findBySlugOrHandle: jest.fn().mockResolvedValue({
        id: id('1'),
        slug: 'kiriko-cos',
        displayName: 'KIRIKO',
        characters: [{ id: id('20'), characterName: 'Raiden Shogun' }],
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CosplayerPublicController],
      providers: [{ provide: CosplayerService, useValue: service }],
    })
      .overrideGuard(UserAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PoliciesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<CosplayerPublicController>(
      CosplayerPublicController,
    );
  });

  it('findAll delegates to service', async () => {
    await controller.findAll({});
    expect(service.findAll).toHaveBeenCalledWith({}, undefined);
  });

  it('passes the authenticated user to the directory self-exclusion filter', async () => {
    const query = { filter: { excludeSelf: 'true' } };
    await controller.findAll(query, id('1'));
    expect(service.findAll).toHaveBeenCalledWith(query, id('1'));
  });

  it('only includes work previews when explicitly requested', async () => {
    await controller.getSuggested(id('1'), 4);
    expect(service.getSuggested).toHaveBeenLastCalledWith(id('1'), 4, false);
    await controller.getSuggested(id('1'), 4, 'true');
    expect(service.getSuggested).toHaveBeenLastCalledWith(id('1'), 4, true);
  });

  it('findBySlug delegates to service', async () => {
    const res = await controller.findBySlug('kiriko-cos');
    expect(res.slug).toBe('kiriko-cos');
    expect(service.findBySlugOrHandle).toHaveBeenCalledWith('kiriko-cos');
  });

  it('getCharacters returns characters', async () => {
    const res = await controller.getCharacters('kiriko-cos');
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe(id('20'));
  });
});
