import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI!;

if (!MONGODB_URI) {
  throw new Error("MONGODB_URI is not defined in environment variables");
}

// In Next.js dev mode, the module is re-evaluated on every hot reload.
// We cache the connection on the global object to prevent exhausting
// the connection pool with a new connection on every reload.
declare global {
  var _mongooseCache: {
    conn: typeof mongoose | null;
    promise: Promise<typeof mongoose> | null;
  };
}

const cached = global._mongooseCache ?? { conn: null, promise: null };
global._mongooseCache = cached;

export async function connectDB(): Promise<typeof mongoose> {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI).then((m) => m);
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    // Forget the failed attempt. Otherwise the rejected promise stays cached and
    // every later request fails instantly until the server restarts.
    cached.promise = null;
    throw error;
  }
  return cached.conn;
}
