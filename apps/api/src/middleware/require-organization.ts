import type { RequestHandler } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { AppError } from "../shared/errors/app-error.js";

export class OrganizationNotFoundError extends AppError {
  constructor() {
    super(404, "ORGANIZATION_NOT_FOUND", "Organization not found");
  }
}

export class OrganizationMembershipRequiredError extends AppError {
  constructor() {
    super(403, "ORGANIZATION_MEMBERSHIP_REQUIRED", "Organization membership required");
  }
}

export class OrganizationPermissionRequiredError extends AppError {
  constructor() {
    super(403, "ORGANIZATION_PERMISSION_REQUIRED", "You do not have permission to perform this action");
  }
}

const organizationIdSchema = z.uuid();

export const requireOrganization: RequestHandler = async (req, res, next) => {
  const organizationId = organizationIdSchema.safeParse(
    req.params.organizationId,
  );

  if (!organizationId.success) {
    next(new OrganizationNotFoundError());
    return;
  }

  const userId: unknown = res.locals.userId;

  if (typeof userId !== "string") {
    next(new OrganizationMembershipRequiredError());
    return;
  }

  try {
    const organization = await prisma.organization.findUnique({
      where: { id: organizationId.data },
      select: { id: true },
    });

    if (!organization) {
      next(new OrganizationNotFoundError());
      return;
    }

    const membership = await prisma.membership.findUnique({
      where: {
        organizationId_userId: {
          organizationId: organizationId.data,
          userId,
        },
      },
      select: { id: true, role: true },
    });

    if (!membership) {
      next(new OrganizationMembershipRequiredError());
      return;
    }

    res.locals.organizationId = organizationId.data;
    res.locals.organizationMembership = membership;
    next();
  } catch (error) {
    next(error);
  }
};

export const requireOrganizationManager: RequestHandler =
  async (_req, res, next) => {
    const membership = res.locals.organizationMembership as
      | { role: "OWNER" | "ADMIN" | "MEMBER" }
      | undefined;

    if (!membership || !["OWNER", "ADMIN"].includes(membership.role)) {
      next(new OrganizationPermissionRequiredError());
      return;
    }

    next();
  };

export const requireOrganizationOwner: RequestHandler =
  async (_req, res, next) => {
    const membership = res.locals.organizationMembership as
      | { role: "OWNER" | "ADMIN" | "MEMBER" }
      | undefined;

    if (!membership || membership.role !== "OWNER") {
      next(new OrganizationPermissionRequiredError());
      return;
    }

    next();
  };