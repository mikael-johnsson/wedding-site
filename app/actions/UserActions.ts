"use server";

import { connectDB } from "../lib/db";
import UserModel, { toUserDTO } from "../models/User";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

// How long a login lasts, in seconds (24 hours). Used for both the token and
// the cookie so they expire together; otherwise the browser keeps sending a
// token that is already dead.
const sessionSeconds = 60 * 60 * 24;

// There is intentionally no "create user" action: the admin account already exists,
// and every exported server action is a public endpoint anyone could call.

/**
 * Logs in a user
 * @param formData FormData containing username and password
 * @returns a promise resolving to the user DTO
 */
export const loginUser = async (formData: FormData) => {
  const username = formData.get("username") as string;
  const password = formData.get("password") as string;

  // A wrong username or password is a normal user mistake, not a crash: send
  // them back to the login page with a flag so it can show a message.
  // Both cases use the same flag so attackers can't tell which part was wrong.
  const invalidLoginPath = "/login?error=invalid";

  await connectDB();
  const user = await UserModel.findOne({ username });
  if (!user) {
    redirect(invalidLoginPath);
  }
  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    redirect(invalidLoginPath);
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error("JWT_SECRET is not defined in environment variables");
  }

  const token = jwt.sign({ userId: user._id }, jwtSecret, {
    expiresIn: sessionSeconds,
  });

  const cookieStore = await cookies();

  cookieStore.set({
    name: "wedding_auth_token",
    value: token,
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: sessionSeconds,
  });

  redirect("/");
};

export const checkAuth = async () => {
  const cookieStore = await cookies();
  const token = cookieStore.get("wedding_auth_token")?.value;

  if (!token) {
    return null;
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error("JWT_SECRET is not defined in environment variables");
  }

  try {
    const decoded = jwt.verify(token, jwtSecret) as { userId: string };
    await connectDB();
    const user = await UserModel.findById(decoded.userId);
    return user ? toUserDTO(user) : null;
  } catch (error) {
    console.error("Error verifying JWT:", error);
    return null;
  }
};
