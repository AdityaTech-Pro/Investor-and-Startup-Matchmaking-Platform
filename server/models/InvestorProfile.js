import mongoose from 'mongoose';

const investorProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    fullName: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    linkedIn: { type: String, trim: true, default: '' },
    organization: { type: String, trim: true, default: '' },

    investorType: { type: String, trim: true, default: '' },
    isAccredited: { type: String, trim: true, default: '' },

    preferredIndustries: { type: [String], default: [] },
    preferredStages: { type: [String], default: [] },
    ticketSize: { type: String, trim: true, default: '' },
    preferredGeographies: { type: [String], default: [] },
    investmentModel: { type: String, trim: true, default: '' },
    coInvestmentInterest: { type: String, trim: true, default: '' },

    hasInvestedBefore: { type: String, trim: true, default: '' },
    numberOfInvestments: { type: String, trim: true, default: '' },
    portfolioHighlights: { type: String, trim: true, default: '' },
    portfolioLink: { type: String, trim: true, default: '' },

    riskAppetite: { type: String, trim: true, default: '' },
    investmentHorizon: { type: String, trim: true, default: '' },
    esgInterest: { type: String, trim: true, default: '' },

    availability: { type: [String], default: [] },
    preferredCommunication: { type: String, trim: true, default: '' },
    comments: { type: String, trim: true, default: '' },
  },
  {
    timestamps: true,
  }
);

const InvestorProfile = mongoose.model('InvestorProfile', investorProfileSchema);

export default InvestorProfile;
