const app = require("./src/app");
const { connectDatabase, disconnectDatabase } = require("./src/config/database");

const port = Number(process.env.PORT || 5000);

function validateRequiredEnv() {
  if (process.env.NODE_ENV === "production") {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET must be configured in production.");
    }
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI must be configured in production.");
    }
  }
}

async function start() {
  validateRequiredEnv();
  await connectDatabase();
  const server = app.listen(port, () => console.log(`Study Assistant API listening on ${port}`));
  server.requestTimeout = 35000;
  server.headersTimeout = 40000;

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDatabase().catch(() => {});
      process.exit(0);
    });
  };
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
  return server;
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Failed to start API:", error.message);
    process.exit(1);
  });
}

module.exports = { start };
