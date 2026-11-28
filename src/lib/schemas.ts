import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address");
export const passwordSchema = z.string().min(8, "Password must be at least 8 characters").max(200);

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80),
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(["student", "instructor"]).default("student")
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password")
});

export const courseSchema = z.object({
  title: z.string().trim().min(4).max(120),
  subtitle: z.string().trim().max(200).optional().nullable(),
  description: z.string().trim().max(8000).optional().nullable(),
  category_id: z.string().uuid().optional().nullable(),
  level: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
  language: z.string().trim().max(20).default("en"),
  price_cents: z.coerce.number().int().min(0).max(10_000_000).default(0),
  outcomes: z.string().max(4000).optional().nullable(),
  requirements: z.string().max(4000).optional().nullable(),
  cover_url: z.string().max(500).optional().nullable(),
  promo_video_url: z.string().max(500).optional().nullable()
});

export const lessonSchema = z.object({
  title: z.string().trim().min(2).max(160),
  content: z.string().max(60_000).optional().nullable(),
  video_url: z.string().max(500).optional().nullable(),
  attachment_url: z.string().max(500).optional().nullable(),
  attachment_name: z.string().max(200).optional().nullable(),
  duration_minutes: z.coerce.number().int().min(1).max(600).default(10),
  is_preview: z.coerce.boolean().default(false)
});

export const questionSchema = z.object({
  type: z.enum(["mcq", "true_false", "short_answer"]),
  prompt: z.string().trim().min(3).max(2000),
  options: z.array(z.string().max(500)).max(8).default([]),
  correct_answer: z.string().trim().max(1000).optional().nullable(),
  points: z.coerce.number().int().min(1).max(100).default(1),
  explanation: z.string().max(2000).optional().nullable()
});

export const aiAssistSchema = z.object({
  kind: z.enum(["explain", "practice", "summarize", "qa", "study_plan", "gaps", "explain_answer", "feedback"]),
  courseId: z.string().uuid().optional(),
  lessonId: z.string().uuid().optional(),
  prompt: z.string().trim().min(2).max(4000)
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
