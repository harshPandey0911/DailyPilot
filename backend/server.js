import { createApp } from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { getEnv } from "./config/env.js";

const { port } = getEnv();
const app = createApp();

const server = app.listen(port, () => {
  console.log(`DailyPilot backend listening on http://localhost:${port}`);
});

// The API stays up if the database is unreachable; /api/health reports its state.
connectDB().catch((err) => console.error(`MongoDB connection failed: ${err.message}`));

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  });
}
