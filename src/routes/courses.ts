import { Router } from "express";
import { prisma } from "../../db";
import {
  CreateCourseSchema,
  UpdateCourseSchema,
  validate,
} from "../validators/schemas";
import { authMiddleware, requireRole } from "../middleware/auth";
import { asyncHandler, NotFoundError, ForbiddenError } from "../middleware/errorHandler";

// COURSE ROUTES

const router = Router();

// ---------- GET /courses ----------
// List all courses (PUBLIC - no auth required)

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const courses = await prisma.course.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        instructor: {
          select: { id: true, name: true, email: true },
        },
        _count: {
          select: { lessons: true },
        },
      },
    });

    res.json(courses);
  })
);

// ---------- GET /courses/:id ----------
// Get single course with all lessons (PUBLIC)

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        instructor: {
          select: { id: true, name: true, email: true },
        },
        lessons: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!course) {
      throw NotFoundError("Course");
    }

    res.json(course);
  })
);

// ---------- POST /courses ----------
// Create a new course (INSTRUCTOR only)

router.post(
  "/",
  authMiddleware,                    // Must be logged in
  requireRole("INSTRUCTOR"),         // Must be instructor
  validate(CreateCourseSchema),      // Validate body
  asyncHandler(async (req, res) => {
    const { title, description, price } = req.body;
    const instructorId = req.userId!;  // Set by authMiddleware

    const course = await prisma.course.create({
      data: {
        title,
        description,
        price,
        instructorId,
      },
      include: {
        instructor: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    res.status(200).json(course);
  })
);

// ---------- PATCH /courses/:id ----------
// Update course (Owner INSTRUCTOR only)

router.patch(
  "/:id",
  authMiddleware,
  requireRole("INSTRUCTOR"),
  validate(UpdateCourseSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.userId!;

    // First check if course exists and user owns it
    const existingCourse = await prisma.course.findUnique({
      where: { id },
    });

    if (!existingCourse) {
      throw NotFoundError("Course");
    }

    // Authorization: only the instructor who created can update
    if (existingCourse.instructorId !== userId) {
      throw ForbiddenError("You can only update your own courses");
    }

    // Update course
    const course = await prisma.course.update({
      where: { id },
      data: req.body,  // Only validated fields from UpdateCourseSchema
      include: {
        instructor: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    res.json(course);
  })
);

// ---------- DELETE /courses/:id ----------
// Delete course (Owner INSTRUCTOR only)

router.delete(
  "/:id",
  authMiddleware,
  requireRole("INSTRUCTOR"),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.userId!;

    const existingCourse = await prisma.course.findUnique({
      where: { id },
    });

    if (!existingCourse) {
      throw NotFoundError("Course");
    }

    if (existingCourse.instructorId !== userId) {
      throw ForbiddenError("You can only delete your own courses");
    }

    // Delete course (lessons auto-deleted due to onDelete: Cascade)
    await prisma.course.delete({
      where: { id },
    });

    res.json({ message: "Course deleted" });
  })
);

// ---------- GET /courses/:id/lessons ----------
// Get all lessons for a course (PUBLIC)

router.get(
  "/:courseId/lessons",
  asyncHandler(async (req, res) => {
    const { courseId } = req.params;

    // Verify course exists
    const course = await prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw NotFoundError("Course");
    }

    const lessons = await prisma.lesson.findMany({
      where: { courseId },
      orderBy: { createdAt: "asc" },
    });

    res.json(lessons);
  })
);

// ---------- GET /courses/:id/stats ----------
// Get course statistics (PUBLIC)

router.get(
  "/:id/stats",
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        _count: {
          select: { purchases: true },
        },
      },
    });

    if (!course) {
      throw NotFoundError("Course");
    }

    const totalPurchases = course._count.purchases;
    const totalRevenue = totalPurchases * course.price;

    res.json({
      courseId: id,
      courseTitle: course.title,
      price: course.price,
      totalPurchases,
      totalRevenue,
    });
  })
);

export default router;