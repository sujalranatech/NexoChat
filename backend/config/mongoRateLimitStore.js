import mongoose from "mongoose";

let indexReady;
export async function prepareRateLimitStore() {
  indexReady ||= mongoose.connection.db
    .collection("http_rate_limits")
    .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
    .catch((error) => {
      indexReady = undefined;
      throw error;
    });
  await indexReady;
}

// Atomic counters shared by all function instances; TTL is cleanup only.
// Expired counters reset in the update, without waiting for MongoDB's TTL monitor.
export class MongoRateLimitStore {
  constructor(prefix) {
    this.prefix = prefix + ":";
    this.localKeys = false;
  }
  init({ windowMs }) {
    this.windowMs = windowMs;
  }
  collection() {
    return mongoose.connection.db.collection("http_rate_limits");
  }
  async increment(key) {
    const now = new Date();
    const expired = { $lte: [{ $ifNull: ["$expiresAt", new Date(0)] }, now] };
    const filter = { _id: this.prefix + key };
    const update = [
      {
        $set: {
          hits: { $cond: [expired, 1, { $add: ["$hits", 1] }] },
          expiresAt: {
            $cond: [expired, new Date(+now + this.windowMs), "$expiresAt"],
          },
        },
      },
    ];
    const options = {
      upsert: true,
      returnDocument: "after",
      includeResultMetadata: false,
    };
    let result;
    try {
      result = await this.collection().findOneAndUpdate(filter, update, options);
    } catch (error) {
      // Two cold instances can race to insert a client's first counter.
      if (error.code !== 11000) throw error;
      result = await this.collection().findOneAndUpdate(filter, update, options);
    }
    return { totalHits: result.hits, resetTime: result.expiresAt };
  }
  async decrement(key) {
    await this.collection().updateOne(
      { _id: this.prefix + key, hits: { $gt: 0 } },
      { $inc: { hits: -1 } },
    );
  }
  async resetKey(key) {
    await this.collection().deleteOne({ _id: this.prefix + key });
  }
}
