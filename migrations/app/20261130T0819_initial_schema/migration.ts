#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0d7cd71f895ed32ee6624bd427f3ac044812722a39da39601ae0192adc8728e4/contract';
import endContract from '../../snapshots/0d7cd71f895ed32ee6624bd427f3ac044812722a39da39601ae0192adc8728e4/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'Ingreso',
        columns: [
          col('concepto', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('fecha', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('monto', 'numeric(12,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 12, scale: 2 } },
          }),
          col('trabajoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Trabajo',
        columns: [
          col('cliente', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('creadoEl', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fecha', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('titulo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Ingreso',
        index: 'Ingreso_trabajoId_idx_ca14e561',
        columns: ['trabajoId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Ingreso',
        foreignKey: {
          name: 'Ingreso_trabajoId_fkey',
          columns: ['trabajoId'],
          references: { schema: 'public', table: 'Trabajo', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
