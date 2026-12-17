import "reflect-metadata";
import dataSource from "./data-source";
import { League } from "./entities";
import { fillSeededSpots, markOpenToHit, seedLeagues, syncClubPlaces } from "./seed-leagues";

async function main(): Promise<void> {
  const reset = process.argv.includes("--reset");
  const db = await dataSource.initialize();
  try {
    if (reset) {
      await db.query("truncate club, league, league_round, player, spot, league_match, outbox_email, hit_request");
    }
    if ((await db.manager.count(League)) > 0) {
      await syncClubPlaces(db);
      const filled = await fillSeededSpots(db);
      await markOpenToHit(db);
      console.log(`Leagues are already seeded.${filled ? ` Filled ${filled} spots.` : ""}`);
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
