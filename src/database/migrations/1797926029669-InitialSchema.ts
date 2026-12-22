import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1797926029669 implements MigrationInterface {
    name = 'InitialSchema1797926029669'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "site" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "name" character varying(120) NOT NULL,
                "state" character varying(60),
                "state_code" character varying(2),
                "contact_person" character varying(120),
                "contact_no" character varying(40),
                "address" text,
                "is_active" boolean NOT NULL DEFAULT true,
                CONSTRAINT "PK_635c0eeabda8862d5b0237b42b4" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_9669a09fcc0eb6d2794a658f64" ON "site" ("name")
        `);
        await queryRunner.query(`
            CREATE TYPE "public"."app_user_role_enum" AS ENUM('ADMIN', 'USER', 'PURCHASER', 'VIEWER')
        `);
        await queryRunner.query(`
            CREATE TABLE "app_user" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "username" character varying(60) NOT NULL,
                "password_hash" character varying(120) NOT NULL,
                "role" "public"."app_user_role_enum" NOT NULL DEFAULT 'USER',
                "site_id" integer,
                "valid_upto" date,
                "is_active" boolean NOT NULL DEFAULT true,
                "last_login_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "PK_22a5c4a3d9b2fb8e4e73fc4ada1" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_c480e576dd71729addbc2d51b6" ON "app_user" ("username")
        `);
        await queryRunner.query(`
            CREATE TABLE "item" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "code" character varying(40) NOT NULL,
                "description" character varying(300) NOT NULL,
                "unit" character varying(20) NOT NULL,
                "unit1" character varying(20),
                "conversion1" numeric(14, 4),
                "conversion2" numeric(14, 4),
                "gst_rate" numeric(6, 2) NOT NULL DEFAULT '0',
                "hsn_code" character varying(20),
                "material_head" character varying(80),
                "is_active" boolean NOT NULL DEFAULT true,
                CONSTRAINT "PK_d3c0c71f23e7adcf952a1d13423" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_ee4429a8fe2b5758456617e1ef" ON "item" ("code")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_a4c8d1824f657ffafb157c265c" ON "item" ("description")
        `);
        await queryRunner.query(`
            CREATE TYPE "public"."supplier_type_enum" AS ENUM('SUPPLIER', 'CASH', 'SITE', 'RENTAL')
        `);
        await queryRunner.query(`
            CREATE TABLE "supplier" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "name" character varying(200) NOT NULL,
                "type" "public"."supplier_type_enum" NOT NULL DEFAULT 'SUPPLIER',
                "gstin" character varying(15),
                "address" text,
                "state" character varying(60),
                "state_code" character varying(2),
                "contact_person" character varying(120),
                "contact_no" character varying(40),
                "mobile_no" character varying(40),
                "email" character varying(120),
                "is_active" boolean NOT NULL DEFAULT true,
                CONSTRAINT "PK_2bc0d2cab6276144d2ff98a2828" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_05290e39dd1ef4fbbcfe329f7b" ON "supplier" ("name")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_33ea70a921ed1fede6d68051ff" ON "supplier" ("gstin")
        `);
        await queryRunner.query(`
            CREATE TABLE "lookup" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "category" character varying(40) NOT NULL,
                "value" character varying(200) NOT NULL,
                "site_id" integer NOT NULL DEFAULT '0',
                "sort_order" integer NOT NULL DEFAULT '0',
                "is_active" boolean NOT NULL DEFAULT true,
                CONSTRAINT "PK_833198839cfe88ebbad07e5aca6" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_c978166c10408f70da68ef59b8" ON "lookup" ("category", "site_id", "value")
        `);
        await queryRunner.query(`
            CREATE TABLE "contractor" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "site_id" integer NOT NULL,
                "code" character varying(40),
                "name" character varying(200) NOT NULL,
                "address" text,
                "gstin_or_pan" character varying(20),
                "owner_name" character varying(120),
                "owner_contact_no" character varying(40),
                "authorised_person" character varying(120),
                "authorised_person_contact_no" character varying(40),
                "email" character varying(120),
                "is_active" boolean NOT NULL DEFAULT true,
                CONSTRAINT "PK_27a7037ba4d95c429e611cef10e" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_4086f821d8ea5ac248514e1b78" ON "contractor" ("site_id", "name")
        `);
        await queryRunner.query(`
            CREATE TABLE "staff" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "site_id" integer NOT NULL,
                "name" character varying(120) NOT NULL,
                "designation" character varying(80),
                "scope_of_work" character varying(200),
                "is_active" boolean NOT NULL DEFAULT true,
                CONSTRAINT "PK_e4ee98bb552756c180aec1e854a" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_88a2360e73d8612f09e6948118" ON "staff" ("site_id", "name")
        `);
        await queryRunner.query(`
            CREATE TABLE "vehicle" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "site_id" integer NOT NULL,
                "vehicle_no" character varying(40) NOT NULL,
                "machine_type" character varying(80),
                "owner" character varying(120),
                "rental_or_own" character varying(20),
                "date_in" date,
                "date_out" date,
                "remarks" text,
                CONSTRAINT "PK_187fa17ba39d367e5604b3d1ec9" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_8a3c28d1f8f64685428d8607bb" ON "vehicle" ("site_id", "vehicle_no")
        `);
        await queryRunner.query(`
            CREATE TABLE "receipt" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "site_id" integer NOT NULL,
                "rv_no" integer NOT NULL,
                "date" date NOT NULL,
                "gate_entry_no" character varying(40),
                "supplier_id" integer,
                "supplier_name" character varying(200) NOT NULL,
                "supplier_gstin" character varying(15),
                "receipt_type" character varying(20) NOT NULL DEFAULT 'PURCHASE',
                "gst_type" character varying(10) NOT NULL DEFAULT 'IGST',
                "challan_no" character varying(60),
                "challan_date" date,
                "invoice_no" character varying(60),
                "invoice_date" date,
                "po_no" character varying(60),
                "weigh_slip_no" character varying(40),
                "transportation_mode" character varying(40),
                "vehicle_no" character varying(20),
                "gross_weight" numeric(14, 3) NOT NULL DEFAULT '0',
                "vehicle_in_date" date,
                "tare_weight" numeric(14, 3) NOT NULL DEFAULT '0',
                "tare_weight_date" date,
                "moisture_deduction" numeric(14, 3) NOT NULL DEFAULT '0',
                "net_receipt_weight" numeric(14, 3) NOT NULL DEFAULT '0',
                "vehicle_time_in" character varying(10),
                "vehicle_time_out" character varying(10),
                "eway_bill_no" character varying(40),
                "operator_name" character varying(120),
                "remarks" text,
                "tcs_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "gross_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "created_by" character varying(60),
                "updated_by" character varying(60),
                CONSTRAINT "PK_b4b9ec7d164235fbba023da9832" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_931a4083ae82b48496be47646f" ON "receipt" (
                "site_id",
                "supplier_name",
                "invoice_no",
                "challan_no"
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_1cfa91dbeea18c6f555c4493c2" ON "receipt" ("site_id", "rv_no")
        `);
        await queryRunner.query(`
            CREATE TABLE "receipt_line" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "receipt_id" integer NOT NULL,
                "line_no" integer NOT NULL,
                "item_id" integer,
                "item_code" character varying(40) NOT NULL,
                "item_description" character varying(300) NOT NULL,
                "hsn_code" character varying(20),
                "make" character varying(80),
                "size" character varying(80),
                "unit" character varying(20) NOT NULL,
                "invoice_qty" numeric(14, 3) NOT NULL DEFAULT '0',
                "accepted_qty" numeric(14, 3) NOT NULL DEFAULT '0',
                "stock_qty" numeric(14, 3) NOT NULL DEFAULT '0',
                "tolerance_pct" numeric(6, 2) NOT NULL DEFAULT '0',
                "rate" numeric(14, 4) NOT NULL DEFAULT '0',
                "discount_pct" numeric(6, 2) NOT NULL DEFAULT '0',
                "amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "cgst_rate" numeric(6, 2) NOT NULL DEFAULT '0',
                "cgst_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "sgst_rate" numeric(6, 2) NOT NULL DEFAULT '0',
                "sgst_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "igst_rate" numeric(6, 2) NOT NULL DEFAULT '0',
                "igst_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "line_total" numeric(14, 2) NOT NULL DEFAULT '0',
                "material_head" character varying(80),
                CONSTRAINT "PK_a3268abea941f004250ff3135de" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_fb384a76b5fb7e69e8a2da050b" ON "receipt_line" ("item_code")
        `);
        await queryRunner.query(`
            CREATE TABLE "material_out" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "site_id" integer NOT NULL,
                "mon_no" integer NOT NULL,
                "date" date NOT NULL,
                "gate_pass_no" character varying(40),
                "party_name" character varying(200) NOT NULL,
                "party_gstin" character varying(15),
                "out_type" character varying(20) NOT NULL DEFAULT 'RETURN',
                "gst_type" character varying(10) NOT NULL DEFAULT 'IGST',
                "challan_no" character varying(60),
                "challan_date" date,
                "invoice_no" character varying(60),
                "invoice_date" date,
                "weigh_slip_no" character varying(40),
                "transportation_mode" character varying(40),
                "transporter_name" character varying(120),
                "transporter_gstin" character varying(15),
                "lr_gr_no" character varying(40),
                "lr_gr_date" date,
                "vehicle_no" character varying(20),
                "gross_weight" numeric(14, 3) NOT NULL DEFAULT '0',
                "tare_weight" numeric(14, 3) NOT NULL DEFAULT '0',
                "net_weight" numeric(14, 3) NOT NULL DEFAULT '0',
                "eway_bill_no" character varying(40),
                "operator_name" character varying(120),
                "remarks" text,
                "total_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "created_by" character varying(60),
                CONSTRAINT "PK_a0496a8ba10c512d7b451599b46" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_2d31314d1e9dd19515fde89fa1" ON "material_out" ("site_id", "mon_no")
        `);
        await queryRunner.query(`
            CREATE TABLE "material_out_line" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "material_out_id" integer NOT NULL,
                "line_no" integer NOT NULL,
                "item_id" integer,
                "item_code" character varying(40) NOT NULL,
                "item_description" character varying(300) NOT NULL,
                "hsn_code" character varying(20),
                "make" character varying(80),
                "size" character varying(80),
                "unit" character varying(20) NOT NULL,
                "qty" numeric(14, 3) NOT NULL DEFAULT '0',
                "stock_qty" numeric(14, 3) NOT NULL DEFAULT '0',
                "rate" numeric(14, 4) NOT NULL DEFAULT '0',
                "discount_pct" numeric(6, 2) NOT NULL DEFAULT '0',
                "amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "cgst_rate" numeric(6, 2) NOT NULL DEFAULT '0',
                "cgst_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "sgst_rate" numeric(6, 2) NOT NULL DEFAULT '0',
                "sgst_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "igst_rate" numeric(6, 2) NOT NULL DEFAULT '0',
                "igst_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "line_total" numeric(14, 2) NOT NULL DEFAULT '0',
                "material_head" character varying(80),
                CONSTRAINT "PK_88d11e8a12de3c1f721d2a6e321" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_c4d170300d57382565585e6bca" ON "material_out_line" ("item_code")
        `);
        await queryRunner.query(`
            CREATE TABLE "issue" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "site_id" integer NOT NULL,
                "slip_no" integer NOT NULL,
                "date" date NOT NULL,
                "location" character varying(120),
                "tower_name" character varying(80),
                "area" character varying(80),
                "issue_type" character varying(40) NOT NULL,
                "requested_by" character varying(120),
                "contractor_name" character varying(200),
                "receiver_name" character varying(120),
                "vehicle_machine_no" character varying(40),
                "remarks" text,
                "created_by" character varying(60),
                CONSTRAINT "PK_f80e086c249b9f3f3ff2fd321b7" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_fc088f0b7779ec8263060fdb72" ON "issue" ("site_id", "slip_no")
        `);
        await queryRunner.query(`
            CREATE TABLE "issue_line" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "issue_id" integer NOT NULL,
                "line_no" integer NOT NULL,
                "item_id" integer,
                "item_code" character varying(40) NOT NULL,
                "item_description" character varying(300) NOT NULL,
                "make" character varying(80),
                "unit" character varying(20) NOT NULL,
                "qty_requested" numeric(14, 3) NOT NULL DEFAULT '0',
                "qty_issued" numeric(14, 3) NOT NULL DEFAULT '0',
                "material_head" character varying(80),
                "used_for" character varying(200),
                "stock_transfer_status" character varying(60),
                "rate" numeric(14, 4) NOT NULL DEFAULT '0',
                "amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "gst_pct" numeric(6, 2) NOT NULL DEFAULT '0',
                "total_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "handling_charge" numeric(14, 2) NOT NULL DEFAULT '0',
                "total_debit_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                CONSTRAINT "PK_086bb60c005e3b9612d7d6a6e4e" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_5a11628bac3f6351621a25cb86" ON "issue_line" ("item_code")
        `);
        await queryRunner.query(`
            CREATE TABLE "issue_return" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "site_id" integer NOT NULL,
                "slip_no" integer NOT NULL,
                "date" date NOT NULL,
                "location" character varying(120),
                "tower_name" character varying(80),
                "area" character varying(80),
                "return_type" character varying(40) NOT NULL,
                "requested_by" character varying(120),
                "contractor_name" character varying(200),
                "receiver_name" character varying(120),
                "vehicle_machine_no" character varying(40),
                "remarks" text,
                "created_by" character varying(60),
                CONSTRAINT "PK_5ff3256b16b06440ea69247730f" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_2bb2c5d3614dbdc2c3c16df16f" ON "issue_return" ("site_id", "slip_no")
        `);
        await queryRunner.query(`
            CREATE TABLE "issue_return_line" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "issue_return_id" integer NOT NULL,
                "line_no" integer NOT NULL,
                "item_id" integer,
                "item_code" character varying(40) NOT NULL,
                "item_description" character varying(300) NOT NULL,
                "make" character varying(80),
                "unit" character varying(20) NOT NULL,
                "qty_returned" numeric(14, 3) NOT NULL DEFAULT '0',
                "qty_accepted" numeric(14, 3) NOT NULL DEFAULT '0',
                "material_head" character varying(80),
                "used_for" character varying(200),
                "rate" numeric(14, 4) NOT NULL DEFAULT '0',
                "amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "gst_pct" numeric(6, 2) NOT NULL DEFAULT '0',
                "total_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                CONSTRAINT "PK_f7edc450404f0a920da25a3a076" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_af9a57b1b054e9bbac5bda91bb" ON "issue_return_line" ("item_code")
        `);
        await queryRunner.query(`
            CREATE TABLE "rental_transaction" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "site_id" integer NOT NULL,
                "received_date" date NOT NULL,
                "invoice_date" date,
                "invoice_no" character varying(60),
                "vendor_name" character varying(200) NOT NULL,
                "item_name" character varying(200) NOT NULL,
                "uom" character varying(20) NOT NULL,
                "qty" numeric(14, 3) NOT NULL DEFAULT '0',
                "qty_accepted" numeric(14, 3) NOT NULL DEFAULT '0',
                "location" character varying(120),
                "rent_per_month_per_piece" numeric(14, 4) NOT NULL DEFAULT '0',
                "trans_type" character varying(20) NOT NULL,
                "vehicle_no" character varying(20),
                "remarks" text,
                "created_by" character varying(60),
                CONSTRAINT "PK_3b662cd67d149d2ceebabaebe71" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_096952b737a034f8b897235944" ON "rental_transaction" ("site_id", "vendor_name", "item_name")
        `);
        await queryRunner.query(`
            CREATE TABLE "indent" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "site_id" integer NOT NULL,
                "indent_no" character varying(20) NOT NULL,
                "date" date NOT NULL,
                "approved_by" character varying(120),
                "status" character varying(20) NOT NULL DEFAULT 'OPEN',
                "created_by" character varying(60),
                CONSTRAINT "PK_58db5a279d15951c1162cc746e4" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_ea7ee076c3fcf4ab87d41c9eaa" ON "indent" ("site_id", "indent_no")
        `);
        await queryRunner.query(`
            CREATE TABLE "indent_line" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "indent_id" integer NOT NULL,
                "line_no" integer NOT NULL,
                "item_code" character varying(40) NOT NULL,
                "item_name" character varying(300) NOT NULL,
                "unit" character varying(20) NOT NULL,
                "cum_receipts" numeric(14, 3) NOT NULL DEFAULT '0',
                "cum_issues" numeric(14, 3) NOT NULL DEFAULT '0',
                "balance" numeric(14, 3) NOT NULL DEFAULT '0',
                "qty_required" numeric(14, 3) NOT NULL DEFAULT '0',
                "weight" numeric(14, 3) NOT NULL DEFAULT '0',
                "consumable" boolean NOT NULL DEFAULT true,
                "technical_specification" text,
                "approved_make" character varying(200),
                "area_of_consumption" character varying(200),
                "boq_item_no" character varying(60),
                "budget_rate" numeric(14, 2) NOT NULL DEFAULT '0',
                "remarks" text,
                CONSTRAINT "PK_8f6a80fd10963df584a61b94e94" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "purchase_order" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "po_no" character varying(60) NOT NULL,
                "rev_no" integer NOT NULL DEFAULT '0',
                "rev_date" date,
                "po_date" date NOT NULL,
                "site_id" integer NOT NULL,
                "site_contact_person" character varying(120),
                "site_contact_no" character varying(40),
                "supplier_id" integer,
                "supplier_name" character varying(200) NOT NULL,
                "supplier_gstin" character varying(15),
                "supplier_address" text,
                "supplier_contact_person" character varying(120),
                "supplier_contact_no" character varying(40),
                "supplier_email" character varying(120),
                "billing_address" text,
                "shipping_address" text,
                "indent_no" character varying(20),
                "indent_date" date,
                "indent_approved_by" character varying(120),
                "order_type" character varying(40),
                "material_type" character varying(60),
                "gst_type" character varying(10) NOT NULL DEFAULT 'IGST',
                "delivery_date" date,
                "total_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "is_cancelled" boolean NOT NULL DEFAULT false,
                "remarks" text,
                "terms" jsonb NOT NULL DEFAULT '[]',
                "created_by" character varying(60),
                CONSTRAINT "PK_ad3e1c7b862f4043b103a6c8c60" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_058b3b0bbabee78862de349b78" ON "purchase_order" ("po_no")
        `);
        await queryRunner.query(`
            CREATE TABLE "purchase_order_item" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "purchase_order_id" integer NOT NULL,
                "line_no" integer NOT NULL,
                "item_code" character varying(40) NOT NULL,
                "item_description" character varying(300) NOT NULL,
                "hsn_no" character varying(20),
                "make" character varying(80),
                "size" character varying(80),
                "unit" character varying(20) NOT NULL,
                "order_qty" numeric(14, 3) NOT NULL DEFAULT '0',
                "rate" numeric(14, 4) NOT NULL DEFAULT '0',
                "discount_pct" numeric(6, 2) NOT NULL DEFAULT '0',
                "amount" numeric(14, 2) NOT NULL DEFAULT '0',
                "gst_pct" numeric(6, 2) NOT NULL DEFAULT '0',
                "gst_amount" numeric(14, 2) NOT NULL DEFAULT '0',
                CONSTRAINT "PK_f3eaf81afb216ae78a59cc19503" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "purchase_order_revision" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "purchase_order_id" integer NOT NULL,
                "rev_no" integer NOT NULL,
                "snapshot" jsonb NOT NULL,
                "created_by" character varying(60),
                CONSTRAINT "PK_b74b524c3e9faaa9ff23cd35923" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_851ce16b2688fdab97f33579d2" ON "purchase_order_revision" ("purchase_order_id", "rev_no")
        `);
        await queryRunner.query(`
            CREATE TABLE "audit_log" (
                "id" SERIAL NOT NULL,
                "at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "username" character varying(60),
                "site_id" integer,
                "entity" character varying(60) NOT NULL,
                "entity_id" integer,
                "action" character varying(20) NOT NULL,
                "before" jsonb,
                "after" jsonb,
                CONSTRAINT "PK_07fefa57f7f5ab8fc3f52b3ed0b" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_40c0e9a60edcd0f680b0e94b60" ON "audit_log" ("entity", "entity_id")
        `);
        await queryRunner.query(`
            CREATE TABLE "document_counter" (
                "id" SERIAL NOT NULL,
                "site_id" integer NOT NULL,
                "doc_type" character varying(30) NOT NULL,
                "last_no" integer NOT NULL DEFAULT '0',
                CONSTRAINT "PK_58445d1198d2a87ab35cc1c97c9" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_4cb149c90c88d2990a04767f70" ON "document_counter" ("site_id", "doc_type")
        `);
        await queryRunner.query(`
            CREATE TABLE "attachment" (
                "id" SERIAL NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "entity" character varying(60) NOT NULL,
                "entity_id" integer NOT NULL,
                "file_name" character varying(260) NOT NULL,
                "storage_path" character varying(500) NOT NULL,
                "uploaded_by" character varying(60),
                CONSTRAINT "PK_d2a80c3a8d467f08a750ac4b420" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_04ecf00d4697c62642068ce6fc" ON "attachment" ("entity", "entity_id")
        `);
        await queryRunner.query(`
            ALTER TABLE "app_user"
            ADD CONSTRAINT "FK_d5315045a1ea551edeeace9146e" FOREIGN KEY ("site_id") REFERENCES "site"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "receipt_line"
            ADD CONSTRAINT "FK_94172cf5d5fdf40f16eb2e549d9" FOREIGN KEY ("receipt_id") REFERENCES "receipt"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "material_out_line"
            ADD CONSTRAINT "FK_5c145b6da362c178ab27732594f" FOREIGN KEY ("material_out_id") REFERENCES "material_out"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "issue_line"
            ADD CONSTRAINT "FK_559a16973df1e291a1239b16c2d" FOREIGN KEY ("issue_id") REFERENCES "issue"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "issue_return_line"
            ADD CONSTRAINT "FK_d55dd652d58a0f6783236de171f" FOREIGN KEY ("issue_return_id") REFERENCES "issue_return"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "indent_line"
            ADD CONSTRAINT "FK_a4080100d6fa863fbc9e032b445" FOREIGN KEY ("indent_id") REFERENCES "indent"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "purchase_order_item"
            ADD CONSTRAINT "FK_1c77f592d2af177be137dac042a" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_order"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "purchase_order_item" DROP CONSTRAINT "FK_1c77f592d2af177be137dac042a"
        `);
        await queryRunner.query(`
            ALTER TABLE "indent_line" DROP CONSTRAINT "FK_a4080100d6fa863fbc9e032b445"
        `);
        await queryRunner.query(`
            ALTER TABLE "issue_return_line" DROP CONSTRAINT "FK_d55dd652d58a0f6783236de171f"
        `);
        await queryRunner.query(`
            ALTER TABLE "issue_line" DROP CONSTRAINT "FK_559a16973df1e291a1239b16c2d"
        `);
        await queryRunner.query(`
            ALTER TABLE "material_out_line" DROP CONSTRAINT "FK_5c145b6da362c178ab27732594f"
        `);
        await queryRunner.query(`
            ALTER TABLE "receipt_line" DROP CONSTRAINT "FK_94172cf5d5fdf40f16eb2e549d9"
        `);
        await queryRunner.query(`
            ALTER TABLE "app_user" DROP CONSTRAINT "FK_d5315045a1ea551edeeace9146e"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_04ecf00d4697c62642068ce6fc"
        `);
        await queryRunner.query(`
            DROP TABLE "attachment"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_4cb149c90c88d2990a04767f70"
        `);
        await queryRunner.query(`
            DROP TABLE "document_counter"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_40c0e9a60edcd0f680b0e94b60"
        `);
        await queryRunner.query(`
            DROP TABLE "audit_log"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_851ce16b2688fdab97f33579d2"
        `);
        await queryRunner.query(`
            DROP TABLE "purchase_order_revision"
        `);
        await queryRunner.query(`
            DROP TABLE "purchase_order_item"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_058b3b0bbabee78862de349b78"
        `);
        await queryRunner.query(`
            DROP TABLE "purchase_order"
        `);
        await queryRunner.query(`
            DROP TABLE "indent_line"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_ea7ee076c3fcf4ab87d41c9eaa"
        `);
        await queryRunner.query(`
            DROP TABLE "indent"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_096952b737a034f8b897235944"
        `);
        await queryRunner.query(`
            DROP TABLE "rental_transaction"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_af9a57b1b054e9bbac5bda91bb"
        `);
        await queryRunner.query(`
            DROP TABLE "issue_return_line"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_2bb2c5d3614dbdc2c3c16df16f"
        `);
        await queryRunner.query(`
            DROP TABLE "issue_return"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_5a11628bac3f6351621a25cb86"
        `);
        await queryRunner.query(`
            DROP TABLE "issue_line"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_fc088f0b7779ec8263060fdb72"
        `);
        await queryRunner.query(`
            DROP TABLE "issue"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_c4d170300d57382565585e6bca"
        `);
        await queryRunner.query(`
            DROP TABLE "material_out_line"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_2d31314d1e9dd19515fde89fa1"
        `);
        await queryRunner.query(`
            DROP TABLE "material_out"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_fb384a76b5fb7e69e8a2da050b"
        `);
        await queryRunner.query(`
            DROP TABLE "receipt_line"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_1cfa91dbeea18c6f555c4493c2"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_931a4083ae82b48496be47646f"
        `);
        await queryRunner.query(`
            DROP TABLE "receipt"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_8a3c28d1f8f64685428d8607bb"
        `);
        await queryRunner.query(`
            DROP TABLE "vehicle"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_88a2360e73d8612f09e6948118"
        `);
        await queryRunner.query(`
            DROP TABLE "staff"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_4086f821d8ea5ac248514e1b78"
        `);
        await queryRunner.query(`
            DROP TABLE "contractor"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_c978166c10408f70da68ef59b8"
        `);
        await queryRunner.query(`
            DROP TABLE "lookup"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_33ea70a921ed1fede6d68051ff"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_05290e39dd1ef4fbbcfe329f7b"
        `);
        await queryRunner.query(`
            DROP TABLE "supplier"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."supplier_type_enum"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_a4c8d1824f657ffafb157c265c"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_ee4429a8fe2b5758456617e1ef"
        `);
        await queryRunner.query(`
            DROP TABLE "item"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_c480e576dd71729addbc2d51b6"
        `);
        await queryRunner.query(`
            DROP TABLE "app_user"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."app_user_role_enum"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_9669a09fcc0eb6d2794a658f64"
        `);
        await queryRunner.query(`
            DROP TABLE "site"
        `);
    }

}
