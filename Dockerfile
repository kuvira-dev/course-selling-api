# ============================================
# DOCKERFILE FOR BUN + PRISMA APPLICATION
# ============================================

# ---------- Stage 1: Build ----------
# Install dependencies and generate Prisma client
FROM oven/bun:1 AS builder

WORKDIR /app

# Copy package files first (better caching)
COPY package.json bun.lockb* ./

# Install all dependencies (including devDependencies for Prisma)
RUN bun install --frozen-lockfile

# Copy Prisma schema
COPY prisma ./prisma

# Generate Prisma client
# This creates the client in ./generated/prisma/client
RUN bunx prisma generate

# Copy source code
COPY . .

# ---------- Stage 2: Production ----------
# Smaller image with only production dependencies
FROM oven/bun:1-slim AS production

WORKDIR /app

# Install OpenSSL (required by Prisma)
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

# Copy package files
COPY package.json bun.lockb* ./

# Install production dependencies only
RUN bun install --frozen-lockfile --production

# Copy generated Prisma client from builder
COPY --from=builder /app/generated ./generated

# Copy Prisma schema (needed for migrations)
COPY --from=builder /app/prisma ./prisma

# Copy source code
COPY --from=builder /app/src ./src
COPY --from=builder /app/db.ts ./db.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json

# Create non-root user for security
RUN groupadd --system --gid 1001 nodejs && \
    useradd --system --uid 1001 --gid nodejs --no-create-home bunuser
USER bunuser

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

# Start the application
CMD ["bun", "run", "src/index.ts"]