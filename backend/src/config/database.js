const mongoose = require("mongoose");

async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    if (process.env.NODE_ENV === "test") return;
    throw new Error("MONGODB_URI is missing. Copy .env.example to .env and configure it.");
  }

  const options = {
    serverSelectionTimeoutMS: 8000,
    socketTimeoutMS: 20000,
    maxPoolSize: 10,
  };

  try {
    await mongoose.connect(uri, options);
    console.log("MongoDB connected");
  } catch (error) {
    if (process.env.NODE_ENV === "production") {
      throw error;
    }
    const localUri = process.env.MONGODB_LOCAL_URI || "mongodb://127.0.0.1:27017/ai-study-assistant";
    console.warn(`MongoDB Atlas unavailable (${error.message}). Trying local MongoDB...`);
    await mongoose.connect(localUri, { ...options, serverSelectionTimeoutMS: 4000 });
    console.log("Local MongoDB connected");
  }
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = { connectDatabase, disconnectDatabase };
