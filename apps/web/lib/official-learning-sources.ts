export interface OfficialLearningSource {
  id: "swayam" | "skill-india-digital";
  name: string;
  owner: string;
  country: "India";
  catalogUrl: string;
  bestFor: string;
  accessNote: string;
  reviewMode: "official-link-only";
  lastChecked: "2026-07-15";
}

// These exact links are maintained as a small reviewed registry. GoAbrooj
// links to the live official catalog and does not copy or republish its rows.
export const OFFICIAL_LEARNING_SOURCES: readonly OfficialLearningSource[] = [
  {
    id: "swayam",
    name: "SWAYAM",
    owner: "Ministry of Education, Government of India",
    country: "India",
    catalogUrl: "https://swayam.gov.in/search_courses",
    bestFor:
      "School, university, engineering, management, and professional study",
    accessNote:
      "Learning is generally free. A certificate or proctored examination may carry a fee; check the current course page.",
    reviewMode: "official-link-only",
    lastChecked: "2026-07-15",
  },
  {
    id: "skill-india-digital",
    name: "Skill India Digital Hub",
    owner:
      "Ministry of Skill Development and Entrepreneurship, Government of India",
    country: "India",
    catalogUrl: "https://www.skillindiadigital.gov.in/free-online-courses/",
    bestFor:
      "Job skills, digital skills, vocational learning, and career development",
    accessNote:
      "Use the official free-online-course filter and confirm provider, duration, assessment, and certificate terms on the current listing.",
    reviewMode: "official-link-only",
    lastChecked: "2026-07-15",
  },
] as const;
