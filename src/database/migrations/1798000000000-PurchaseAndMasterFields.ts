import { MigrationInterface, QueryRunner } from 'typeorm';

/** Site GSTIN + billing address (PO print), PO item remarks, vehicle active flag, longer lookup values (general terms). */
export class PurchaseAndMasterFields1798000000000 implements MigrationInterface {
  name = 'PurchaseAndMasterFields1798000000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "site" ADD "gstin" character varying(15)`);
    await q.query(`ALTER TABLE "site" ADD "billing_address" text`);
    await q.query(`ALTER TABLE "purchase_order_item" ADD "remarks" text`);
    await q.query(`ALTER TABLE "vehicle" ADD "is_active" boolean NOT NULL DEFAULT true`);
    await q.query(`ALTER TABLE "lookup" ALTER COLUMN "value" TYPE character varying(1000)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "lookup" ALTER COLUMN "value" TYPE character varying(200)`);
    await q.query(`ALTER TABLE "vehicle" DROP COLUMN "is_active"`);
    await q.query(`ALTER TABLE "purchase_order_item" DROP COLUMN "remarks"`);
    await q.query(`ALTER TABLE "site" DROP COLUMN "billing_address"`);
    await q.query(`ALTER TABLE "site" DROP COLUMN "gstin"`);
  }
}
