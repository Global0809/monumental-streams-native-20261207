export const railStops = [
  'Depart', 'Find jobs', 'Match skills', 'Build a résumé', 'Track applications', 'Recruit', 'Career Hub'
];

export const tracks = {
  candidate: {
    label: 'Candidate line', color: '#f0c48a', tools: ['compare', 'plan', 'rehearsal', 'schedule']
  },
  employer: {
    label: 'Employer line', color: '#8fd8ff', tools: ['review', 'interview-kit', 'pipeline', 'employer-case']
  },
  finance: {
    label: 'Finance line', color: '#b6e3a1', tools: ['runway', 'break-even', 'collections', 'revenue']
  }
};

export const destinations = {
  'inside-job': ['Inside the Job', './immersive/workplace.html', 'Step inside an edit suite or a theatre and explore tools the role uses'],
  'city-search': ['City search', './immersive/city.html', 'Find roles on an interactive map of London'],
  'skills-passport': ['3D Skills Passport', './immersive/passport.html', 'Explore evidence, authorship and employer verification'],
  'application-railway': ['Application railway', './immersive/applications.html', 'Follow application milestones and interview next steps'],
  'live-hiring': ['Live Hiring Workbench', 'https://monumental-mo-jobs-live.globalgupta14.chatgpt.site/live/', 'Browse real listings, apply and schedule interviews with your account'],
  'signal-room': ['Signal Room', './signal-room.html', 'Switch tracks, find tools and see your progress'],
  'rail': ['Night train', './', 'Ride through seven wireframe stations'],
  'arrival': ['Career Hub finale', './?stop=7', 'Watch the London clock unfold at arrival'],
  'observatory': ['Route Observatory', './observatory.html', 'Explore the interactive three-dimensional city map'],
  'passport': ['Journey passport', './signal-room.html#passport', 'See your rail stamps and download the boarding pass'],
  'presenter': ['Presenter deck', './signal-room.html#presenter', 'Follow speaking cues during a client demo'],
  'opportunities': ['Opportunities', './workspace.html?tab=opportunities#career-panel', 'Search pilot job listings'],
  'profile': ['My profile', './workspace.html?tab=profile#career-panel', 'Write a résumé or cover letter'],
  'tracker': ['Application tracker', './workspace.html?tab=applications#career-panel', 'Update the stages of applications you are tracking'],
  'candidate-case': ['Candidate case file', './case-files.html', 'Play through a résumé evidence decision'],
  'compare': ['Compare two roles', './candidate-lab.html#compare', 'Compare requirements, evidence and gaps side by side'],
  'plan': ['Skills action plan', './candidate-lab.html#plan', 'Save a dated plan for a requirement you want to work on'],
  'rehearsal': ['Interview rehearsal', './candidate-lab.html#rehearsal', 'Practise role-specific questions and save STAR notes'],
  'schedule': ['Interview and follow-up calendar', './candidate-lab.html#schedule', 'Plan a follow-up and download an ICS event'],
  'employer-desk': ['Employer desk', './workspace.html?tab=employer#career-panel', 'Draft a role or view the example pipeline'],
  'review': ['Review a role brief', './hiring-studio.html#role-review', 'Check a draft listing and export a role brief'],
  'interview-kit': ['Build an interview kit', './hiring-studio.html#interview-kit', 'Prepare evidence-based questions and export a kit'],
  'pipeline': ['Hiring control tower', './hiring-studio.html#control-tower', 'See the example hiring stages and update them manually'],
  'employer-case': ['Employer case file', './case-files.html?case=employer', 'Play through a review or listing invoice decision'],
  'revenue': ['Revenue Control', './revenue.html', 'See the saved GBP ledger and record a payment'],
  'revenue-sample': ['Sample revenue ledger', './revenue.html?view=sample', 'Try fictional invoice, payment and reporting examples'],
  'runway': ['Cash runway', './business-radar.html#runway', 'Model cash month by month under different assumptions'],
  'break-even': ['Break-even calculator', './business-radar.html#break-even', 'Find the sales volume needed to cover costs'],
  'collections': ['Collections worklist', './business-radar.html#collections', 'Review outstanding invoices by due date'],
  'guide': ['Station guide', './guide.html', 'Read all seven stops and plain-English terms']
};

export const tours = {
  showcase: [
    ['inside-job', 'Step into a workplace and select equipment to explain what the person does. Open the theatre for the second set.'],
    ['city-search', 'Filter by role or district and show how the cameras and job beacons respond.'],
    ['skills-passport', 'Select an exhibit and explain who supplied or verified that evidence.'],
    ['application-railway', 'Follow the timeline from application to interview and open the live tracker.'],
    ['arrival', 'Start at the Career Hub and let the clock rise. Show how the journey uses the physical station as the transition.'],
    ['observatory', 'Rotate the city and select a station beacon. Follow a link to show how the visual experience connects to the working tools.'],
    ['compare', 'Use the pilot profile to compare evidence across two roles. Call out one documented skill and one gap.'],
    ['pipeline', 'Move a fictional candidate one stage. Open Employer desk to show the same stage there.'],
    ['revenue-sample', 'Review an outstanding sample invoice. Show where collected cash and outstanding balances are reported.'],
    ['runway', 'Change expected monthly collections and watch the cash projection update.']
  ],
  candidate: [
    ['compare', 'Compare a pair of roles. Show exactly which requirements the sample profile supports.'],
    ['plan', 'Turn one missing requirement into an action with a target date.'],
    ['rehearsal', 'Choose a role question and draft a short example using Situation, Task, Action and Result.'],
    ['schedule', 'Set a follow-up and download the calendar event.']
  ],
  employer: [
    ['review', 'Open a sample role and check whether the brief is ready for review.'],
    ['interview-kit', 'Prepare a role-specific question and a follow-up that asks for evidence.'],
    ['pipeline', 'Move an example candidate and show the stage totals changing.'],
    ['collections', 'Select Sample, find an outstanding invoice and open it in Revenue Control.'],
    ['break-even', 'Change price or variable cost to show the change in minimum sales volume.']
  ]
};
