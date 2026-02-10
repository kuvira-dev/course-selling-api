import { Router } from "express";
import { prisma } from "../../db";
import { CreateLessonSchema, validate } from "../validators/schemas";
import { authMiddleware, requireRole } from "../middleware/auth";
import { asyncHandler, NotFoundError, ForbiddenError } from "../middleware/errorHandler";

// LESSON ROUTES

const router = Router();

// ---------- POST /lessons ----------
// Create a lesson (INSTRUCTOR who owns the course only)

router.post(
  "/",
  authMiddleware,
  requireRole("INSTRUCTOR"),
  validate(CreateLessonSchema),
  asyncHandler(async (req, res) => {
    const { title, content, courseId } = req.body;
    const userId = req.userId!;

    // Find course and verify ownership
    const course = await prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw NotFoundError("Course");
    }

    // Only the course instructor can add lessons
    if (course.instructorId !== userId) {
      throw ForbiddenError("You can only add lessons to your own courses");
    }

    const lesson = await prisma.lesson.create({
      data: {
        title,
        content,
        courseId,
      },
    });

    res.status(200).json(lesson);
  })
);

export default router;