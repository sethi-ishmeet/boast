import "reflect-metadata";
import dataSource from "./data-source";
import { League } from "./entities";
import { seedLeagues, syncClubPlaces } from "./seed-leagues";

async function main(): Promise<void> {
  const reset = process.argv.includes("--reset");
  const db = await dataSource.initialize();
  try {
    if (reset) {
      await db.query("truncate club, league, league_round, player, spot, league_match");
    }
    if ((await db.manager.count(League)) > 0) {
      await syncClubPlaces(db);
      console.log("Leagues are already seeded.");
      return;
    }
    await seedLeagues(db);
    console.log("Seeded the leagues.");
  } finally {
    await db.destroy();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
