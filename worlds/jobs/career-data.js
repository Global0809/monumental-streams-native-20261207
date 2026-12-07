// Fictional London employers and candidate histories for the Phase 5 walkthrough.
export const arrangements = ["On-site", "Hybrid", "Remote"];
export const sectors = ["Creative", "Events", "Music", "Operations", "Technology", "Trades"];
export const stages = ["Saved", "Drafting", "Ready to apply", "Applied", "Interview", "Closed"];
export const employerStages = ["New", "In review", "Interview", "Closed"];

export const sampleProfile = {
  name: "Avery Morgan",
  email: "avery.morgan@example.com",
  location: "London",
  summary: "Operations coordinator with experience in public-facing venues, stock handovers and training new team members.",
  experience: [
    { id: "example-work", role: "Operations coordinator", organisation: "Example Hall", dates: "2022–2025",
      detail: "Coordinated weekly rotas and shift handovers for six people. Briefed new colleagues and prepared inventory for weekend events." }
  ],
  evidence: [
    { id: "example-a", skill: "Shift scheduling", detail: "Managed a weekly rota and resolved cover for a six-person front-of-house team." },
    { id: "example-b", skill: "Inventory operations", detail: "Prepared venue stock and equipment checklists ahead of weekend events." },
    { id: "example-c", skill: "Team coaching", detail: "Created a one-page induction checklist and used it to train new starters on venue handovers." },
    { id: "example-d", skill: "Customer communication", detail: "Answered daily visitor enquiries and escalated access requests to the event coordinator." }
  ],
  qualifications: ""
};

export const roles = [
  {
    id: "venue-operations", title: "Venue Operations Coordinator", company: "Ember Hall", sector: "Operations",
    arrangement: "On-site", location: "South Bank, London", type: "Full-time",
    summary: "Keep a public arts venue moving from the first staff briefing through the final pack-down.",
    duties: ["Coordinate shift handovers and venue schedules.", "Prepare equipment and front-of-house briefings.", "Respond to visitor and team requests."],
    requirements: [
      { name: "Shift scheduling", accepted: ["Shift scheduling", "Rota planning", "Scheduling"], level: "Essential" },
      { name: "Venue logistics", accepted: ["Venue logistics", "Event logistics", "Inventory operations"], level: "Essential" },
      { name: "Customer communication", accepted: ["Customer communication", "Customer support", "Front of house"], level: "Essential" },
      { name: "First aid qualification", accepted: ["First aid qualification", "Emergency first aid at work"], level: "Preferred" }
    ],
    question: "Describe a time two teams needed the same space or equipment. How did you decide what happened first?",
    exercise: "Create a one-page event handover with coverage, equipment checks and escalation owners."
  },
  {
    id: "production-assistant", title: "Junior Production Assistant", company: "Brass Frame Studio", sector: "Creative",
    arrangement: "Hybrid", location: "Soho, London", type: "Entry level",
    summary: "Help a film production team organise shoot schedules, checklists and delivery materials.",
    duties: ["Track call sheets and production requests.", "Prepare kit checklists and handover notes.", "Log releases and archive signed approvals."],
    requirements: [
      { name: "Production scheduling", accepted: ["Production scheduling", "Shift scheduling", "Rota planning"], level: "Essential" },
      { name: "Equipment coordination", accepted: ["Equipment coordination", "Inventory operations", "Event logistics"], level: "Essential" },
      { name: "Editorial or production portfolio", accepted: ["Editorial portfolio", "Production portfolio"], level: "Preferred" }
    ],
    question: "How would you communicate a late schedule change on a day with several suppliers and performers?",
    exercise: "Write a short, clear schedule update with confirmed timing, next steps and a contact for questions."
  },
  {
    id: "visitor-access", title: "Visitor Access Coordinator", company: "Commonlight Gallery", sector: "Events",
    arrangement: "On-site", location: "King’s Cross, London", type: "Part-time",
    summary: "Help visitors plan accessible gallery visits and coordinate practical support with event staff.",
    duties: ["Respond to access enquiries.", "Prepare plain-language visit information.", "Coordinate arrangements with the front-of-house team."],
    requirements: [
      { name: "Customer communication", accepted: ["Customer communication", "Customer support", "Front of house"], level: "Essential" },
      { name: "Accessible service", accepted: ["Accessible service", "Access coordination", "Accessibility"], level: "Preferred" },
      { name: "Team briefing", accepted: ["Team briefing", "Team coaching", "Training"], level: "Essential" }
    ],
    question: "Talk through how you would handle an access request for an event you have never supported before.",
    exercise: "Draft a short visitor guide with entrance, noise, seating and contact details for an imaginary venue."
  },
  {
    id: "community-audio", title: "Community Audio Producer", company: "Riverline Radio", sector: "Music",
    arrangement: "Hybrid", location: "Deptford, London", type: "Contract",
    summary: "Help local storytellers turn interviews and sound recordings into broadcast-ready episodes.",
    duties: ["Arrange interviews and take field notes.", "Edit dialogue and organise audio assets.", "Coordinate approvals before recording guests."],
    requirements: [
      { name: "Interview planning", accepted: ["Interview planning", "Interview preparation", "Production scheduling"], level: "Essential" },
      { name: "Audio editing", accepted: ["Audio editing", "Podcast editing", "Sound editing"], level: "Essential" },
      { name: "Rights and releases", accepted: ["Rights and releases", "Release forms", "Consent handling"], level: "Preferred" }
    ],
    question: "How would you preserve a contributor’s meaning while shortening a long interview?",
    exercise: "Create a two-minute story edit from audio you own or have permission to use."
  },
  {
    id: "qa-apprentice", title: "Digital QA Apprentice", company: "Signal Workshop", sector: "Technology",
    arrangement: "Hybrid", location: "Whitechapel, London", type: "Apprenticeship",
    summary: "Learn how to test a real browser experience across devices, then record findings for the people improving it.",
    duties: ["Reproduce browser issues and record the steps.", "Follow accessibility and device checklists.", "Join a weekly skills session with the delivery team."],
    requirements: [
      { name: "Written issue reports", accepted: ["Written issue reports", "Customer communication", "Technical writing"], level: "Essential" },
      { name: "Browser testing", accepted: ["Browser testing", "QA testing", "Accessibility testing"], level: "Preferred" },
      { name: "Checklist-based work", accepted: ["Checklist-based work", "Inventory operations", "Quality control"], level: "Essential" }
    ],
    question: "How would you explain a web bug that happens only on some phone screens?",
    exercise: "Document three defects in a sample site, with device, reproduction steps and expected behaviour."
  },
  {
    id: "training-coordinator", title: "Learning and Training Coordinator", company: "Daymark Learning", sector: "Operations",
    arrangement: "Remote", location: "London team", type: "Full-time",
    summary: "Support mentors and new starters through practical learning sessions and accessible onboarding.",
    duties: ["Schedule sessions and keep training resources organised.", "Support new mentors.", "Collect feedback and relay unanswered questions to the teaching team."],
    requirements: [
      { name: "Team coaching", accepted: ["Team coaching", "Training", "Mentoring"], level: "Essential" },
      { name: "Learning administration", accepted: ["Learning administration", "Shift scheduling", "Scheduling"], level: "Essential" },
      { name: "Learning material design", accepted: ["Learning material design", "Instructional design"], level: "Preferred" }
    ],
    question: "What would you change if a training guide worked for experienced staff but confused new starters?",
    exercise: "Turn a work process you know into a short lesson with a practice task and a clear success check."
  },
  {
    id: "build-apprentice", title: "Exhibition Build Apprentice", company: "Kite Fabrication", sector: "Trades",
    arrangement: "On-site", location: "Bow, London", type: "Apprenticeship",
    summary: "Learn to build exhibition furniture, support installation days and keep shared materials organised.",
    duties: ["Support the crew on workshop preparation.", "Log shared tools and materials.", "Follow workshop induction and safety instructions."],
    requirements: [
      { name: "Materials coordination", accepted: ["Materials coordination", "Inventory operations", "Equipment coordination"], level: "Essential" },
      { name: "Workshop safety", accepted: ["Workshop safety", "Workplace safety", "H&S induction"], level: "Preferred" },
      { name: "Team handover", accepted: ["Team handover", "Shift scheduling", "Team briefing"], level: "Essential" }
    ],
    question: "What information would you pass to someone finishing an installation after you leave?",
    exercise: "Create a sample tools and materials inventory with a check-out procedure."
  },
  {
    id: "membership-assistant", title: "Membership Support Assistant", company: "Northlight Exchange", sector: "Events",
    arrangement: "Remote", location: "London team", type: "Part-time",
    summary: "Support community members as they join programmes, find events and resolve account questions.",
    duties: ["Respond to membership enquiries.", "Maintain shared help materials.", "Log issues for the programme team."],
    requirements: [
      { name: "Customer support", accepted: ["Customer support", "Customer communication", "Front of house"], level: "Essential" },
      { name: "Member record handling", accepted: ["Member record handling", "CRM", "Administration"], level: "Preferred" },
      { name: "Team handover", accepted: ["Team handover", "Shift scheduling", "Written issue reports"], level: "Essential" }
    ],
    question: "Describe how you would explain a confusing programme rule to a new member.",
    exercise: "Rewrite a short programme policy into a clear answer for a member’s help request."
  }
];

export const employerCandidates = [
  { id: "example-person-1", name: "Rory Okafor", role: "Venue Operations Coordinator",
    detail: "Provided a sample weekly rota and described a venue changeover for a public event." },
  { id: "example-person-2", name: "Sam Rivera", role: "Junior Production Assistant",
    detail: "Provided a course project call sheet and a kit checklist for a small studio shoot." },
  { id: "example-person-3", name: "Jo Ellis", role: "Visitor Access Coordinator",
    detail: "Described writing visitor information and coordinating seating requests." }
];
