// EXPRESS TYPE EXTENSIONS
// This file extends Express's built-in types to include our custom properties

import { Role } from "../../generated/prisma/client";

declare global {
  namespace Express {
    interface Request {
      // Added by authMiddleware after JWT verification
      userId?: string;
      role?: Role;
      
      // Added by validateQuery for pagination
      pagination?: {
        page: number;
        limit: number;
      };
    }
  }
}

// This export is required to make this a module
export {};