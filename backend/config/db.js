const mongoose = require("mongoose");

let dbConnected = false;

async function connectDB() {
  const MONGO_URI =
    process.env.MONGO_URI || "mongodb://127.0.0.1:27017/relay_studio";
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 2500 });
    dbConnected = true;
    console.log("MongoDB connected (TTL Indexes active)");
  } catch {
    dbConnected = false;
    console.log(
      "MongoDB not detected locally — running with in-memory fallback store"
    );
  }
}

function isDBConnected() {
  return dbConnected;
}

module.exports = { connectDB, isDBConnected };
