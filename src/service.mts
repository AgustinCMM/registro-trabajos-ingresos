import { compute } from '@prisma/composer-prisma-cloud';
import { dataContract, postgres } from '@prisma/composer-prisma-cloud/orm';
import nodeBuild from '@prisma/composer/node';
import type { Contract } from './prisma/contract.js';
import contractJson from './prisma/contract.json' with { type: 'json' };

/** The Prisma ORM contract, emitted from src/prisma/contract.prisma by `prisma contract emit`. */
export const orm = dataContract<Contract>(contractJson);

const app = compute({
  name: 'app',
  deps: { db: postgres(orm) },
  build: nodeBuild({
    module: import.meta.url,
    dir: '.',
    entry: './server.mjs',
    dependencies: 'external',
  }),
});

export default app;
