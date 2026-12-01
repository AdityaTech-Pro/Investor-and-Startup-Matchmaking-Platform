import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import User from '../models/User.js';
import InvestorProfile from '../models/InvestorProfile.js';
import StartupProfile from '../models/StartupProfile.js';

const parseArrayField = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed)
          ? parsed.map((item) => String(item).trim()).filter(Boolean)
          : [];
      } catch {
        return [];
      }
    }
    return trimmed
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
};

const parseBooleanField = (value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.toLowerCase() === 'true';
  return false;
};

const sanitizeInvestorPayload = (body) => ({
  fullName: body.fullName ?? '',
  email: body.email ?? '',
  phone: body.phone ?? '',
  linkedIn: body.linkedIn ?? '',
  organization: body.organization ?? '',
  investorType: body.investorType ?? '',
  isAccredited: body.isAccredited ?? '',
  preferredIndustries: parseArrayField(body.preferredIndustries),
  preferredStages: parseArrayField(body.preferredStages),
  ticketSize: body.ticketSize ?? '',
  preferredGeographies: parseArrayField(body.preferredGeographies),
  investmentModel: body.investmentModel ?? '',
  coInvestmentInterest: body.coInvestmentInterest ?? '',
  hasInvestedBefore: body.hasInvestedBefore ?? '',
  numberOfInvestments:
    body.numberOfInvestments !== undefined && body.numberOfInvestments !== null
      ? String(body.numberOfInvestments)
      : '',
  portfolioHighlights: body.portfolioHighlights ?? '',
  portfolioLink: body.portfolioLink ?? '',
  riskAppetite: body.riskAppetite ?? '',
  investmentHorizon: body.investmentHorizon ?? '',
  esgInterest: body.esgInterest ?? '',
  availability: parseArrayField(body.availability),
  preferredCommunication: body.preferredCommunication ?? '',
  comments: body.comments ?? '',
});

const sanitizeStartupPayload = (body, file) => {
  const payload = {
    startupName: body.startupName ?? '',
    websiteUrl: body.websiteUrl ?? '',
    founderNames: body.founderNames ?? '',
    email: body.email ?? '',
    phone: body.phone ?? '',
    linkedinProfiles: body.linkedinProfiles ?? '',
    numberOfFounders:
      body.numberOfFounders !== undefined && body.numberOfFounders !== null
        ? String(body.numberOfFounders)
        : '',
    teamSize:
      body.teamSize !== undefined && body.teamSize !== null ? String(body.teamSize) : '',
    founderBackground: body.founderBackground ?? '',
    previousStartupExperience: parseBooleanField(body.previousStartupExperience),
    teamSkills: parseArrayField(body.teamSkills),
    industry: parseArrayField(body.industry),
    problemStatement: body.problemStatement ?? '',
    productDescription: body.productDescription ?? '',
    businessModel: body.businessModel ?? '',
    techStack: body.techStack ?? '',
    startupStage: body.startupStage ?? '',
    monthlyRevenue: body.monthlyRevenue ?? '',
    activeUsers: body.activeUsers ?? '',
    fundingRaised: body.fundingRaised ?? '',
    customerRetention: body.customerRetention ?? '',
    growthRate: body.growthRate ?? '',
    fundingAmount: body.fundingAmount ?? '',
    useOfFunds: parseArrayField(body.useOfFunds),
    fundingRoundType: body.fundingRoundType ?? '',
    equityOffering: body.equityOffering ?? '',
    headquarters: body.headquarters ?? '',
    operatingMarkets: parseArrayField(body.operatingMarkets),
    expansionPlan: body.expansionPlan ?? '',
  };

  if (file) {
    payload.pitchDeck = {
      filename: file.filename,
      originalName: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      path: file.path,
    };
  }

  return payload;
};

/**
 * POST /api/forms/investor-form
 */
export const submitInvestorForm = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const data = sanitizeInvestorPayload(req.body);

    if (!data.fullName?.trim() || !data.email?.trim() || !data.investorType?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email, and investor type are required',
      });
    }

    const profile = await InvestorProfile.findOneAndUpdate(
      { userId },
      { $set: { ...data, userId } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { hasFilledForm: true },
      { new: true }
    );

    return res.status(201).json({
      success: true,
      message: 'Investor form submitted successfully',
      investor: profile,
      user: updatedUser?.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * PUT /api/forms/investor-form
 */
export const updateInvestorForm = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const data = sanitizeInvestorPayload(req.body);

    const profile = await InvestorProfile.findOneAndUpdate(
      { userId },
      { $set: { ...data, userId } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    await User.findByIdAndUpdate(userId, { hasFilledForm: true });

    return res.status(200).json({
      success: true,
      message: 'Investor profile updated successfully',
      investor: profile,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/forms/investor-form
 */
export const getAllInvestors = async (_req, res, next) => {
  try {
    const investors = await InvestorProfile.find().sort({ createdAt: -1 });
    return res.status(200).json(investors);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/forms/investor-form/user/:userId
 */
export const getInvestorByUserId = async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    const profile = await InvestorProfile.findOne({ userId });
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Investor profile not found' });
    }
    return res.status(200).json(profile);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/forms/investor-form/:id
 */
export const getInvestorById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid investor ID' });
    }
    const profile =
      (await InvestorProfile.findById(id)) || (await InvestorProfile.findOne({ userId: id }));
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Investor profile not found' });
    }
    return res.status(200).json(profile);
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/forms/startup-form
 */
export const submitStartupForm = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const data = sanitizeStartupPayload(req.body, req.file);

    if (!data.startupName?.trim() || !data.email?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Startup name and email are required',
      });
    }

    const profile = await StartupProfile.findOneAndUpdate(
      { userId },
      { $set: { ...data, userId } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { hasFilledForm: true },
      { new: true }
    );

    return res.status(201).json({
      success: true,
      message: 'Startup form submitted successfully',
      startup: profile,
      user: updatedUser?.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * PUT /api/forms/startup-form
 */
export const updateStartupForm = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const data = sanitizeStartupPayload(req.body, req.file);

    const profile = await StartupProfile.findOneAndUpdate(
      { userId },
      { $set: { ...data, userId } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    await User.findByIdAndUpdate(userId, { hasFilledForm: true });

    return res.status(200).json({
      success: true,
      message: 'Startup profile updated successfully',
      startup: profile,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * PUT /api/forms/startup-form/pitch-deck
 */
export const updateStartupPitchDeck = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Pitch deck file is required',
      });
    }

    const pitchDeck = {
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      path: req.file.path,
    };

    const profile = await StartupProfile.findOneAndUpdate(
      { userId: req.user._id },
      { $set: { pitchDeck } },
      { new: true }
    );

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Startup profile not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Pitch deck updated successfully',
      pitchDeck: profile.pitchDeck,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/forms/startup-form
 */
export const getAllStartups = async (_req, res, next) => {
  try {
    const startups = await StartupProfile.find().sort({ createdAt: -1 });
    return res.status(200).json(startups);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/forms/startup-form/user/:userId
 */
export const getStartupByUserId = async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    const profile = await StartupProfile.findOne({ userId });
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Startup profile not found' });
    }
    return res.status(200).json(profile);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/forms/startup-form/:id
 */
export const getStartupById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid startup ID' });
    }
    const profile =
      (await StartupProfile.findById(id)) || (await StartupProfile.findOne({ userId: id }));
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Startup profile not found' });
    }
    return res.status(200).json(profile);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/forms/startup-form/:id/pitch-deck
 */
export const downloadPitchDeck = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid startup ID' });
    }

    const profile = await StartupProfile.findById(id);
    if (!profile?.pitchDeck?.path) {
      return res.status(404).json({ success: false, message: 'Pitch deck not found' });
    }

    const resolvedPath = path.resolve(profile.pitchDeck.path);
    if (!fs.existsSync(resolvedPath)) {
      return res.status(404).json({ success: false, message: 'Pitch deck file missing' });
    }

    return res.download(resolvedPath, profile.pitchDeck.originalName || 'pitch-deck.pdf');
  } catch (err) {
    return next(err);
  }
};
