#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/048594bfa7019575585a0ac8a18cb5b33c57e849f6edc0f0ac48ae3d4d5a3402/contract';
import startContract from '../../snapshots/048594bfa7019575585a0ac8a18cb5b33c57e849f6edc0f0ac48ae3d4d5a3402/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/59b7b779eaab45a2fe2739ab75b5dc48d19ef3ebdae3aeb942ee4a7f6f8ef35c/contract';
import endContract from '../../snapshots/59b7b779eaab45a2fe2739ab75b5dc48d19ef3ebdae3aeb942ee4a7f6f8ef35c/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations(): Migration<Start, End>["operations"] {
    return [
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('isProtectedAdmin', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
