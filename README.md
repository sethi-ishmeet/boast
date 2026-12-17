# Boast

A web app for squash players in box leagues: find a league, take a spot in a level, enter match scores and follow the standings.

Live: https://boast-squash.vercel.app

## What works

- **Sign up and sign in** with email or Google (Clerk). A new account gives its name first, filled in from Google when there is one.
- **Join a league.** Six leagues, each with six levels of six spots. Search by club or area, filter by city, day, time and spots left, and sort. A full level cannot be picked. Two people cannot take the same spot.
- **Leagues near you.** A map of the clubs, in Toronto and Montreal, beside the list. "Use my location" asks the browser, then sorts nearest first and shows the distance on each league. The location stays in the browser.
- **The league screen.** Your matches in date order, level tabs, standings and a results grid. A round picker shows finished rounds (read-only, with who moved up and down), the current round, and the next round's dates.
- **Standings.** Ranked by total games won. Ties go to head-to-head, then to fewer games lost.
- **Enter a score.** Best of five, games to 11, win by two. Wrong scores are caught with a message that says what is wrong. The form shows what the result does to your place before you save.
- **Walkovers.** A no-show, or arriving over 30 minutes late, gives the other player a final 3–0. A cancelled match gives a 3–0 "for now" that a played score replaces.
- **Reschedule a match.** Either player can move a match that has no score to any day up to the end of the round. The match shows that it was moved and its original date.
- **Change a score.** Either player in a match can enter or change its score while the round is open. The form shows who entered it.
- **Rounds end by themselves.** After the last match night, unplayed matches become "No game", each level is ranked, the top player moves up, the bottom player moves down, and the next round is drawn.
- **Player profiles.** Every player has a page that anyone with the link can open: picture, rating, rank, record, leagues, matches with the rating change for each, and rounds played. A signed-in player also sees their own record against that player and their next match together.
- **Ratings.** Shown on the 1.5 to 7 scale squash clubs use, for example 4.52. They are the app's own ratings, not Club Locker ratings. A player starts at the rating of the first level they join, from 5.00 in Level 1 down to 2.50 in Level 6. Each match with a score moves both players' ratings by how the games went against what the ratings expected. A rating is provisional until five matches are rated. Saving or changing a score moves the rating straight away.
- **Find a partner.** A player can mark themselves open to a hit and give their availability. "Find a partner" recommends three players, then lists open players in the same city, closest rating first, with a green or red marker for how far their rating is from yours. The list can show players near your rating or of every rating, and can be sorted by rating. "Ask to hit" sends a day and time; the other player accepts or declines, and an accepted ask shows for both as a hit arranged. A waiting ask can be withdrawn and an arranged hit cancelled.
- **Invite link.** A level with room shows its open spots under the standings, with a link to copy and send.
- **More than one league.** The menu switches between your leagues and shows how many scores are waiting in each.
- **Responsive layout.** Screens are built to adapt from desktop down to phone width.

## What is incomplete

- **No score confirmation.** A score counts as soon as either player enters it. There is no dispute step and no history of changes.
- **No organiser tools.** Leagues, levels and schedules come from the seed. Nobody can create a league or move a player by hand.
- **No leaving a league** once you have joined.
- **One rule set.** The rules live in one rule set that the code reads (`src/rules/presets.ts`). Another league format would be a second preset. That is untested, because there is only one.
- **Profiles cannot be hidden.** There is no setting to make a profile private.
- **Pictures come from the sign-in account.** There is no upload inside the app.
- **Calendar invites are not sent yet.** After a reschedule the app says an updated calendar invite was sent. Nothing is sent right now. Sending real invites is planned as the app grows.
- **Seeded players do not answer.** An ask to hit sent to a seeded player stays waiting. Accepting and declining need two real accounts.
- **Rescheduling needs no agreement.** The other player is told, not asked.
- **No reminders** by email or push.
- **Phone layout is not fully tested.** The app is built to be responsive, but there was not time to test every screen on a phone.
- **Pages are not tested.** The 61 tests cover the rule set, ratings, distance, and joining, scoring, rescheduling, hitting partners and round rollover against Postgres.
- **Sign-in runs on Clerk's development instance**, so Clerk's own forms carry a "Development mode" label.

## Run it locally

You need Node 22, Docker, and a free Clerk application for its two keys.

```bash
git clone https://github.com/sethi-ishmeet/boast.git
cd boast
npm install
cp .env.example .env.local
```

Put your Clerk keys in `.env.local`. In the Clerk dashboard, under User & authentication, turn on first and last name, so a name can be edited under "Manage account". Then:

```bash
npm run local
```

That one command starts Postgres in Docker, runs the migrations, seeds the leagues and starts the app at http://localhost:3000.

Other commands:

| Command | What it does |
|---|---|
| `npm test` | Runs the tests. The database tests need the local Postgres running and are skipped without it |
| `npm run db:seed -- --reset` | Empties the database and seeds it again |
| `npm run db:generate -- src/db/migrations/Name` | Generates a migration from the entities |
| `npm run db:migrate` | Runs pending migrations |

## About the data

The leagues, the clubs and the other players are seeded, and their names are made up. Their pictures are generated illustrations (DiceBear, Notionists style, CC0). The seed places every league mid-season relative to the day it runs: each has at least one finished round, a current round partly played, and the next round's dates. Your own account is real, and so is everything you enter.

## How it is built

| Part | Choice |
|---|---|
| App | Next.js 16 (App Router), TypeScript, Tailwind, shadcn/ui |
| Sign-in | Clerk |
| Database | Postgres: Neon in production, Docker locally, one set of migrations |
| Data layer | TypeORM |
| Hosting | Vercel |

Where things are:

- `src/rules` is the rule set and the pure functions that read it: score checks, ranking, walkovers, the weekly draw, closing a round and ratings. It has no database or framework code, so the same functions run in the score form and on the server.
- `src/db` has the entities, the migrations, the seed and the round logic.
- `src/lib` has the queries behind each screen and the score saving.
- `src/app` has the pages and server actions.

Two decisions worth knowing:

- **Matches are drawn between spots, not people.** Each level has six numbered spots and a fixed weekly draw between them. A player who joins mid-round takes an open spot and inherits its matches. An empty spot means no match that week.
- **Ratings are not stored.** They are worked out from every match with a score each time they are shown, so they cannot drift from the scores.
- **Dates use the club's time zone.** Match nights are stored as calendar dates and "today" is worked out in the club's time zone, because the server runs on UTC.
