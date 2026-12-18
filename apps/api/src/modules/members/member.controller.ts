import type { RequestHandler } from "express"
import { AppError } from "../../shared/errors/app-error.js"
import type { AddMemberInput } from "./member.schema.js"
import {
  addOrganizationMember,
  listOrganizationMembers,
  removeOrganizationMember,
} from "./member.service.js"
import { z } from "zod"


function getOrganizationId(value: unknown): string {
  if (typeof value !== "string") {
    throw new AppError(
      500,
      "INTERNAL_SERVER_ERROR",
      "An unexpected error occurred",
    )
  }

  return value
}

export const listMembersController: RequestHandler = async (_req, res) => {
  const organizationId = getOrganizationId(res.locals.organizationId)
  const members = await listOrganizationMembers(organizationId)

  res.status(200).json({ members })
}

export const addMemberController: RequestHandler<
  Record<string, string>,
  unknown,
  AddMemberInput
> = async (req, res) => {
  const organizationId = getOrganizationId(res.locals.organizationId)
  const member = await addOrganizationMember(organizationId, req.body)

  res.status(201).json({ member })
}

export const removeMemberController: RequestHandler = async (req, res) => {
  const organizationId = getOrganizationId(res.locals.organizationId)
  const userId = z.uuid().parse(req.params.userId)

  await removeOrganizationMember(organizationId, userId)
  res.status(204).end()
}