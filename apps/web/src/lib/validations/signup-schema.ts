import { z } from "zod"

export const signupSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(2, "Enter at least 2 characters.")
    .max(120, "Organization name must be 120 characters or fewer."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .max(320),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters.")
    .max(128, "Password must be 128 characters or fewer."),
})

export type SignupFormValues = z.infer<typeof signupSchema>