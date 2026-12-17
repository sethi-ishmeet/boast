import { MigrationInterface, QueryRunner } from "typeorm";

export class AddHittingPartners1797477321176 implements MigrationInterface {
    name = 'AddHittingPartners1797477321176'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "hit_request" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "from_player_id" uuid NOT NULL, "to_player_id" uuid NOT NULL, "play_date" text NOT NULL, "start_time" text NOT NULL, "note" text, "status" text NOT NULL DEFAULT 'pending', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "answered_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_c19b16d72c0dad8b21ab3fdb449" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_9951b4c2e54bfff1a0d76add20" ON "hit_request"  ("from_player_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_571e7e94238f34cdce9c317a35" ON "hit_request"  ("to_player_id", "status") `);
        await queryRunner.query(`ALTER TABLE "player" ADD "open_to_hit" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "player" ADD "hit_note" text`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "player" DROP COLUMN "hit_note"`);
        await queryRunner.query(`ALTER TABLE "player" DROP COLUMN "open_to_hit"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_571e7e94238f34cdce9c317a35"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_9951b4c2e54bfff1a0d76add20"`);
        await queryRunner.query(`DROP TABLE "hit_request"`);
    }

}
