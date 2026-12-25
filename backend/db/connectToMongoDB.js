import mongoose from "mongoose";
import dns from "node:dns";
export default async function connectToMongoDB() {
  if (process.env.DNS_SERVERS)
    dns.setServers(
      process.env.DNS_SERVERS.split(",").map((value) => value.trim()),
    );
  await mongoose.connect(process.env.MONGO_DB_URI);
  console.log("Connected to MongoDB");
}
