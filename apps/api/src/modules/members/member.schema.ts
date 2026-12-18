import { z } from "zod"

export const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(320),
})

export type AddMemberInput = z.infer<typeof addMemberSchema>