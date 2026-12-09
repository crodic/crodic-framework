import { GUARDS_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { IS_PUBLIC, SKIP_POLICIES } from '../../common/constants/app.constant';
import {
  CHECK_ANY_POLICIES_KEY,
  CHECK_POLICIES_KEY,
} from '../../decorators/policies.decorator';

function controllers(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return controllers(path);
    return entry.name.endsWith('.controller.ts') ? [path] : [];
  });
}

// Detect omissions through runtime decorator metadata for every controller.
describe('API route authorization coverage', () => {
  for (const file of controllers(join(__dirname, '../..'))) {
    const exported = require(file) as Record<string, Function>;
    for (const controller of Object.values(exported)) {
      if (typeof controller !== 'function' || !controller.prototype) continue;
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        const handler = controller.prototype[name];
        if (
          typeof handler !== 'function' ||
          Reflect.getMetadata(METHOD_METADATA, handler) === undefined
        )
          continue;
        it(`${controller.name}.${name} declares its authorization boundary`, () => {
          if (
            Reflect.getMetadata(IS_PUBLIC, handler) ||
            Reflect.getMetadata(IS_PUBLIC, controller)
          )
            return;
          const guards = [
            ...(Reflect.getMetadata(GUARDS_METADATA, controller) ?? []),
            ...(Reflect.getMetadata(GUARDS_METADATA, handler) ?? []),
          ].map((guard) => guard.name);
          if (guards.includes('FileStorageAccessGuard')) return;
          expect(
            guards.some(
              (guard) =>
                guard === 'UserAuthGuard' || guard === 'AdminAuthGuard',
            ),
          ).toBe(true);
          expect(guards).toContain('PoliciesGuard');
          const declarations = [
            CHECK_POLICIES_KEY,
            CHECK_ANY_POLICIES_KEY,
            SKIP_POLICIES,
          ].filter(
            (key) =>
              Reflect.getMetadata(key, handler) !== undefined ||
              Reflect.getMetadata(key, controller) !== undefined,
          );
          expect(declarations).toHaveLength(1);
        });
      }
    }
  }
});
