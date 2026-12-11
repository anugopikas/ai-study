const app = require("./src/app");
const { connectDatabase } = require("./src/config/database");

const port = Number(process.env.PORT || 5000);

async function start() {
  await connectDatabase();
  app.listen(port, () => console.log(`Study Assistant API listening on ${port}`));
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Failed to start API:", error.message);
    process.exit(1);
  });
}

module.exports = { start };
