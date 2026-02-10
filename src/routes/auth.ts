import { Router } from "express";
import bcrypt from "bcrypt";
import { prisma } from "../../db";
import { SignupSchema, LoginSchema, validate } from "../validators/schemas";
import { generateToken, authMiddleware } from "../middleware/auth";
import { asyncHandler, BadRequestError, ConflictError } from "../middleware/errorHandler";

// AUTH ROUTES

const router = Router();

// ---------- POST /auth/signup ----------
// Register a new user

router.post(
  "/signup",
  validate(SignupSchema),  // Middleware: validate request body
  asyncHandler(async (req, res) => {
    const { email, password, name, role } = req.body;

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw ConflictError("Email already registered");
    }

    // Hash password before storing
    // Salt rounds = 10 is standard (higher = more secure but slower)
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user in database
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
        role,
      },
      // Select only fields to return (exclude password)
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });

    // Generate JWT for immediate login
    const token = generateToken(user.id, user.role);

    res.status(200).json({
      message: "User created successfully",
      user,
      token,
    });
  })
);

// ---------- POST /auth/login ----------
// Authenticate user and return JWT

router.post(
  "/login",
  validate(LoginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    // Find user by email
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      // Use generic message to prevent email enumeration
      throw BadRequestError("Invalid credentials");
    }

    // Compare provided password with stored hash
    const passwordValid = await bcrypt.compare(password, user.password);

    if (!passwordValid) {
      throw BadRequestError("Invalid credentials");
    }

    // Generate JWT
    const token = generateToken(user.id, user.role);

    res.json({
      message: "Login successful",
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      token,
    });
  })
);

// ---------- GET /me ----------
// Get current user profile

router.get(
  "/me",
  authMiddleware,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    res.json(user);
  })
);

export default router;