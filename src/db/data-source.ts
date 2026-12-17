import "reflect-metadata";
import { loadEnvConfig } from "@next/env";
import { DataSource } from "typeorm";
import { entities } from "./entities";

loadEnvConfig(process.cwd());

export default new DataSource({
  type: "postgres",
  url: process.env.DATABASE_URL,
  entities,
  migrations: [__dirname + "/migrations/*.{ts,js}"],
});
