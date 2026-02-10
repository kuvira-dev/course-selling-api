import { Router } from "express";
import { prisma } from "../../db";
import { PurchaseCourseSchema, validate } from "../validators/schemas";
import { authMiddleware, requireRole } from "../middleware/auth";
import { asyncHandler, NotFoundError, ForbiddenError, ConflictError, BadRequestError } from "../middleware/errorHandler";

// PURCHASE ROUTES

const router = Router();

// ---------- POST /purchases ----------
// Purchase a course (STUDENT only)

router.post(
  "/purchases",
  authMiddleware,
  requireRole("STUDENT"),
  validate(PurchaseCourseSchema),
  asyncHandler(async (req, res) => {
    const { courseId } = req.body;
    const userId = req.userId!;

    // Verify course exists
    const course = await prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw NotFoundError("Course");
    }

    // Prevent purchasing your own course (edge case if roles change)
    if (course.instructorId === userId) {
      throw BadRequestError("Cannot purchase your own course");
    }

    // Use transaction to ensure atomicity
    // Realworld application : would process payment here too
    const purchase = await prisma.$transaction(async (tx) => {
      // Check for existing purchase
      const existingPurchase = await tx.purchase.findUnique({
        where: {
          userId_courseId: {  // Compound unique key
            userId,
            courseId,
          },
        },
      });

      if (existingPurchase) {
        throw ConflictError("You have already purchased this course");
      }

      // Create purchase record
      return tx.purchase.create({
        data: {
          userId,
          courseId,
        },
        include: {
          course: {
            select: {
              id: true,
              title: true,
              price: true,
            },
          },
        },
      });
    });

    res.status(200).json({
      message: "Course purchased successfully",
      purchase,
    });
  })
);

// ---------- GET /users/:id/purchases ----------
// Get all purchases for a user (owner or admin)

router.get(
  "/users/:id/purchases",
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { id: targetUserId } = req.params;
    const requesterId = req.userId!;

    // Users can only view their own purchases
    if (targetUserId !== requesterId) {
      throw ForbiddenError("You can only view your own purchases");
    }

    const purchases = await prisma.purchase.findMany({
      where: { userId: targetUserId },
      orderBy: { createdAt: "desc" },
      include: {
        course: {
          include: {
            instructor: {
              select: { id: true, name: true },
            },
            _count: {
              select: { lessons: true },
            },
          },
        },
      },
    });

    res.json(purchases);
  })
);

export default router;