import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateLeagueTables1797472525246 implements MigrationInterface {
    name = 'CreateLeagueTables1797472525246'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "club" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" text NOT NULL, "area" text NOT NULL, "timezone" text NOT NULL, CONSTRAINT "PK_79282481e036a6e0b180afa38aa" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "league" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "club_id" uuid NOT NULL, "slug" text NOT NULL, "name" text NOT NULL, "match_day" integer NOT NULL, "start_times" jsonb NOT NULL, "rule_set" text NOT NULL, CONSTRAINT "PK_0bd74b698f9e28875df738f7864" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_c44f03365c1d66e2d697fe9964" ON "league"  ("slug") `);
        await queryRunner.query(`CREATE TABLE "league_round" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "league_id" uuid NOT NULL, "number" integer NOT NULL, "status" text NOT NULL, "nights" jsonb NOT NULL, CONSTRAINT "PK_b1f8a00203cfc00803c5237d993" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_8077b627385063cd97bf4659c0" ON "league_round"  ("league_id", "number") `);
        await queryRunner.query(`CREATE TABLE "player" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "clerk_user_id" text, "name" text NOT NULL, CONSTRAINT "PK_65edadc946a7faf4b638d5e8885" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_cb099472258671e89637a08052" ON "player"  ("clerk_user_id") `);
        await queryRunner.query(`CREATE TABLE "spot" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "round_id" uuid NOT NULL, "level" integer NOT NULL, "position" integer NOT NULL, "player_id" uuid, "joined_on" text, "final_place" integer, "movement" text, CONSTRAINT "PK_f2a0a47e5ae78713daf83a5f7b0" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_78b57da8623711f424e00377ca" ON "spot"  ("player_id") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_7af04d08a8a7dc547df8afb7fb" ON "spot"  ("round_id", "level", "position") `);
        await queryRunner.query(`CREATE TABLE "league_match" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "round_id" uuid NOT NULL, "level" integer NOT NULL, "week" integer NOT NULL, "spot_a" integer NOT NULL, "spot_b" integer NOT NULL, "played_on" text NOT NULL, "start_time" text NOT NULL, "court" text NOT NULL, "outcome" text, "games" jsonb, "games_a" integer NOT NULL DEFAULT '0', "games_b" integer NOT NULL DEFAULT '0', "entered_by" uuid, "entered_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_f8795ba326176079bfda42ffbb4" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_7b39abe33bd5ef06d46532cbee" ON "league_match"  ("round_id", "level") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_7b39abe33bd5ef06d46532cbee"`);
        await queryRunner.query(`DROP TABLE "league_match"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_7af04d08a8a7dc547df8afb7fb"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_78b57da8623711f424e00377ca"`);
        await queryRunner.query(`DROP TABLE "spot"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_cb099472258671e89637a08052"`);
        await queryRunner.query(`DROP TABLE "player"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_8077b627385063cd97bf4659c0"`);
        await queryRunner.query(`DROP TABLE "league_round"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_c44f03365c1d66e2d697fe9964"`);
        await queryRunner.query(`DROP TABLE "league"`);
        await queryRunner.query(`DROP TABLE "club"`);
    }

}
