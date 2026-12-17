import { MigrationInterface, QueryRunner } from "typeorm";

export class DropInvite1797476782995 implements MigrationInterface {
    name = 'DropInvite1797476782995'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "outbox_email" DROP COLUMN "invite"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "outbox_email" ADD "invite" text`);
    }

}
