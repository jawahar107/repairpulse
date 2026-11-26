/**
 * Technician Reliability Score (0–100).
 * Uses completed jobs, cancellations, customer feedback, response history and verification,
 * so a handful of 5-star reviews can't outweigh a poor track record.
 */
export const avgRating = (t) => (t.ratingCount ? t.ratingSum / t.ratingCount : 0);

export function avgResponseMinutes(t) {
  const s = t.stats || {};
  return s.responses ? s.responseSecondsTotal / s.responses / 60 : null;
}

export function reliability(t) {
  const s = t.stats || {};
  const n = t.ratingCount || 0;
  const bayes = (avgRating(t) * n + 3.5 * 10) / (n + 10); // few reviews → pulled toward 3.5
  const finished = (s.completedJobs || 0) + (s.cancelledJobs || 0);
  const completionRate = finished ? s.completedJobs / finished : 0.8;
  const responseRate = s.requestsReceived >= 5 ? Math.min(1, s.responses / s.requestsReceived) : 0.8;
  const avgResp = avgResponseMinutes(t);
  const v = t.verification || {};

  const parts = [
    { key: 'feedback', label: 'Customer feedback', max: 30, value: (bayes / 5) * 30 },
    { key: 'completion', label: 'Jobs completed (vs. cancelled)', max: 25, value: completionRate * 25 },
    { key: 'responseRate', label: 'Responds to requests', max: 15, value: responseRate * 15 },
    {
      key: 'responseTime',
      label: 'Response speed',
      max: 15,
      value: avgResp == null ? 8 : avgResp <= 2 ? 15 : avgResp <= 5 ? 12 : avgResp <= 15 ? 8 : 4,
    },
    { key: 'verification', label: 'Verified identity & skills', max: 15, value: (v.id ? 6 : 0) + (v.background ? 6 : 0) + (v.certified ? 3 : 0) },
  ].map((p) => ({ ...p, value: Math.round(p.value) }));

  const score = parts.reduce((sum, p) => sum + p.value, 0);
  const isNew = (s.completedJobs || 0) < 10 || n < 5;
  const label = isNew ? 'New – limited history' : score >= 85 ? 'Highly reliable' : score >= 70 ? 'Reliable' : 'Average';
  return { score, label, level: isNew ? 'new' : score >= 85 ? 'high' : score >= 70 ? 'mid' : 'low', parts, completionRate };
}
