import jwt, { type JwtPayload } from "jsonwebtoken";
import type { Role } from "../generated/prisma/client";

const signingAlgorithm = "HS256";
const lifetimeSeconds = 60 * 60;

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is required for access tokens.");
  }
  return secret;
}

export function issueAccessToken(userId: string, role: Role): string {
  return jwt.sign({ role }, getJwtSecret(), {
    algorithm: signingAlgorithm,
    subject: userId,
    expiresIn: lifetimeSeconds,
  });
}

export function verifyAccessToken(token: string): JwtPayload | string | null {
  const secret = getJwtSecret();
  try {
    return jwt.verify(token, secret, { algorithms: [signingAlgorithm] });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return null;
    }
    throw error;
  }
}
