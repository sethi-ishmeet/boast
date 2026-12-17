import { MigrationInterface, QueryRunner } from "typeorm";

export class AddInvite1797476659464 implements MigrationInterface {
    name = 'AddInvite1797476659464'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "outbox_email" ADD "invite" text`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "outbox_email" DROP COLUMN "invite"`);
    }

}
