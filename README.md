# snake-game

A multiplayer snake game with real-time gameplay. The server is Node.js with Express and Socket.IO, and scores are stored in MySQL through Prisma. The client is a TypeScript canvas bundled with webpack.

## How it works

- Each browser connects over Socket.IO and gets its own game instance on the server (`gameServer.ts`).
- The client sends the player name and direction changes. The server validates them, runs the game loop and broadcasts the game state on every tick.
- Players and their high scores are stored with Prisma (`prisma/schema.prisma`).

## Requirements

- Node.js and npm
- A MySQL database

## Setup

1. Install dependencies:

   ```
   npm install
   ```

2. Create a `.env` file from the example and set the database connection string:

   ```
   cp .env.example .env
   ```

3. Generate the Prisma client and apply the migrations:

   ```
   npm run prisma:generate
   npm run prisma:migrate
   ```

4. Build and start:

   ```
   npm run build
   npm start
   ```

The server listens on port 3000 unless `PORT` is set.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run build` | Compiles the server with `tsc` and bundles the client with webpack |
| `npm test` | Compiles with `tsc` and runs the game logic unit tests in `test/` (Node's built-in test runner; run `npx prisma generate` once first) |
| `npm start` | Runs the compiled server (`build/server.js`) |
| `npm run dev` | Runs the server with `NODE_ENV=development` (debug logging) |
| `npm run dev:watch` | Rebuilds on change and serves the client with live-server |
| `npm run build:prod` | Generates the Prisma client, builds and prepares the `dist/` folder |
| `npm run start:prod` | Runs the production build from `dist/` |

More implementation notes are in [`.github/copilot-instructions.md`](.github/copilot-instructions.md).
