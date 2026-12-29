const mongoose = require('mongoose');

let mongoConnected = false;

const connectDB = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      console.log('ℹ️  MONGODB_URI not set — using local persistent storage (set MONGODB_URI for MongoDB Atlas).');
      mongoConnected = false;
      return false;
    }

    const conn = await mongoose.connect(process.env.MONGODB_URI);
    mongoConnected = true;
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    return true;
  } catch (error) {
    console.error(`❌ Error connecting to MongoDB: ${error.message}`);
    mongoConnected = false;
    return false;
  }
};

const isMongoConnected = () => mongoConnected && mongoose.connection.readyState === 1;

module.exports = {
  connectDB,
  isMongoConnected,
};
