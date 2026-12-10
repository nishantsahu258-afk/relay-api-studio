const mongoose = require("mongoose");

let dbConnected = false;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    dbConnected = true;
    return true;
  }

  const MONGO_URI =
    process.env.MONGO_URI || "mongodb://127.0.0.1:27017/relay_studio";

  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 2500 });
    dbConnected = true;
    console.log("MongoDB connected (persistent workspaces + TTL logs active)");
    return true;
  } catch {
    dbConnected = false;
    console.log(
      "MongoDB not detected locally - running with the in-memory fallback store"
    );
    return false;
  }
}

mongoose.connection.on("disconnected", () => {
  dbConnected = false;
});

function isDBConnected() {
  return dbConnected;
}

module.exports = { connectDB, isDBConnected };
