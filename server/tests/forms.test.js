import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import createApp from '../app.js';
import User from '../models/User.js';
import InvestorProfile from '../models/InvestorProfile.js';
import StartupProfile from '../models/StartupProfile.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/investor_startup_forms_test';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key_for_forms_suite';
process.env.JWT_EXPIRES_IN = '1d';
process.env.NODE_ENV = 'test';

let server;
let baseUrl;

const jsonRequest = async (path, { method = 'GET', body, token } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
};

describe('Forms API (/api/forms)', () => {
  before(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await Promise.all([
      User.deleteMany({}),
      InvestorProfile.deleteMany({}),
      StartupProfile.deleteMany({}),
    ]);

    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      InvestorProfile.deleteMany({}),
      StartupProfile.deleteMany({}),
    ]);
    await mongoose.disconnect();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('submits investor form, marks hasFilledForm=true, and fetches profile', async () => {
    const reg = await jsonRequest('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Ian Investor',
        email: 'ian@investor.com',
        password: 'password123',
        role: 'investor',
      },
    });
    assert.equal(reg.status, 201);
    const token = reg.data.token;
    const userId = reg.data.user._id;

    // Unauthenticated request rejected
    const unauth = await jsonRequest('/api/forms/investor-form', {
      method: 'POST',
      body: { fullName: 'Ian Investor', email: 'ian@investor.com', investorType: 'Angel' },
    });
    assert.equal(unauth.status, 401);

    const submit = await jsonRequest('/api/forms/investor-form', {
      method: 'POST',
      token,
      body: {
        fullName: 'Ian Investor',
        email: 'ian@investor.com',
        phone: '9999999999',
        investorType: 'Angel',
        isAccredited: 'Yes',
        preferredIndustries: ['AI', 'Fintech'],
        preferredStages: ['Seed', 'MVP'],
        ticketSize: '$50K - $250K',
        preferredGeographies: ['India', 'US'],
        investmentModel: 'Equity',
        coInvestmentInterest: 'Yes',
        hasInvestedBefore: 'No',
        riskAppetite: 'Medium',
        investmentHorizon: '3-5 years',
        esgInterest: 'Yes',
        preferredCommunication: 'Email',
      },
    });

    assert.equal(submit.status, 201);
    assert.equal(submit.data.success, true);
    assert.equal(submit.data.user.hasFilledForm, true);
    assert.deepEqual(submit.data.investor.preferredIndustries, ['AI', 'Fintech']);

    const me = await jsonRequest('/api/auth/me', { token });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.hasFilledForm, true);

    const fetched = await jsonRequest(`/api/forms/investor-form/user/${userId}`, { token });
    assert.equal(fetched.status, 200);
    assert.equal(fetched.data.investorType, 'Angel');
  });

  it('submits startup form via FormData, marks hasFilledForm=true, and lists startups', async () => {
    const reg = await jsonRequest('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Sara Startup',
        email: 'sara@startup.com',
        password: 'password123',
        role: 'startup',
      },
    });
    assert.equal(reg.status, 201);
    const token = reg.data.token;
    const userId = reg.data.user._id;

    // Investor role cannot submit startup form
    const formData = new FormData();
    formData.append('startupName', 'NextGen AI');
    formData.append('founderNames', 'Sara Startup');
    formData.append('email', 'sara@startup.com');
    formData.append('industry', JSON.stringify(['AI/ML', 'SaaS']));
    formData.append('previousStartupExperience', 'true');
    formData.append('userId', userId);

    const res = await fetch(`${baseUrl}/api/forms/startup-form`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json();

    assert.equal(res.status, 201);
    assert.equal(data.success, true);
    assert.equal(data.user.hasFilledForm, true);
    assert.deepEqual(data.startup.industry, ['AI/ML', 'SaaS']);
    assert.equal(data.startup.previousStartupExperience, true);

    const listRes = await jsonRequest('/api/forms/startup-form', { token });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.data.length, 1);
    assert.equal(listRes.data[0].startupName, 'NextGen AI');
  });
});
