export const CATEGORIES = {
  electrician: { label: 'Electrician', emoji: '💡' },
  plumber: { label: 'Plumber', emoji: '🚰' },
  ac: { label: 'AC technician', emoji: '❄️' },
  refrigerator: { label: 'Refrigerator repair', emoji: '🧊' },
  washing_machine: { label: 'Washing machine repair', emoji: '🧺' },
  mobile: { label: 'Mobile repair', emoji: '📱' },
  laptop: { label: 'Laptop / computer repair', emoji: '💻' },
  carpenter: { label: 'Carpenter', emoji: '🪚' },
  ro: { label: 'RO water purifier repair', emoji: '💧' },
};

export const REVIEW_TAGS = ['On time', 'Fair price', 'Quality work', 'Polite', 'Explained the problem', 'Clean work'];

export const TECH_STATUS = {
  available: { label: 'Available', dot: 'bg-emerald-500', pill: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', hex: '#10b981' },
  busy: { label: 'Busy', dot: 'bg-amber-500', pill: 'bg-amber-50 text-amber-800 ring-amber-600/20', hex: '#f59e0b' },
  offline: { label: 'Offline', dot: 'bg-rose-500', pill: 'bg-rose-50 text-rose-700 ring-rose-600/20', hex: '#f43f5e' },
};

export const REQUEST_STATUS = {
  pending: { label: 'Waiting for technician', pill: 'bg-amber-50 text-amber-800 ring-amber-600/20' },
  accepted: { label: 'Accepted', pill: 'bg-blue-50 text-blue-700 ring-blue-600/20' },
  on_the_way: { label: 'On the way', pill: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20' },
  in_progress: { label: 'Repair in progress', pill: 'bg-violet-50 text-violet-700 ring-violet-600/20' },
  completed: { label: 'Completed', pill: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' },
  cancelled: { label: 'Cancelled', pill: 'bg-slate-100 text-slate-600 ring-slate-500/20' },
  rejected: { label: 'Not accepted', pill: 'bg-rose-50 text-rose-700 ring-rose-600/20' },
};

export const URGENCY = {
  normal: { label: 'Normal', pill: 'bg-slate-100 text-slate-700' },
  urgent: { label: 'Urgent', pill: 'bg-amber-100 text-amber-800' },
  emergency: { label: 'Emergency', pill: 'bg-rose-100 text-rose-700' },
};

export const ACTIVE_STATUSES = ['pending', 'accepted', 'on_the_way', 'in_progress'];
