const app = require("./app");
const { checkDbConnection } = require("./config/db");
const { ensureDefaultAdmin } = require("./utils/ensureAdmin");

const PORT = process.env.PORT || 4000;

const startServer = async () => {
  try {
    await checkDbConnection();
    await ensureDefaultAdmin();
    app.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
