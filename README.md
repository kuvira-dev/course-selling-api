# Course Selling API

A RESTful API for an online course marketplace where instructors can create and manage courses, and students can browse and purchase them. Built with Express.js, Prisma, and PostgreSQL.

## Tech Stack

- **Runtime:** Bun
- **Framework:** Express.js
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Auth:** JWT + bcrypt
- **Validation:** Zod
- **Language:** TypeScript


## API Endpoints

### Auth

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/signup` | No | Register (role: STUDENT or INSTRUCTOR) |
| POST | `/auth/login` | No | Login, returns JWT |
| GET | `/me` | Yes | Get current user profile |

### Courses

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| GET | `/courses` | No | — | List all courses |
| GET | `/courses/:id` | No | — | Get course with lessons |
| GET | `/courses/:id/lessons` | No | — | Get lessons for a course |
| GET | `/courses/:id/stats` | No | — | Get course stats (purchases, revenue) |
| POST | `/courses` | Yes | INSTRUCTOR | Create a course |
| PATCH | `/courses/:id` | Yes | INSTRUCTOR | Update own course |
| DELETE | `/courses/:id` | Yes | INSTRUCTOR | Delete own course |

### Lessons

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| POST | `/lessons` | Yes | INSTRUCTOR | Add lesson to own course |

### Purchases

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| POST | `/purchases` | Yes | STUDENT | Purchase a course |
| GET | `/users/:id/purchases` | Yes | STUDENT | View own purchase history |

### Health

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Server status |

## Authentication

All protected routes require a JWT token in the `Authorization` header:

```
Authorization: Bearer <token>
```

Tokens are returned on signup/login and expire in 7 days.

## Project Structure

```
src/
├── index.ts              # App entry point
├── middleware/
│   ├── auth.ts           # JWT verification & role checks
│   └── errorHandler.ts   # Global error handling
├── routes/
│   ├── auth.ts           # Auth endpoints
│   ├── courses.ts        # Course CRUD
│   ├── lessons.ts        # Lesson creation
│   └── purchases.ts      # Purchase endpoints
├── validators/
│   └── schemas.ts        # Zod validation schemas
└── types/
    └── express.d.ts      # Express type extensions
prisma/
├── schema.prisma         # Database schema
└── migrations/           # Migration history
db.ts                     # Prisma client setup
```

## Application Architecture

### Request Flow

```
Client Request
     │
     ▼
Express App (index.ts)
     │
     ├── JSON Parser (express.json)
     ├── Request Logger
     │
     ▼
Route Matching
     │
     ├── Public Routes ──────────────────────────► Handler ──► Response
     │   (GET /courses, GET /health)
     │
     └── Protected Routes
              │
              ▼
         authMiddleware ── verify JWT, attach userId & role to req
              │
              ▼
         requireRole ── check if user role is allowed (STUDENT / INSTRUCTOR)
              │
              ▼
         validate ── Zod schema validation on request body
              │
              ▼
         Route Handler ── business logic + Prisma DB calls
              │
              ▼
         Response (or Error)
              │
              ▼
         globalErrorHandler ── catches AppError, Prisma errors, JWT errors
```

### Database Schema (Entity Relationship)

```
┌──────────┐       1:N        ┌──────────┐       1:N        ┌──────────┐
│   User   │─────────────────►│  Course   │─────────────────►│  Lesson  │
│          │  (as instructor) │           │                   │          │
│ id       │                  │ id        │                   │ id       │
│ email    │                  │ title     │                   │ title    │
│ password │                  │ description│                  │ content  │
│ name     │                  │ price     │                   │ courseId │
│ role     │                  │ instructorId│                 └──────────┘
└──────────┘                  └──────────┘
     │                              │
     │           N:N                │
     │    (via Purchase table)      │
     │                              │
     │       ┌──────────┐          │
     └──────►│ Purchase │◄─────────┘
             │          │
             │ id       │
             │ userId   │    @@unique([userId, courseId])
             │ courseId  │    prevents duplicate purchases
             └──────────┘
```

### Key Design Decisions

- **Price in cents (Int)** — avoids floating-point precision issues with currency
- **UUID primary keys** — globally unique, no sequential ID enumeration
- **Cascade delete on Lessons** — deleting a course auto-deletes its lessons
- **Compound unique on Purchase** — database-level prevention of duplicate purchases
- **Single Prisma client instance** — shared across the app via `db.ts` to manage connection pooling
- **Middleware chaining** — auth → role → validation → handler keeps route logic clean
- **Custom AppError class** — consistent error shape across the entire API
- **asyncHandler wrapper** — eliminates repetitive try/catch in every route

## Learnings

### 1. JWT Authentication Flow
- The token carries `userId` and `role` in its payload, so the server doesn't need a session store — it's stateless
- `authMiddleware` decodes the token and attaches user info to `req`, making it available to all downstream handlers
- Using a generic "Invalid credentials" message on login prevents attackers from discovering which emails are registered (email enumeration)

### 2. Role-Based Access Control (RBAC)
- Roles (STUDENT, INSTRUCTOR) are stored in the database and embedded in the JWT
- `requireRole()` is a higher-order function — it returns middleware, which is a common Express pattern for configurable middleware
- Authorization goes beyond role checks: the course owner is verified before update/delete (`course.instructorId !== userId`)

### 3. Zod for Validation
- Zod schemas define validation rules and also infer TypeScript types (`z.infer<typeof Schema>`), so you write the shape once
- The `validate()` middleware runs `safeParse` and returns structured errors with field names and messages
- `.optional()` fields in `UpdateCourseSchema` allow partial updates (PATCH semantics)

### 4. Prisma ORM
- `include` and `select` control which related data is fetched — avoids over-fetching and keeps responses clean
- `_count` lets you get aggregate counts (like number of lessons) without loading all related records
- `@@unique([userId, courseId])` on Purchase creates a compound unique constraint enforced at the database level
- `onDelete: Cascade` on Lesson means the database handles cleanup automatically when a course is deleted
- Prisma transactions (`$transaction`) ensure atomicity — the duplicate-purchase check and creation happen as one unit

### 5. Error Handling Architecture
- A single `globalErrorHandler` at the end of the middleware chain catches everything
- Custom error classes (`NotFoundError`, `ForbiddenError`, etc.) are factory functions that create `AppError` instances with the right status code
- Prisma errors (P2002, P2003, P2025) are mapped to meaningful HTTP responses instead of exposing raw database errors
- In production, internal error messages are hidden (`"Internal server error"`) to avoid leaking implementation details

### 6. Express Patterns
- `asyncHandler` wraps async route handlers so that rejected promises automatically call `next(error)` — without it, unhandled promise rejections crash the server
- Routes are organized into separate files and mounted with `app.use("/prefix", router)` for modularity
- The 404 handler is registered after all routes, so it only triggers for genuinely unmatched paths
- `globalErrorHandler` must be registered last (Express identifies error middleware by its 4-parameter signature)

### 7. Security Practices
- Passwords are hashed with bcrypt (10 salt rounds) before storage — plaintext passwords never touch the database
- The password field is excluded from all query responses using Prisma's `select`
- JWT secrets are loaded from environment variables, not hardcoded
- Users can only access their own resources (own courses, own purchases) — checked in route handlers

