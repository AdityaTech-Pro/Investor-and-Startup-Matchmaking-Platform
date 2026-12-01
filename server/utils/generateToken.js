import jwt from 'jsonwebtoken';

const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Returns cookie configuration consistent across sign-in and logout.
 */
export const getAuthCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: COOKIE_MAX_AGE_MS,
    path: '/',
  };
};

/**
 * Signs a JWT containing the user ID and role.
 */
export const signAuthToken = (user) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not defined');
  }

  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
    },
    secret,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
};

/**
 * Issues a JWT, sets the HTTP-only auth cookie on the response, and returns the token.
 */
export const attachAuthToken = (res, user) => {
  const token = signAuthToken(user);
  res.cookie('token', token, getAuthCookieOptions());
  return token;
};

/**
 * Clears the HTTP-only auth cookie.
 */
export const clearAuthCookie = (res) => {
  const { maxAge: _ignored, ...clearOptions } = getAuthCookieOptions();
  res.clearCookie('token', clearOptions);
};
