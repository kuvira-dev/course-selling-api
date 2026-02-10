import { z } from "zod";

// ZOD VALIDATION SCHEMAS
// Zod validates incoming data and infers TypeScript types
// Pattern: Define schema -> Export type -> Use in routes

// ---------- AUTH SCHEMAS ----------

export const SignupSchema = z.object({
  email: z
    .string()
    .email("Invalid email format"),      // Built-in email validation
  password: z
    .string()
    .min(6, "Password must be at least 6 characters"),
  name: z
    .string()
    .min(1, "Name is required"),
  role: z
    .enum(["STUDENT", "INSTRUCTOR"]),    // Must be one of these values
});

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Password is required"),
});

// Infer TypeScript types from schemas
// Gives type safety without writing types twice
export type SignupInput = z.infer<typeof SignupSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;

// ---------- COURSE SCHEMAS ----------

export const CreateCourseSchema = z.object({
  title: z
    .string()
    .min(1, "Title is required")
    .max(200, "Title too long"),
  description: z
    .string()
    .optional(),                          // Optional field
  price: z
    .number()
    .int("Price must be an integer")      // Store in cents
    .min(0, "Price cannot be negative"),
});

export const UpdateCourseSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  price: z.number().int().min(0).optional(),
});

export type CreateCourseInput = z.infer<typeof CreateCourseSchema>;
export type UpdateCourseInput = z.infer<typeof UpdateCourseSchema>;

// ---------- LESSON SCHEMAS ----------

export const CreateLessonSchema = z.object({
  title: z.string().min(1, "Title is required"),
  content: z.string().min(1, "Content is required"),
  courseId: z.string().uuid("Invalid course ID"),  // Must be valid UUID
});

export type CreateLessonInput = z.infer<typeof CreateLessonSchema>;

// ---------- PURCHASE SCHEMAS ----------

export const PurchaseCourseSchema = z.object({
  courseId: z.string().uuid("Invalid course ID"),
});

export type PurchaseCourseInput = z.infer<typeof PurchaseCourseSchema>;

// ---------- QUERY SCHEMAS (for pagination) ----------

export const PaginationSchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1))  // Transform string to number
    .pipe(z.number().min(1)),                            // Then validate as number
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 10))
    .pipe(z.number().min(1).max(100)),
});

export type PaginationInput = z.infer<typeof PaginationSchema>;

// ---------- VALIDATION HELPER ----------
// Reusable function to validate request body

import { Request, Response, NextFunction } from "express";

export function validate<T>(schema: z.ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    
    if (!result.success) {
      // Format Zod errors nicely
      const errors = result.error.errors.map((err) => ({
        field: err.path.join("."),
        message: err.message,
      }));
      
      return res.status(400).json({
        error: "Validation failed",
        details: errors,
        statusCode: 400,
        timestamp: new Date().toISOString(),
      });
    }
    
    // Attach validated data to request
    req.body = result.data;
    next();
  };
}

// Validate query params (for pagination)
export function validateQuery(schema: z.ZodType<any, any, any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);
    
    if (!result.success) {
      return res.status(400).json({
        error: "Invalid query parameters",
        statusCode: 400,
        timestamp: new Date().toISOString(),
      });
    }
    
    (req as any).pagination = result.data;
    next();
  };
}