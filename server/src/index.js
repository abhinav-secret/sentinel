import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";

const port = process.env.PORT || 5000;

try {
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all(Object.values(mongoose.models).map(Model => Model.init()));
  console.log("MongoDB connected");

  app.listen(port, "127.0.0.1", () => {
    console.log(`Sentinel API running at http://localhost:${port}`);
  });
} catch (error) {
  console.error("Startup failed:", error.message);
  process.exit(1);
}

