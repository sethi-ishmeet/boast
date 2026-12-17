import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPlayerPicture1797474774917 implements MigrationInterface {
    name = 'AddPlayerPicture1797474774917'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "player" ADD "image_url" text`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "player" DROP COLUMN "image_url"`);
    }

}
