const Redis = require("ioredis");

let client = null;

const getRedisClient = () => {
  if (client) return client;

  client = new Redis(process.env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 0,
    enableOfflineQueue: false,
  });

  client.on("connect", () => console.log("redis up"));
  client.on("error", (err) => console.warn("redis:", err.message));

  return client;
};

module.exports = { getRedisClient };
