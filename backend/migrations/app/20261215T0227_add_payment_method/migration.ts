#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/563457a85b878ee07b0e876c34ec533ec78ef540503793a9055d7106247f2f1b/contract';
import endContract from '../../snapshots/563457a85b878ee07b0e876c34ec533ec78ef540503793a9055d7106247f2f1b/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/dc7bd12eb1891cf14487507f54f3f3edabb586b6fe0898e25f303eb6d4bff069/contract';
import startContract from '../../snapshots/dc7bd12eb1891cf14487507f54f3f3edabb586b6fe0898e25f303eb6d4bff069/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations(): Migration<Start, End>["operations"] {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Payment',
        column: col('method', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Payment',
        constraint: 'Payment_method_check_5587eb50',
        expression: sql`"method" IN ('CASH', 'TRANSFER')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
