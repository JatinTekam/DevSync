import { randomUUID } from "node:crypto"
import { afterEach, describe, expect, it } from "vitest"
import request from "supertest"
import { createApp } from "../src/app.js"
import { prisma } from "../src/db/prisma.js"

const testEmails: string[] = []
const testOrganizationNames: string[] = []

async function createRegisteredUser() {
  const id = randomUUID()
  const email = `member-${id}@example.com`
  const password = "A-strong-test-password-2026"
  const organizationName = `Member Test Organization ${id}`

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
    email,
    accessToken: login.body.accessToken as string,
    organizationId: registration.body.organization.id as string,
  }
}

function membersPath(organizationId: string) {
  return `/api/v1/organizations/${organizationId}/members`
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

describe("organization members API", () => {
  it(
    "lets an owner add an existing user and list organization members",
    async () => {
      const owner = await createRegisteredUser()
      const teammate = await createRegisteredUser()
      const path = membersPath(owner.organizationId)
      const authorization = `Bearer ${owner.accessToken}`

      const addResponse = await request(createApp())
        .post(path)
        .set("Authorization", authorization)
        .send({ email: teammate.email })

      expect(addResponse.status).toBe(201)
      expect(addResponse.body.member).toMatchObject({
        role: "MEMBER",
        user: { email: teammate.email },
      })
      expect(addResponse.body.member.user).not.toHaveProperty("passwordHash")

      const listResponse = await request(createApp())
        .get(path)
        .set("Authorization", authorization)

      expect(listResponse.status).toBe(200)
      expect(
        listResponse.body.members.map(
          (member: { user: { email: string } }) => member.user.email,
        ),
      ).toEqual(expect.arrayContaining([owner.email, teammate.email]))
    },
    30_000,
  )

  it(
    "returns not found when the email has no DevSync account",
    async () => {
      const owner = await createRegisteredUser()

      const response = await request(createApp())
        .post(membersPath(owner.organizationId))
        .set("Authorization", `Bearer ${owner.accessToken}`)
        .send({ email: `missing-${randomUUID()}@example.com` })

      expect(response.status).toBe(404)
      expect(response.body.error.code).toBe("MEMBER_ACCOUNT_NOT_FOUND")
    },
    30_000,
  )

  it(
    "allows members to list teammates but not add members",
    async () => {
      const owner = await createRegisteredUser()
      const teammate = await createRegisteredUser()
      const path = membersPath(owner.organizationId)

      const addResponse = await request(createApp())
        .post(path)
        .set("Authorization", `Bearer ${owner.accessToken}`)
        .send({ email: teammate.email })

      expect(addResponse.status).toBe(201)

      const listResponse = await request(createApp())
        .get(path)
        .set("Authorization", `Bearer ${teammate.accessToken}`)

      expect(listResponse.status).toBe(200)
      expect(listResponse.body.members).toHaveLength(2)

      const deniedResponse = await request(createApp())
        .post(path)
        .set("Authorization", `Bearer ${teammate.accessToken}`)
        .send({ email: teammate.email })

      expect(deniedResponse.status).toBe(403)
      expect(deniedResponse.body.error.code).toBe(
        "ORGANIZATION_PERMISSION_REQUIRED",
      )
    },
    30_000,
  )
})