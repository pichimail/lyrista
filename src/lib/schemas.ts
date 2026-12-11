import { z } from "zod";

const email = z.email("Enter a valid email");

export const newsletterSchema = z.object({
  email,
  source: z.string().max(40).optional(),
});

export const CONTACT_TOPICS = [
  { value: "general", label: "General" },
  { value: "self-hosting", label: "Self-hosting" },
  { value: "api", label: "API" },
  { value: "press", label: "Press" },
  { value: "security", label: "Security" },
  { value: "legal", label: "Legal & privacy" },
] as const;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Your name, please").max(120),
  email,
  topic: z.enum(["general", "self-hosting", "api", "press", "security", "legal"]),
  message: z.string().trim().min(20, "At least 20 characters").max(5000, "5,000 characters max"),
  /** Honeypot — real people never see or fill this. */
  website: z.string().max(200).optional(),
});

export const signupSchema = z.object({
  name: z.string().trim().min(2, "At least 2 characters").max(80),
  email,
  password: z.string().min(10, "At least 10 characters").max(200),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password").max(200),
});

export type NewsletterInput = z.infer<typeof newsletterSchema>;
export type ContactInput = z.infer<typeof contactSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
