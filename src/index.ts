import express from "express";
import { globalErrorHandler } from "./middleware/errorHandler";

// Import routes
import authRoutes from "./routes/auth";
import courseRoutes from "./routes/courses";
import lessonRoutes from "./routes/lessons";
import purchaseRoutes from "./routes/purchases";

// APPLICATION SETUP

const app = express();

// ---------- MIDDLEWARE ----------

// Parse JSON bodies
app.use(express.json());

// Simple request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// ---------- ROUTES ----------

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Mount route modules
app.use("/auth", authRoutes);           // /auth/signup, /auth/login
app.use("/", authRoutes);               // /me
app.use("/courses", courseRoutes);      // /courses, /courses/:id, etc.
app.use("/lessons", lessonRoutes);      // /lessons
app.use("/", purchaseRoutes);           // /purchases, /users/:id/purchases

// ---------- ERROR HANDLING ----------

// 404 handler for unmatched routes
app.use((req, res) => {
  res.status(404).json({
    error: "Route not found",
    statusCode: 404,
    timestamp: new Date().toISOString(),
  });
});

// Global error handler (MUST be last)
app.use(globalErrorHandler);

// ---------- SERVER ----------

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(` Server running on http://localhost:${PORT}`);
  console.log(` API Documentation:`);
  console.log(`   POST /auth/signup    - Register user`);
  console.log(`   POST /auth/login     - Login`);
  console.log(`   GET  /courses        - List courses`);
  console.log(`   POST /courses        - Create course (instructor)`);
  console.log(`   GET  /courses/:id    - Get course with lessons`);
  console.log(`   POST /lessons        - Create lesson (instructor)`);
  console.log(`   POST /purchases      - Buy course (student)`);
});

export default app;