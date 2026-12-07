export const districts = [
  { id: 'soho', label: 'Soho', position: [-35, -5], placement: [24, 49], match: /\b(soho|fitzrovia|west end|wc1a|w1[bf-uw]|oxford circus|tottenham court|piccadilly)\b/i },
  { id: 'kings-cross', label: 'King’s Cross', position: [-17, -29], placement: [44, 34], match: /\b(king[’']?s cross|st[. ]*pancras|euston|coal drops yard|n1c)\b/i },
  { id: 'bankside', label: 'Bankside', position: [0, 22], placement: [49, 71], match: /\b(bankside|southwark|south bank|borough market|waterloo|se1)\b/i },
  { id: 'shoreditch', label: 'Shoreditch', position: [25, -18], placement: [67, 50], match: /\b(shoreditch|hoxton|old street|hackney|spitalfields|ec2a)\b/i },
  { id: 'canary-wharf', label: 'Canary Wharf', position: [55, 5], placement: [77, 64], match: /\b(canary wharf|isle of dogs|poplar|east india|e14)\b/i },
];

export const unplaced = [
  { id: 'remote', label: 'Remote' },
  { id: 'other', label: 'Other locations' }
];

const sampleFields = { currency: 'GBP', organisationName: 'Illustrative employer' };
export const samples = [
  { ...sampleFields, id: 'editor', title: 'Assistant Film Editor', description: 'Sync footage and shape selects into a first cut.', location: 'Soho, London', workMode: 'onsite', employmentType: 'permanent', salaryMin: 30000, salaryMax: 38000, set: 'suite' },
  { ...sampleFields, id: 'colour', title: 'Colour Grading Assistant', description: 'Prepare dailies and help run a colour session.', location: 'Soho, London', workMode: 'hybrid', employmentType: 'contract', salaryMin: 32000, salaryMax: 42000, set: 'suite' },
  { ...sampleFields, id: 'stage', title: 'Backstage Technician', description: 'Run theatre cues, check rigging and handle show changeovers.', location: 'Bankside, London', workMode: 'onsite', employmentType: 'permanent', salaryMin: 28000, salaryMax: 36000, set: 'venue' },
  { ...sampleFields, id: 'lighting', title: 'Live Lighting Operator', description: 'Patch a lighting desk, rehearse cues and support the live show.', location: 'King’s Cross, London', workMode: 'onsite', employmentType: 'contract', salaryMin: 33000, salaryMax: 46000, set: 'venue' },
  { ...sampleFields, id: 'motion', title: 'Motion Graphics Editor', description: 'Build typography and composite short-form motion sequences.', location: 'Shoreditch, London', workMode: 'hybrid', employmentType: 'permanent', salaryMin: 36000, salaryMax: 50000, set: 'suite' },
  { ...sampleFields, id: 'broadcast', title: 'Broadcast Studio Technician', description: 'Run signal checks, prep feeds and cue live segments.', location: 'Canary Wharf, London', workMode: 'onsite', employmentType: 'permanent', salaryMin: 35000, salaryMax: 47000, set: 'venue' },
  { ...sampleFields, id: 'post', title: 'Post-production Editor', description: 'Edit interviews and send sequences for review.', location: 'Remote · United Kingdom', workMode: 'remote', employmentType: 'contract', salaryMin: 34000, salaryMax: 43000, set: 'suite' }
];

export function districtOf(job) {
  if (job.workMode === 'remote') return 'remote';
  return districts.find(district => district.match.test(job.location))?.id ?? 'other';
}

