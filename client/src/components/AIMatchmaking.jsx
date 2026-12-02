import React from 'react'
import './AIMatchmaking.css'
import AIMatchSphere from './AIMatchSphere'
import adityaFounderPhoto from '../assets/aditya-verma-founder.jpeg'
import anupamInvestorPhoto from '../assets/anupam-mittal-investor.png'

const exampleMatch = {
  founder: {
    label: 'STARTUP FOUNDER',
    name: 'Aditya Verma',
    designation: 'Startup Founder & CEO',
    organization: 'OceanSharks',
    country: 'India',
    photo: adityaFounderPhoto,
    sectionTitle: 'COUNTRY',
  },
  investor: {
    label: 'INVESTOR',
    name: 'Anupam Mittal',
    designation: 'Founder & CEO',
    organization: 'People Group',
    country: 'India',
    photo: anupamInvestorPhoto,
    sectionTitle: 'COUNTRY',
  },
  match: {
    percentage: 95,
    title: 'AI MATCH',
    description: 'Strong alignment across sector, stage, and growth goals.',
  },
}

function ProfileCard({ data, type }) {
  return (
    <article className={`ai-match__profile-card ai-match__profile-card--${type}`}>
      <span className="ai-match__profile-label">{data.label}</span>

      <div className="ai-match__portrait" aria-hidden="true">
        <img src={data.photo} alt="" className="ai-match__portrait-image" />
      </div>

      <div className="ai-match__profile-content">
        <h3>{data.name}</h3>
        <p className="ai-match__designation">{data.designation}</p>
        {data.organization && (
          <p className="ai-match__organization">{data.organization}</p>
        )}

        <div className="ai-match__divider" />

        <h4>{data.sectionTitle}</h4>
        <ul>
          <li>{data.country}</li>
        </ul>
      </div>
    </article>
  )
}

export default function AIMatchmaking({
  founder = exampleMatch.founder,
  investor = exampleMatch.investor,
  match = exampleMatch.match,
}) {
  return (
    <section className="ai-match-section" aria-labelledby="ai-match-heading">
      <div className="ai-match__intro">
        <span className="ai-match__eyebrow">SMARTER CONNECTIONS</span>
        <h2 id="ai-match-heading">AI-Powered Matchmaking</h2>
        <p>
          See how our platform brings the right startup and investor together
          based on shared goals, industries, and investment stages.
        </p>
      </div>

      <div className="ai-match__layout">
        <ProfileCard data={founder} type="founder" />

        <div className="ai-match__center">
          <AIMatchSphere title={match.title} />

          <div className="ai-match__result">
            <span className="ai-match__check" aria-hidden="true">✓</span>
            <div>
              <h3>{match.percentage}% Match</h3>
              <p>{match.description}</p>
              <span className="ai-match__example">Illustrative example</span>
            </div>
          </div>
        </div>

        <ProfileCard data={investor} type="investor" />
      </div>
    </section>
  )
}
