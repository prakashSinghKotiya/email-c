// import { env } from "./config/env.js";
// import { connectDB } from "./config/db.js";
// import { startEmailWorker } from "./workers/emailWorker.js";
// import app from "./app.js";

// async function start() {
//   await connectDB();
//   startEmailWorker();

//   app.listen(env.PORT, () => {
//     console.log(`Server listening on port ${env.PORT} (TEST_MODE=${env.TEST_MODE})`);
//   });
// }

// start().catch((err) => {
//   console.error("Failed to start server:", err);
//   process.exit(1);
// });
