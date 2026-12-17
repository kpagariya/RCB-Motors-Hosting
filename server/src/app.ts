import { randomUUID } from "node:crypto";
import compression from "compression";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { pinoHttp } from "pino-http";
import { env, UPLOADS_DIR } from "./env.js";
import { logger } from "./lib/logger.js";
import { registerPublicSite } from "./lib/publicSite.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { apiRouter } from "./routes/index.js";

export const app = express();

if (env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.disable("x-powered-by");

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    // The built client uses a small inline theme script and Google Fonts;
    // everything else stays same-origin.
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:"],
        // Showroom pages embed Google Maps without an API key.
        frameSrc: ["'self'", "https://www.google.com", "https://maps.google.com"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"]
      }
    }
  })
);

// Gzip/Brotli-agnostic text compression for JS/CSS/HTML/JSON responses
// (image formats are already compressed and are passed through untouched).
app.use(compression());

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
  })
);

app.use(
  pinoHttp({
    logger,
    genReqId: (req, res) => {
      const id = randomUUID();
      res.setHeader("x-request-id", id);
      return id;
    },
    autoLogging: {
      ignore: (req) => req.url === "/api/health"
    },
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    }
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

app.use(
  "/uploads",
  express.static(UPLOADS_DIR, {
    maxAge: env.NODE_ENV === "production" ? "7d" : 0,
    fallthrough: true,
    index: false,
    setHeaders: (res) => {
      // Uploaded filenames are unique per upload (timestamp + random), so
      // their bytes never change under a given URL — cache them immutably.
      if (env.NODE_ENV === "production") {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      }
    }
  })
);

// express.static above uses fallthrough, so a missing upload file would
// otherwise reach the SPA fallback and be served index.html with a 200,
// silently masking broken images. Anything under /uploads that reaches
// this point does not exist on disk.
app.use("/uploads", (_req, res) => {
  res.status(404).json({
    error: { code: "NOT_FOUND", message: "Image not found." }
  });
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  // Generous for normal browsing/API use (each public page issues several
  // seeded queries); login and public-form limiters stay strict below.
  limit: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === "/health",
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests. Please try again in a few minutes."
      }
    });
  }
});

app.use("/api", apiLimiter, apiRouter);

// Built client + vehicle link previews + sitemap/robots (production build).
registerPublicSite(app);

app.use(notFoundHandler);
app.use(errorHandler);
