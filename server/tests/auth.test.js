import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import createApp from '../app.js';
import User from '../models/User.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/investor_startup_auth_test';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key_for_auth_suite';
process.env.JWT_EXPIRES_IN = '1d';
process.env.NODE_ENV = 'test';

let server;
let baseUrl;
let app;

const request = async (path, { method = 'GET', body, headers = {} } = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => null);
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  return { status: res.status, data, headers: res.headers, setCookie };
};

describe('Authentication & Authorization API (/api/auth)', () => {
  before(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await User.deleteMany({});

    app = createApp();
    app.locals.verifyGoogleToken = async (token) => {
      if (token === 'valid_google_token') {
        return {
          sub: 'google-sub-12345',
          email: 'googleuser@example.com',
          email_verified: true,
          name: 'Google Founder',
          picture: 'https://example.com/avatar.png',
        };
      }
      throw new Error('Invalid Google token');
    };

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await User.deleteMany({});
    await mongoose.disconnect();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('GET /api/health returns ok', async () => {
    const res = await request('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.status, 'ok');
  });

  it('registers a user with bcrypt-hashed password and issues JWT + cookie', async () => {
    const res = await request('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Alice Startup',
        email: 'alice@startup.com',
        password: 'password123',
        role: 'startup',
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.data.success, true);
    assert.ok(res.data.token);
    assert.equal(res.data.user.email, 'alice@startup.com');
    assert.equal(res.data.user.role, 'startup');
    assert.equal(res.data.user.password, undefined);
    assert.ok(res.setCookie.some((c) => c.startsWith('token=')));

    const dbUser = await User.findOne({ email: 'alice@startup.com' }).select('+password');
    assert.ok(dbUser.password);
    assert.notEqual(dbUser.password, 'password123');
    assert.ok(dbUser.password.startsWith('$2'));
  });

  it('prevents duplicate registration and admin self-registration', async () => {
    const dup = await request('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Alice Duplicate',
        email: 'alice@startup.com',
        password: 'password123',
        role: 'startup',
      },
    });
    assert.equal(dup.status, 400);
    assert.match(dup.data.message, /already/i);

    const adminAttempt = await request('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Evil Admin',
        email: 'evil@admin.com',
        password: 'password123',
        role: 'admin',
      },
    });
    assert.equal(adminAttempt.status, 403);
  });

  it('validates registration input', async () => {
    const res = await request('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'A',
        email: 'not-an-email',
        password: '123',
      },
    });
    assert.equal(res.status, 400);
    assert.equal(res.data.success, false);
  });

  it('logs in with valid credentials and rejects invalid credentials', async () => {
    const bad = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'alice@startup.com', password: 'wrongpassword' },
    });
    assert.equal(bad.status, 401);

    const good = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'alice@startup.com', password: 'password123' },
    });
    assert.equal(good.status, 200);
    assert.ok(good.data.token);
    assert.equal(good.data.user.email, 'alice@startup.com');

    // Verify /me with Bearer token and with Cookie
    const meBearer = await request('/api/auth/me', {
      headers: { Authorization: `Bearer ${good.data.token}` },
    });
    assert.equal(meBearer.status, 200);
    assert.equal(meBearer.data.user.email, 'alice@startup.com');

    const cookiePair = good.setCookie[0].split(';')[0];
    const meCookie = await request('/api/auth/me', {
      headers: { Cookie: cookiePair },
    });
    assert.equal(meCookie.status, 200);
    assert.equal(meCookie.data.user.email, 'alice@startup.com');
  });

  it('rejects /api/auth/me without valid JWT', async () => {
    const noAuth = await request('/api/auth/me');
    assert.equal(noAuth.status, 401);

    const badToken = await request('/api/auth/me', {
      headers: { Authorization: 'Bearer invalid.jwt.token' },
    });
    assert.equal(badToken.status, 401);
  });

  it('authenticates with Google ID token and supports onboarding role selection', async () => {
    const badGoogle = await request('/api/auth/google', {
      method: 'POST',
      body: { token: 'invalid_google_token' },
    });
    assert.equal(badGoogle.status, 401);

    const googleRes = await request('/api/auth/google', {
      method: 'POST',
      body: { token: 'valid_google_token' },
    });
    assert.equal(googleRes.status, 200);
    assert.equal(googleRes.data.isNewUser, true);
    assert.equal(googleRes.data.user.role, 'user');
    assert.equal(googleRes.data.user.authProvider, 'google');

    // Google user cannot login with local password
    const localLogin = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'googleuser@example.com', password: 'anypassword' },
    });
    assert.equal(localLogin.status, 401);

    // Update onboarding role to investor
    const roleRes = await request('/api/auth/role', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${googleRes.data.token}` },
      body: { role: 'investor' },
    });
    assert.equal(roleRes.status, 200);
    assert.equal(roleRes.data.user.role, 'investor');

    // Rejects upgrading to admin via onboarding role endpoint
    const escalate = await request('/api/auth/role', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${googleRes.data.token}` },
      body: { role: 'admin' },
    });
    assert.equal(escalate.status, 400);
  });

  it('enforces role-based authorization (user vs admin)', async () => {
    const regularReg = await request('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Regular User',
        email: 'regular@example.com',
        password: 'password123',
      },
    });
    assert.equal(regularReg.status, 201);
    assert.equal(regularReg.data.user.role, 'user');

    // Regular user cannot access admin endpoints
    const forbidden = await request('/api/auth/users', {
      headers: { Authorization: `Bearer ${regularReg.data.token}` },
    });
    assert.equal(forbidden.status, 403);

    // Create an admin user directly in DB and log in
    await User.create({
      fullName: 'Platform Admin',
      email: 'admin@example.com',
      password: 'adminPassword123',
      role: 'admin',
    });

    const adminLogin = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@example.com', password: 'adminPassword123' },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, 'admin');

    const usersRes = await request('/api/auth/users', {
      headers: { Authorization: `Bearer ${adminLogin.data.token}` },
    });
    assert.equal(usersRes.status, 200);
    assert.ok(usersRes.data.count >= 3);

    const promoteRes = await request(`/api/auth/users/${regularReg.data.user._id}/role`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminLogin.data.token}` },
      body: { role: 'admin' },
    });
    assert.equal(promoteRes.status, 200);
    assert.equal(promoteRes.data.user.role, 'admin');
  });

  it('clears auth cookie on logout', async () => {
    const res = await request('/api/auth/logout', { method: 'POST' });
    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.ok(res.setCookie.some((c) => c.startsWith('token=;')));
  });
});
