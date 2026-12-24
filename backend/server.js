const mongoose = require('mongoose');
const env = require('./src/config/env');
const createApp = require('./src/app');

async function start() {
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10_000 });
  console.log('Connected to MongoDB');

  const server = createApp().listen(env.port, () => {
    console.log(`Server running on port ${env.port}`);
  });

  // The host sends SIGTERM before replacing this server with a new version.
  // Finish the requests in progress, then close the database connection.
  const shutdown = () => {
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((err) => {
  console.error('Could not start the server:', err.message);
  process.exit(1);
});
