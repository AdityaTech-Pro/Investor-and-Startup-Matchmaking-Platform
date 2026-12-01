import { OAuth2Client } from 'google-auth-library';
import User, { PUBLIC_REGISTRATION_ROLES, USER_ROLES } from '../models/User.js';
import { attachAuthToken, clearAuthCookie } from '../utils/generateToken.js';

let cachedGoogleClient = null;

const getGoogleClient = (clientId) => {
  if (!cachedGoogleClient) {
    cachedGoogleClient = new OAuth2Client(clientId);
  }
  return cachedGoogleClient;
};

/**
 * Helper to verify a Google ID token. Exported/overridable via req.app.locals if needed in tests.
 */
const verifyGoogleIdToken = async (req, idToken) => {
  if (typeof req.app?.locals?.verifyGoogleToken === 'function') {
    return req.app.locals.verifyGoogleToken(idToken);
  }

  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  if (!googleClientId) {
    const err = new Error('GOOGLE_CLIENT_ID is not configured on the server');
    err.statusCode = 500;
    throw err;
  }

  const client = getGoogleClient(googleClientId);
  const ticket = await client.verifyIdToken({
    idToken,
    audience: googleClientId,
  });

  return ticket.getPayload();
};

/**
 * POST /api/auth/register
 * Register a new user with hashed password and issue JWT.
 */
export const register = async (req, res, next) => {
  try {
    const { fullName, email, password, role } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    if (role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Cannot self-register with admin role',
      });
    }

    const assignedRole = role || 'user';
    if (!PUBLIC_REGISTRATION_ROLES.includes(assignedRole)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role selected',
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email already registered',
      });
    }

    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      password,
      role: assignedRole,
      authProvider: 'local',
      lastLoginAt: new Date(),
    });

    const token = attachAuthToken(res, user);

    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/login
 * Authenticate user with email and password and issue JWT.
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    if (!user.password) {
      return res.status(401).json({
        success: false,
        message: 'This account uses Google Sign-In. Please sign in with Google.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = attachAuthToken(res, user);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/google
 * Verify Google ID token, find or create user, and issue JWT.
 */
export const googleAuth = async (req, res, next) => {
  try {
    const idToken = req.body.token || req.body.credential;
    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: 'Google ID token is required',
      });
    }

    let payload;
    try {
      payload = await verifyGoogleIdToken(req, idToken);
    } catch (verifyErr) {
      if (verifyErr.statusCode === 500) {
        return next(verifyErr);
      }
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired Google token',
      });
    }

    if (!payload?.email || !payload.email_verified) {
      return res.status(401).json({
        success: false,
        message: 'Google account email is not verified',
      });
    }

    const normalizedEmail = payload.email.toLowerCase().trim();
    let user = await User.findOne({
      $or: [{ googleId: payload.sub }, { email: normalizedEmail }],
    });

    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      user = await User.create({
        fullName: payload.name?.trim() || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        googleId: payload.sub,
        avatar: payload.picture || '',
        authProvider: 'google',
        role: 'user',
        lastLoginAt: new Date(),
      });
    } else {
      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          message: 'Your account has been deactivated.',
        });
      }

      if (!user.googleId) {
        user.googleId = payload.sub;
      }
      if (!user.avatar && payload.picture) {
        user.avatar = payload.picture;
      }
      user.lastLoginAt = new Date();
      await user.save();
    }

    const token = attachAuthToken(res, user);

    return res.status(200).json({
      success: true,
      message: 'Google authentication successful',
      token,
      user: user.toSafeJSON(),
      isNewUser,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/logout
 * Clear authentication cookie.
 */
export const logout = (_req, res) => {
  clearAuthCookie(res);
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
};

/**
 * GET /api/auth/me
 * Return currently authenticated user profile.
 */
export const getCurrentUser = (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user.toSafeJSON(),
  });
};

/**
 * PATCH /api/auth/role
 * Allow authenticated user to choose startup or investor role during onboarding.
 */
export const updateOwnRole = async (req, res, next) => {
  try {
    const { role } = req.body;

    if (!['startup', 'investor'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Role must be either startup or investor',
      });
    }

    if (req.user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin role cannot be changed through onboarding',
      });
    }

    req.user.role = role;
    await req.user.save();

    const token = attachAuthToken(res, req.user);

    return res.status(200).json({
      success: true,
      message: 'Role updated successfully',
      token,
      user: req.user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/auth/users
 * Admin-only endpoint to list all registered users.
 */
export const getAllUsers = async (_req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: users.length,
      users: users.map((u) => u.toSafeJSON()),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/auth/users/:id/role
 * Admin-only endpoint to update a user's role or active status.
 */
export const adminUpdateUserRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role, isActive } = req.body;

    if (role !== undefined && !USER_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Role must be one of: ${USER_ROLES.join(', ')}`,
      });
    }

    if (id === req.user._id.toString()) {
      if (role !== undefined && role !== 'admin') {
        return res.status(400).json({
          success: false,
          message: 'Admins cannot remove their own admin role',
        });
      }
      if (isActive === false) {
        return res.status(400).json({
          success: false,
          message: 'Admins cannot deactivate their own account',
        });
      }
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    if (role !== undefined) {
      user.role = role;
    }
    if (typeof isActive === 'boolean') {
      user.isActive = isActive;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'User updated successfully',
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
};
