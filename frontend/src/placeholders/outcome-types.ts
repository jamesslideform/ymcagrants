/**
 * Placeholder outcome types for the program detail page's Outcome table.
 *
 * Outcomes don't record a type or goal yet, so every outcome is shown as one of
 * these. Each entry is complete — type, logo, description, goal, and result —
 * so no cell in the table is ever empty. Where an outcome has its own
 * description or result, that real value is shown instead of the sample.
 *
 * Logos live in public/brand/helper_images for now; when they move to cloud
 * storage, only the `logo` paths change.
 *
 * Every sample describes a group, never a person, per the client-privacy rule
 * in the README.
 */

import type { OutcomeType } from "../types";

const LOGO_DIR = "/brand/helper_images";

export const OUTCOME_TYPES: readonly OutcomeType[] = [
  {
    type: "Academic Achievement",
    logo: `${LOGO_DIR}/academic_achievement.png`,
    description: "After-school tutoring and homework help for elementary students",
    goal: "80% of participants improve reading scores by one grade level",
    result: "84% of 120 participants improved by at least one grade level",
  },
  {
    type: "Career Readiness",
    logo: `${LOGO_DIR}/career_readiness.png`,
    description: "Job-skills workshops and mentoring for teens ages 15–18",
    goal: "60 teens complete the program and build a résumé",
    result: "64 teens completed the program; 22 secured summer jobs",
  },
  {
    type: "Child Protection",
    logo: `${LOGO_DIR}/child_protection.png`,
    description: "Abuse-prevention training for staff and volunteers",
    goal: "Train 100% of youth-facing staff and volunteers",
    result: "All 215 youth-facing staff and volunteers certified",
  },
  {
    type: "Financial Assistance",
    logo: `${LOGO_DIR}/financial_assistance.png`,
    description: "Membership and program scholarships for income-qualified families",
    goal: "Provide 250 scholarships",
    result: "Awarded 276 scholarships across 4 branches",
  },
  {
    type: "Health Enhancement",
    logo: `${LOGO_DIR}/health_enhancement.png`,
    description: "Diabetes-prevention classes for adults at risk",
    goal: "Participants reduce body weight by 5% on average",
    result: "Average weight reduction of 5.8% across 48 participants",
  },
  {
    type: "Mental Health",
    logo: `${LOGO_DIR}/mental_health.png`,
    description: "Peer support groups and mindfulness sessions for teens",
    goal: "75% of participants report reduced stress",
    result: "79% of 90 participants reported reduced stress",
  },
  {
    type: "Reach",
    logo: `${LOGO_DIR}/reach.png`,
    description: "Mobile programming at community centers in underserved neighborhoods",
    goal: "Serve 500 residents in new locations",
    result: "Served 538 residents across 6 new locations",
  },
  {
    type: "Social-Emotional Preparedness",
    logo: `${LOGO_DIR}/social_emotional_preparedness.png`,
    description: "Kindergarten-readiness camp focused on social and emotional skills",
    goal: "85% of children rated ready for kindergarten",
    result: "88% of 65 children rated ready for kindergarten",
  },
  {
    type: "Social Responsibility",
    logo: `${LOGO_DIR}/social_responsibility.png`,
    description: "Youth-led community service projects",
    goal: "Complete 1,000 volunteer hours",
    result: "Youth volunteers logged 1,240 hours on 18 projects",
  },
  {
    type: "Strengthening Community",
    logo: `${LOGO_DIR}/strengthening_community.png`,
    description: "Neighborhood events and partnerships with local organizations",
    goal: "Host 12 community events",
    result: "Hosted 14 events with 2,100 total attendees",
  },
  {
    type: "Strengthening Families",
    logo: `${LOGO_DIR}/strengthening_families.png`,
    description: "Parenting workshops and family activity nights",
    goal: "150 families attend at least three sessions",
    result: "162 families attended three or more sessions",
  },
];

/**
 * The placeholder type for one outcome. Picked from its ID, so the same
 * outcome always shows the same type, on every page load.
 */
export function placeholderOutcomeType(outcomeId: string): OutcomeType {
  let hash = 0;
  for (const char of outcomeId) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return OUTCOME_TYPES[hash % OUTCOME_TYPES.length];
}
