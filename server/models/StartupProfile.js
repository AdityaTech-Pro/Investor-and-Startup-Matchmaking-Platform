import mongoose from 'mongoose';

const startupProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    startupName: { type: String, trim: true, default: '' },
    websiteUrl: { type: String, trim: true, default: '' },
    founderNames: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    linkedinProfiles: { type: String, trim: true, default: '' },

    numberOfFounders: { type: String, trim: true, default: '' },
    teamSize: { type: String, trim: true, default: '' },
    founderBackground: { type: String, trim: true, default: '' },
    previousStartupExperience: { type: Boolean, default: false },
    teamSkills: { type: [String], default: [] },

    industry: { type: [String], default: [] },
    problemStatement: { type: String, trim: true, default: '' },
    productDescription: { type: String, trim: true, default: '' },
    businessModel: { type: String, trim: true, default: '' },
    techStack: { type: String, trim: true, default: '' },
    startupStage: { type: String, trim: true, default: '' },

    monthlyRevenue: { type: String, trim: true, default: '' },
    activeUsers: { type: String, trim: true, default: '' },
    fundingRaised: { type: String, trim: true, default: '' },
    customerRetention: { type: String, trim: true, default: '' },
    growthRate: { type: String, trim: true, default: '' },

    fundingAmount: { type: String, trim: true, default: '' },
    useOfFunds: { type: [String], default: [] },
    fundingRoundType: { type: String, trim: true, default: '' },
    equityOffering: { type: String, trim: true, default: '' },
    pitchDeck: {
      filename: { type: String, default: '' },
      originalName: { type: String, default: '' },
      mimetype: { type: String, default: '' },
      size: { type: Number, default: 0 },
      path: { type: String, default: '' },
    },

    headquarters: { type: String, trim: true, default: '' },
    operatingMarkets: { type: [String], default: [] },
    expansionPlan: { type: String, trim: true, default: '' },
  },
  {
    timestamps: true,
  }
);

const StartupProfile = mongoose.model('StartupProfile', startupProfileSchema);

export default StartupProfile;
