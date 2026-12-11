import bcrypt from "bcrypt";
import { prisma } from "../db/prisma";
import { Prisma, type Role } from "../generated/prisma/client";
import { issueAccessToken } from "./access-token";

const passwordHashRounds = 12;
// This hash belongs to no user. It keeps a bcrypt comparison on the unknown-email path.
const unknownUserPasswordHash = "$2b$12$iB2wIO0Qmxoihh4ExjbW8eaS0gRm0WSLQ/eKOfncoRiyYVCm5SI/W";

function isDuplicateEmail(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false;
  }

  const adapterError = error.meta?.driverAdapterError as
    | { cause?: { constraint?: { index?: string; fields?: string[] } } }
    | undefined;
  const constraint = adapterError?.cause?.constraint;

  if (constraint?.index !== undefined) {
    return constraint.index === "User_email_key";
  }

  const fields = constraint?.fields ?? error.meta?.target;
  return Array.isArray(fields) && fields.length === 1 && fields[0] === "email";
}

async function createUser(email: string, password: string, role?: Role) {
  const passwordHash = await bcrypt.hash(password, passwordHashRounds);

  try {
    return await prisma.user.create({
      data: { email, passwordHash, role },
      select: { id: true, email: true, role: true },
    });
  } catch (error) {
    if (isDuplicateEmail(error)) {
      return null;
    }

    throw error;
  }
}

export function registerUser(email: string, password: string) {
  return createUser(email, password);
}

export function createAdministrator(email: string, password: string) {
  return createUser(email, password, "ADMIN");
}

export async function loginUser(email: string, password: string) {
  const account = await prisma.user.findUnique({ where: { email } });
  const passwordMatches = await bcrypt.compare(
    password,
    account?.passwordHash ?? unknownUserPasswordHash,
  );

  if (!account || !passwordMatches) {
    return null;
  }

  const { id, role } = account;
  const accessToken = issueAccessToken(id, role);
  return { accessToken, user: { id, email: account.email, role } };
}
