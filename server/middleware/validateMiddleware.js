import { validationResult } from 'express-validator';

/**
 * Formats express-validator errors into a consistent 400 response.
 */
export const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) {
    return next();
  }

  const formatted = errors.array().map((err) => ({
    field: err.path,
    message: err.msg,
  }));

  return res.status(400).json({
    success: false,
    message: formatted[0].message,
    errors: formatted,
  });
};
