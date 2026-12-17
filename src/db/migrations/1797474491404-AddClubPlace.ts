import { MigrationInterface, QueryRunner } from "typeorm";

export class AddClubPlace1797474491404 implements MigrationInterface {
    name = 'AddClubPlace1797474491404'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "club" ADD "city" text NOT NULL DEFAULT ''`);
        await queryRunner.query(`ALTER TABLE "club" ADD "latitude" double precision`);
        await queryRunner.query(`ALTER TABLE "club" ADD "longitude" double precision`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "club" DROP COLUMN "longitude"`);
        await queryRunner.query(`ALTER TABLE "club" DROP COLUMN "latitude"`);
        await queryRunner.query(`ALTER TABLE "club" DROP COLUMN "city"`);
    }

}
