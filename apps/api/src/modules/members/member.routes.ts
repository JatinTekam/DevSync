import { Router } from "express"
import {
  requireOrganization,
  requireOrganizationManager,
} from "../../middleware/require-organization.js"
import { requireAuth } from "../../middleware/require-auth.js"
import { validateBody } from "../../middleware/validate-body.js"
import { addMemberSchema } from "./member.schema.js"
import {
  addMemberController,
  listMembersController,
  removeMemberController,
} from "./member.controller.js"

export const memberRouter = Router({ mergeParams: true })

memberRouter.use(requireAuth, requireOrganization)

memberRouter.get("/", listMembersController)

memberRouter.post(
  "/",
  requireOrganizationManager,
  validateBody(addMemberSchema),
  addMemberController,
)

memberRouter.delete(
    "/:userId",
    requireOrganizationManager,
    removeMemberController,
)