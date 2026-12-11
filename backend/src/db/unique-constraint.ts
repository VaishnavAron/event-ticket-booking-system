import { Prisma } from "../generated/prisma/client";

export function isUniqueConstraintViolation(
  error: unknown,
  indexName: string,
  fieldName: string,
): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false;
  }

  const adapterError = error.meta?.driverAdapterError as
    | { cause?: { constraint?: { index?: string; fields?: string[] } } }
    | undefined;
  const constraint = adapterError?.cause?.constraint;

  if (constraint?.index !== undefined) {
    return constraint.index === indexName;
  }

  const fields = constraint?.fields ?? error.meta?.target;
  return Array.isArray(fields) && fields.length === 1 && fields[0] === fieldName;
}
