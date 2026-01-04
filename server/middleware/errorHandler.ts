import { Request, Response, NextFunction } from "express";

/**
 * Base HTTP error class for application-specific errors.
 * Extend this class to create domain-specific errors.
 */
export class HttpError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public code?: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/**
 * 400 Bad Request - Invalid input or validation failure
 */
export class BadRequestError extends HttpError {
  constructor(message: string, code?: string) {
    super(400, message, code);
    this.name = "BadRequestError";
  }
}

/**
 * 401 Unauthorized - Authentication required
 */
export class UnauthorizedError extends HttpError {
  constructor(message = "Authentication required") {
    super(401, message, "UNAUTHORIZED");
    this.name = "UnauthorizedError";
  }
}

/**
 * 403 Forbidden - Insufficient permissions
 */
export class ForbiddenError extends HttpError {
  constructor(message = "Access denied") {
    super(403, message, "FORBIDDEN");
    this.name = "ForbiddenError";
  }
}

/**
 * 404 Not Found - Resource does not exist
 */
export class NotFoundError extends HttpError {
  constructor(resource = "Resource") {
    super(404, `${resource} not found`, "NOT_FOUND");
    this.name = "NotFoundError";
  }
}

/**
 * 409 Conflict - Resource conflict (e.g., duplicate, overlap)
 */
export class ConflictError extends HttpError {
  constructor(message: string, code = "CONFLICT") {
    super(409, message, code);
    this.name = "ConflictError";
  }
}

/**
 * Global error handler middleware.
 * Catches all errors and returns consistent JSON responses.
 */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error(`[Error] ${err.name}: ${err.message}`);
  
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
    return;
  }

  // Handle Zod validation errors
  if (err.name === "ZodError") {
    res.status(400).json({
      error: "Validation failed",
      code: "VALIDATION_ERROR",
    });
    return;
  }

  // Default to 500 for unknown errors
  res.status(500).json({
    error: "An unexpected error occurred",
    code: "INTERNAL_ERROR",
  });
}

/**
 * Async route handler wrapper to catch errors automatically.
 * Use this to wrap async route handlers.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void | Response>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
