import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

// AUTHENTICATION MIDDLEWARE

// Define what's stored in the JWT payload
interface JwtPayload {
  userId: string;
  role: "STUDENT" | "INSTRUCTOR";
}

// Extend Express Request type to include our user data
// This is done in types/express.d.ts but written here for clarity
declare global {
  namespace Express {
    interface Request {
      userId?: string;
      role?: "STUDENT" | "INSTRUCTOR";
    }
  }
}

// ---------- AUTH MIDDLEWARE ----------
// Verifies JWT and attaches user info to request

export function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    // 1. Get token from Authorization header
    // Format: "Bearer <token>"
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({
        error: "No authorization header",
        statusCode: 401,
        timestamp: new Date().toISOString(),
      });
    }

    // 2. Extract token (remove "Bearer " prefix)
    const token = authHeader.split(" ")[1];
    
    if (!token) {
      return res.status(401).json({
        error: "No token provided",
        statusCode: 401,
        timestamp: new Date().toISOString(),
      });
    }

    // 3. Verify token
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error("JWT_SECRET not configured");
    }

    const decoded = jwt.verify(token, secret) as JwtPayload;

    // 4. Attach user info to request object
    // Now all subsequent middleware/routes can access req.userId
    req.userId = decoded.userId;
    req.role = decoded.role;

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({
        error: "Invalid token",
        statusCode: 401,
        timestamp: new Date().toISOString(),
      });
    }
    if (error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({
        error: "Token expired",
        statusCode: 401,
        timestamp: new Date().toISOString(),
      });
    }
    
    return res.status(500).json({
      error: "Authentication error",
      statusCode: 500,
      timestamp: new Date().toISOString(),
    });
  }
}

// ---------- ROLE GUARD MIDDLEWARE ----------
// Restricts access based on user role
// Usage: requireRole("INSTRUCTOR") or requireRole("STUDENT")

export function requireRole(...allowedRoles: Array<"STUDENT" | "INSTRUCTOR">) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Must be used AFTER authMiddleware
    if (!req.role) {
      return res.status(401).json({
        error: "Not authenticated",
        statusCode: 401,
        timestamp: new Date().toISOString(),
      });
    }

    if (!allowedRoles.includes(req.role)) {
      return res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(" or ")}`,
        statusCode: 403,
        timestamp: new Date().toISOString(),
      });
    }

    next();
  };
}

// ---------- HELPER: Generate JWT ----------
// Used in auth routes when user logs in

export function generateToken(userId: string, role: "STUDENT" | "INSTRUCTOR"): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET not configured");
  }

  return jwt.sign(
    { userId, role },
    secret,
    { expiresIn: "7d" }  // Token expires in 7 days
  );
}