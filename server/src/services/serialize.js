import { CATEGORIES } from '../config/index.js';
import { distanceKm, etaMinutes, pointOf } from './geo.js';
import { avgRating, avgResponseMinutes, reliability } from './reliability.js';

const id = (x) => (x ? String(x._id ?? x) : null);

/** Technician card / profile. `from` = {lat,lng} of the customer for distance & ETA. */
export function serializeTechnician(t, { from, showPhone = false } = {}) {
  const p = pointOf(t);
  const km = from ? distanceKm(from, p) : null;
  const rel = reliability(t);
  const avgResp = avgResponseMinutes(t);
  return {
    id: id(t),
    userId: id(t.user),
    name: t.user?.name ?? 'Technician',
    phone: showPhone ? t.user?.phone ?? '' : null,
    services: t.services,
    experience: t.experience,
    bio: t.bio,
    languages: t.languages || [],
    visitFee: t.visitFee,
    hourlyRate: t.hourlyRate,
    status: t.status,
    statusUpdatedAt: t.statusUpdatedAt,
    lat: p.lat,
    lng: p.lng,
    areaName: t.areaName,
    serviceRadius: t.serviceRadius,
    schedule: t.schedule,
    verification: t.verification,
    completedJobs: t.stats?.completedJobs ?? 0,
    cancelledJobs: t.stats?.cancelledJobs ?? 0,
    rating: Math.round(avgRating(t) * 10) / 10,
    ratingCount: t.ratingCount,
    reliability: rel,
    avgResponseMinutes: avgResp == null ? null : Math.max(1, Math.round(avgResp)),
    distanceKm: km == null ? null : Math.round(km * 10) / 10,
    etaMinutes: km == null ? null : etaMinutes(km),
    joined: t.createdAt,
    // Private fields: only for the technician themselves / admin.
    ...(showPhone && { earnings: t.stats?.earnings ?? 0 }),
  };
}

const ASSIGNED_STATES = ['accepted', 'on_the_way', 'in_progress', 'completed'];

/**
 * Repair request, shaped for the viewer:
 * - customer: everything, plus technician details (phone once accepted)
 * - technician: customer name; phone and exact address only once they're assigned
 */
export function serializeRequest(r, viewer, { techProfile } = {}) {
  const viewerId = viewer ? String(viewer._id) : null;
  const isCustomer = viewerId === id(r.customer);
  const isAdmin = viewer?.role === 'admin';
  const isAssignedTech = techProfile && id(r.technician) === id(techProfile);
  const assigned = ASSIGNED_STATES.includes(r.status);
  const p = pointOf(r);
  const reveal = isCustomer || isAdmin || (isAssignedTech && assigned);

  const out = {
    id: id(r),
    code: r.code,
    category: r.category,
    categoryLabel: CATEGORIES[r.category],
    description: r.description,
    photoUrl: r.photo || null,
    urgency: r.urgency,
    preferredType: r.preferredType,
    scheduledAt: r.scheduledAt,
    status: r.status,
    mode: r.mode,
    searchRadius: r.searchRadius,
    offeredAt: r.offeredAt,
    candidatesCount: r.candidates?.length ?? 0,
    rejectedCount: r.rejectedBy?.length ?? 0,
    timeline: r.timeline,
    createdAt: r.createdAt,
    acceptedAt: r.acceptedAt,
    completedAt: r.completedAt,
    cancelledAt: r.cancelledAt,
    cancelledBy: r.cancelledBy,
    cancelReason: r.cancelReason,
    amount: r.amount ?? null,
    reviewed: r.reviewed,
    lat: reveal ? p.lat : Math.round(p.lat * 100) / 100, // approximate location until assigned
    lng: reveal ? p.lng : Math.round(p.lng * 100) / 100,
    address: reveal ? r.address : null,
    customer: {
      id: id(r.customer),
      name: r.customer?.name ?? 'Customer',
      phone: reveal ? r.contactPhone || r.customer?.phone || '' : null,
    },
    technician:
      r.technician && r.technician.location
        ? serializeTechnician(r.technician, { from: p, showPhone: (isCustomer || isAdmin) && assigned })
        : null,
    proposal: r.proposal?.at
      ? {
          at: r.proposal.at,
          note: r.proposal.note,
          technician: r.proposal.technician?.location ? serializeTechnician(r.proposal.technician, { from: p }) : null,
          mine: Boolean(techProfile && id(r.proposal.technician) === id(techProfile)),
        }
      : null,
  };

  if (techProfile && !isCustomer) {
    out.distanceKm = Math.round(distanceKm(pointOf(techProfile), p) * 10) / 10;
    out.isMine = isAssignedTech;
    out.rejectedByMe = (r.rejectedBy || []).some((x) => id(x) === id(techProfile));
  }
  if (isCustomer || isAdmin) {
    out.candidateIds = (r.candidates || []).map(id);
  }
  return out;
}
