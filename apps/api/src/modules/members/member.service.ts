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

export class OrganizationMemberNotFoundError extends AppError {
  constructor() {
    super(404, "ORGANIZATION_MEMBER_NOT_FOUND", "Organization member not found")
  }
}

export class OrganizationOwnerCannotBeRemovedError extends AppError {
  constructor() {
    super(
      403,
      "ORGANIZATION_OWNER_CANNOT_BE_REMOVED",
      "An organization owner cannot be removed",
    )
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

export async function removeOrganizationMember(
  organizationId: string,
  userId: string,
) {
  const membership = await prisma.membership.findUnique({
    where: {
      organizationId_userId: { organizationId, userId },
    },
    select: { role: true },
  })

  if (!membership) {
    throw new OrganizationMemberNotFoundError()
  }

  if (membership.role === "OWNER") {
    throw new OrganizationOwnerCannotBeRemovedError()
  }

  const result = await prisma.membership.deleteMany({
    where: {
      organizationId,
      userId,
      role: { not: "OWNER" },
    },
  })

  if (result.count !== 1) {
    throw new OrganizationMemberNotFoundError()
  }
}