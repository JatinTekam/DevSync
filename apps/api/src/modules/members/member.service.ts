import { Prisma } from "../../generated/prisma/client.js"
import { prisma } from "../../db/prisma.js"
import { AppError } from "../../shared/errors/app-error.js"
import type { AddMemberInput } from "./member.schema.js"

export class MemberAccountNotFoundError extends AppError {
  constructor() {
    super(404, "MEMBER_ACCOUNT_NOT_FOUND", "No DevSync account has that email")
  }
}

export class OrganizationMemberAlreadyExistsError extends AppError {
  constructor() {
    super(409, "ORGANIZATION_MEMBER_ALREADY_EXISTS", "This user is already a member")
  }
}

export async function listOrganizationMembers(organizationId: string) {
  return prisma.membership.findMany({
    where: { organizationId },
    select: {
      id: true,
      role: true,
      createdAt: true,
      user: {
        select: { id: true, email: true },
      },
    },
    orderBy: { createdAt: "asc" },
  })
}

export async function addOrganizationMember(
  organizationId: string,
  input: AddMemberInput,
) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, email: true },
  })

  if (!user) {
    throw new MemberAccountNotFoundError()
  }

  try {
    return await prisma.membership.create({
      data: {
        organizationId,
        userId: user.id,
        role: "MEMBER",
      },
      select: {
        id: true,
        role: true,
        createdAt: true,
        user: {
          select: { id: true, email: true },
        },
      },
    })
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new OrganizationMemberAlreadyExistsError()
    }

    throw error
  }
}