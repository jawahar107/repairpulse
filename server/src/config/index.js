export const CATEGORIES = {
  electrician: 'Electrician',
  plumber: 'Plumber',
  ac: 'AC technician',
  refrigerator: 'Refrigerator repair',
  washing_machine: 'Washing machine repair',
  mobile: 'Mobile repair',
  laptop: 'Laptop / computer repair',
  carpenter: 'Carpenter',
  ro: 'RO water purifier repair',
};
export const CATEGORY_KEYS = Object.keys(CATEGORIES);

export const TECH_STATUSES = ['available', 'busy', 'offline'];
export const URGENCIES = ['normal', 'urgent', 'emergency'];

// Job flow after a technician accepts.
export const JOB_FLOW = ['accepted', 'on_the_way', 'in_progress', 'completed'];
export const ACTIVE_STATUSES = ['pending', 'accepted', 'on_the_way', 'in_progress'];

// If nobody responds within this time, the customer is offered "expand radius" / "choose a technician".
export const RESPONSE_TIMEOUT_SEC = Number(process.env.RESPONSE_TIMEOUT_SEC) || 180;
export const DEFAULT_RADIUS_KM = 5;
export const MAX_RADIUS_KM = 30;
export const AVG_SPEED_KMH = 20; // city traffic, for ETA estimates
export const PREP_MINUTES = 10;
