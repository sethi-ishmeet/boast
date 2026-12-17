import { MigrationInterface, QueryRunner } from "typeorm";

export class AddReschedule1797476469574 implements MigrationInterface {
    name = 'AddReschedule1797476469574'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "outbox_email" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "player_id" uuid NOT NULL, "match_id" uuid, "kind" text NOT NULL, "subject" text NOT NULL, "body" text NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "sent_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_b55f4d8ab961614aa75da7a668d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_870129805d41f84b9e238f2ee7" ON "outbox_email"  ("player_id") `);
        await queryRunner.query(`ALTER TABLE "league_match" ADD "rescheduled_from" text`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "league_match" DROP COLUMN "rescheduled_from"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_870129805d41f84b9e238f2ee7"`);
        await queryRunner.query(`DROP TABLE "outbox_email"`);
    }

}
