import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import {
  downloadPitchDeck,
  getAllInvestors,
  getAllStartups,
  getInvestorById,
  getInvestorByUserId,
  getStartupById,
  getStartupByUserId,
  submitInvestorForm,
  submitStartupForm,
  updateInvestorForm,
  updateStartupForm,
  updateStartupPitchDeck,
} from '../controllers/formController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname).toLowerCase();
    cb(null, `pitch-${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(null, true);
    }
    const err = new Error('Only PDF and PowerPoint files are allowed');
    err.statusCode = 400;
    return cb(err);
  },
});

const router = express.Router();

// Investor form routes
router.post(
  '/investor-form',
  protect,
  authorizeRoles('investor', 'admin'),
  submitInvestorForm
);
router.put(
  '/investor-form',
  protect,
  authorizeRoles('investor', 'admin'),
  updateInvestorForm
);
router.get('/investor-form', protect, getAllInvestors);
router.get('/investor-form/user/:userId', protect, getInvestorByUserId);
router.get('/investor-form/:id', protect, getInvestorById);

// Startup form routes
router.post(
  '/startup-form',
  protect,
  authorizeRoles('startup', 'admin'),
  upload.single('pitchDeck'),
  submitStartupForm
);
router.put(
  '/startup-form',
  protect,
  authorizeRoles('startup', 'admin'),
  updateStartupForm
);
router.put(
  '/startup-form/pitch-deck',
  protect,
  authorizeRoles('startup', 'admin'),
  upload.single('pitchDeck'),
  updateStartupPitchDeck
);
router.get('/startup-form', protect, getAllStartups);
router.get('/startup-form/user/:userId', protect, getStartupByUserId);
router.get('/startup-form/:id/pitch-deck', protect, downloadPitchDeck);
router.get('/startup-form/:id', protect, getStartupById);

export default router;
