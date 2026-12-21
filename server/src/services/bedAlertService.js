import { BedAlert } from '../models/BedAlert.js';
import { sendBedAvailableEmail } from './emailService.js';

function matchesSearchFilters(filters = {}, property) {
  if (
    filters.city &&
    property.city?.toLowerCase().trim() !== filters.city.toLowerCase().trim()
  ) {
    return false;
  }
  if (filters.type && property.type !== filters.type) {
    return false;
  }
  if (filters.genderAllowed && property.genderAllowed !== filters.genderAllowed) {
    return false;
  }
  if (filters.maxRent && filters.maxRent > 0 && property.rentMonthly > filters.maxRent) {
    return false;
  }
  return true;
}

/**
 * Triggers Brevo/email bed alerts when a verified property's vacant beds go from 0 -> 1+
 * or when a new verified property with open beds is published.
 */
export async function notifyMatchingBedAlerts({ property, previousBeds = 0, wasVerified = true }) {
  if (!property?.isVerified || Number(property.availableBeds) <= 0) {
    return { notified: 0 };
  }

  const bedJustOpened = Number(previousBeds) === 0 && Number(property.availableBeds) > 0;
  const newlyVerified = !wasVerified && Boolean(property.isVerified);

  if (!bedJustOpened && !newlyVerified) {
    return { notified: 0 };
  }

  const query = bedJustOpened
    ? {
        isActive: true,
        $or: [
          { type: 'property', propertyId: property._id },
          { type: 'search' },
        ],
      }
    : { isActive: true, type: 'search' };

  const candidates = await BedAlert.find(query).populate('userId', 'name email isActive');

  const toNotify = new Map();
  const propertyAlertIds = [];
  const searchAlertIds = [];

  for (const alert of candidates) {
    const recipient = alert.userId;
    if (!recipient?.isActive || !recipient?.email) continue;
    if (recipient._id.toString() === property.ownerId?.toString()) continue;

    if (alert.type === 'search' && !matchesSearchFilters(alert.filters, property)) {
      continue;
    }

    if (alert.type === 'property') {
      propertyAlertIds.push(alert._id);
    } else {
      searchAlertIds.push(alert._id);
    }

    const uid = recipient._id.toString();
    if (!toNotify.has(uid)) {
      toNotify.set(uid, {
        user: recipient,
        reason: alert.type === 'property' ? 'bed_opened' : newlyVerified ? 'new_listing' : 'bed_opened',
      });
    }
  }

  if (toNotify.size === 0) {
    return { notified: 0 };
  }

  await Promise.allSettled(
    Array.from(toNotify.values()).map(({ user, reason }) =>
      sendBedAvailableEmail({
        to: user.email,
        name: user.name,
        property,
        reason,
      })
    )
  );

  const now = new Date();
  await Promise.all([
    propertyAlertIds.length
      ? BedAlert.updateMany(
          { _id: { $in: propertyAlertIds } },
          { $set: { isActive: false, lastNotifiedAt: now } }
        )
      : Promise.resolve(),
    searchAlertIds.length
      ? BedAlert.updateMany(
          { _id: { $in: searchAlertIds } },
          { $set: { lastNotifiedAt: now } }
        )
      : Promise.resolve(),
  ]);

  return { notified: toNotify.size };
}
