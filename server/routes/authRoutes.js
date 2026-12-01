import express from 'express';
import rateLimit from 'express-rate-limit';
import { body, param } from 'express-validator';
import {
  adminUpdateUserRole,
  getAllUsers,
  getCurrentUser,
  googleAuth,
  login,
  logout,
  register,
  updateOwnRole,
} from '../controllers/authController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';
import { handleValidationErrors } from '../middleware/validateMiddleware.js';
import { USER_ROLES } from '../models/User.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 20 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.',
  },
});

const registerValidation = [
  body('fullName')
    .trim()
    .notEmpty()
    .withMessage('Full name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  body('role')
    .optional()
    .isIn(USER_ROLES)
    .withMessage(`Role must be one of: ${USER_ROLES.join(', ')}`),
  handleValidationErrors,
];

const loginValidation = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  handleValidationErrors,
];

const googleAuthValidation = [
  body()
    .custom((value) => Boolean(value?.token || value?.credential))
    .withMessage('Google ID token is required'),
  handleValidationErrors,
];

const onboardingRoleValidation = [
  body('role')
    .trim()
    .isIn(['startup', 'investor'])
    .withMessage('Role must be either startup or investor'),
  handleValidationErrors,
];

const adminUpdateUserValidation = [
  param('id').isMongoId().withMessage('Invalid user ID'),
  body('role')
    .optional()
    .isIn(USER_ROLES)
    .withMessage(`Role must be one of: ${USER_ROLES.join(', ')}`),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean'),
  handleValidationErrors,
];

// Public authentication endpoints
router.post('/register', authLimiter, registerValidation, register);
router.post('/login', authLimiter, loginValidation, login);
router.post('/google', authLimiter, googleAuthValidation, googleAuth);
router.post('/logout', logout);

// Authenticated user endpoints
router.get('/me', protect, getCurrentUser);
router.patch('/role', protect, onboardingRoleValidation, updateOwnRole);

// Admin role-based authorization endpoints
router.get('/users', protect, authorizeRoles('admin'), getAllUsers);
router.patch(
  '/users/:id/role',
  protect,
  authorizeRoles('admin'),
  adminUpdateUserValidation,
  adminUpdateUserRole
);

export default router;
