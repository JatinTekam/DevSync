import { randomUUID } from "node:crypto"
import { afterEach, describe, expect, it } from "vitest"
import request from "supertest"
import { createApp } from "../src/app.js"
import { prisma } from "../src/db/prisma.js"

const testEmails: string[] = []
const testOrganizationNames: string[] = []

async function createRegisteredUser() {
  const id = randomUUID()
  const email = `project-${id}@example.com`
  const password = "A-strong-test-password-2026"
  const organizationName = `Project Test Organization ${id}`

  testEmails.push(email)
  testOrganizationNames.push(organizationName)

  const registration = await request(createApp())
    .post("/api/v1/auth/register")
    .send({ email, password, organizationName })

  expect(registration.status).toBe(201)

  const login = await request(createApp())
    .post("/api/v1/auth/login")
    .send({ email, password })

  expect(login.status).toBe(200)

  return {
    accessToken: login.body.accessToken as string,
    organizationId: registration.body.organization.id as string,
  }
}

function projectsPath(organizationId: string) {
  return `/api/v1/organizations/${organizationId}/projects`
}

afterEach(async () => {
  if (testOrganizationNames.length > 0) {
    await prisma.organization.deleteMany({
      where: { name: { in: testOrganizationNames } },
    })
  }

  if (testEmails.length > 0) {
    await prisma.user.deleteMany({
      where: { email: { in: testEmails } },
    })
  }

  testOrganizationNames.length = 0
  testEmails.length = 0
})

describe("organization projects API", () => {
  it(
    "creates and lists projects for an organization member",
    async () => {
      const owner = await createRegisteredUser()
      const path = projectsPath(owner.organizationId)
      const authorization = `Bearer ${owner.accessToken}`

      const createResponse = await request(createApp())
        .post(path)
        .set("Authorization", authorization)
        .send({
          name: "DevSync API",
          description: "Backend project",
        })

      expect(createResponse.status).toBe(201)
      expect(createResponse.body.project).toMatchObject({
        name: "DevSync API",
        slug: "devsync-api",
        description: "Backend project",
      })

      const listResponse = await request(createApp())
        .get(path)
        .set("Authorization", authorization)

      expect(listResponse.status).toBe(200)
      expect(listResponse.body.projects).toHaveLength(1)
      expect(listResponse.body.projects[0].id).toBe(
        createResponse.body.project.id,
      )
    },
    30_000,
  )

  it(
    "blocks a user who is not a member of the organization",
    async () => {
      const owner = await createRegisteredUser()
      const otherUser = await createRegisteredUser()
      const path = projectsPath(owner.organizationId)

      const createResponse = await request(createApp())
        .post(path)
        .set("Authorization", `Bearer ${owner.accessToken}`)
        .send({ name: "Private project" })

      expect(createResponse.status).toBe(201)

      const listResponse = await request(createApp())
        .get(path)
        .set("Authorization", `Bearer ${otherUser.accessToken}`)

      expect(listResponse.status).toBe(403)
      expect(listResponse.body.error.code).toBe(
        "ORGANIZATION_MEMBERSHIP_REQUIRED",
      )
    },
    30_000,
  )
})