import "reflect-metadata";
import { app } from "./app";
import { AppDataSource } from "./config/database";
import { env } from "./config/env";

AppDataSource.initialize()
  .then(() => {
    app.listen(env.port, () => {
      console.log(`Backend ${env.port} portunda calisiyor`);
    });
  })
  .catch((err) => {
    console.error("Veritabani baglantisi basarisiz", err);
    process.exit(1);
  });
