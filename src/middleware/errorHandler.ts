import { Request, Response, NextFunction } from "express";

// GLOBAL ERROR HANDLING

// Custom error class with status code
export class AppError extends Error {
  statusCode: number;
  
  constructor(message: string, statusCode: number = 500) {
    super(message);
    this.statusCode = statusCode;
    this.name = "AppError";
  }
}

// Common error factory functions
export const NotFoundError = (resource: string) => 
  new AppError(`${resource} not found`, 404);

export const UnauthorizedError = (message = "Unauthorized") => 
  new AppError(message, 401);

export const ForbiddenError = (message = "Access denied") => 
  new AppError(message, 403);

export const BadRequestError = (message: string) => 
  new AppError(message, 400);

export const ConflictError = (message: string) => 
  new AppError(message, 409);

// ---------- GLOBAL ERROR MIDDLEWARE ----------
// Must be registered LAST in Express app
// Catches all errors thrown in routes

export function globalErrorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) {
  console.error("Error:", err);

  // Handle our custom AppError
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      statusCode: err.statusCode,
      timestamp: new Date().toISOString(),
    });
  }

  // Handle Prisma errors
  if (err.name === "PrismaClientKnownRequestError") {
    const prismaError = err as any;
    
    // Unique constraint violation
    if (prismaError.code === "P2002") {
      return res.status(409).json({
        error: `Duplicate value for: ${prismaError.meta?.target?.join(", ")}`,
        statusCode: 409,
        timestamp: new Date().toISOString(),
      });
    }
    
    // Foreign key constraint violation
    if (prismaError.code === "P2003") {
      return res.status(400).json({
        error: "Referenced record does not exist",
        statusCode: 400,
        timestamp: new Date().toISOString(),
      });
    }
    
    // Record not found
    if (prismaError.code === "P2025") {
      return res.status(404).json({
        error: "Record not found",
        statusCode: 404,
        timestamp: new Date().toISOString(),
      });
    }
  }

  // Handle JWT errors
  if (err.name === "JsonWebTokenError") {
    return res.status(401).json({
      error: "Invalid token",
      statusCode: 401,
      timestamp: new Date().toISOString(),
    });
  }

  // Default: Internal server error
  // Don't expose internal error details in production
  return res.status(500).json({
    error: process.env.NODE_ENV === "production" 
      ? "Internal server error" 
      : err.message,
    statusCode: 500,
    timestamp: new Date().toISOString(),
  });
}

// ---------- ASYNC WRAPPER ----------
// Wraps async route handlers to catch errors automatically
// Without this, will need try/catch in every route

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}