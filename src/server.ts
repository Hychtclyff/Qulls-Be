import { buildUp } from "./config/app.js";
import { cronScheduler } from "./utils/cron.js";

const start = async () => {
  const app = await buildUp();

  try {
    await app.listen({
      port: app.config.PORT,
      host: "0.0.0.0",
    });
    cronScheduler.start();
    app.log.info(`Server running on port ${app.config.PORT}`);
    app.log.info(`API URL: http://localhost:${app.config.PORT}/api/v1`);
    app.log.info(`Docs URL: http://localhost:${app.config.PORT}/docs`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

void start();
