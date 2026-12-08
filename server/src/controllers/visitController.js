import { VisitBooking, VISIT_TIME_SLOTS } from '../models/VisitBooking.js';
import { Property } from '../models/Property.js';
import { User } from '../models/User.js';
import {
  sendBookingCreatedEmails,
  sendBookingStatusEmail,
} from '../services/emailService.js';

export async function getAvailableSlots(req, res, next) {
  try {
    const { propertyId } = req.params;
    const { date } = req.query;

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ message: 'Valid date (YYYY-MM-DD) is required.' });
    }

    const activeBookings = await VisitBooking.find({
      propertyId,
      visitDate: date,
      status: { $in: ['pending', 'confirmed'] },
    }).select('timeSlot');

    const takenSet = new Set(activeBookings.map((b) => b.timeSlot));

    const slots = VISIT_TIME_SLOTS.map((slot) => ({
      slot,
      available: !takenSet.has(slot),
    }));

    res.json({ date, slots });
  } catch (err) {
    next(err);
  }
}

export async function createVisitBooking(req, res, next) {
  try {
    const { propertyId, visitDate, timeSlot, notes } = req.body;

    if (!propertyId || !visitDate || !timeSlot) {
      return res.status(400).json({
        message: 'propertyId, visitDate, and timeSlot are required.',
      });
    }

    const property = await Property.findById(propertyId);
    if (!property || !property.isVerified) {
      return res.status(404).json({ message: 'Verified property not found.' });
    }

    if (property.ownerId.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot book a visit to your own property.' });
    }

    const booking = await VisitBooking.create({
      propertyId: property._id,
      tenantId: req.user._id,
      ownerId: property.ownerId,
      visitDate,
      timeSlot,
      status: 'pending',
      notes: notes?.trim() || '',
    });

    const owner = await User.findById(property.ownerId).select('name email');
    if (owner) {
      sendBookingCreatedEmails({
        booking,
        property,
        tenant: req.user,
        owner,
      }).catch(() => {});
    }

    const populated = await VisitBooking.findById(booking._id)
      .populate('propertyId', 'title city locality address images rentMonthly')
      .populate('ownerId', 'name phone email');

    res.status(201).json({ booking: populated });
  } catch (err) {
    next(err);
  }
}

export async function getMyBookings(req, res, next) {
  try {
    const filter =
      req.user.role === 'owner'
        ? { ownerId: req.user._id }
        : { tenantId: req.user._id };

    const bookings = await VisitBooking.find(filter)
      .populate('propertyId', 'title city locality address images rentMonthly type')
      .populate('tenantId', 'name email phone preferences')
      .populate('ownerId', 'name email phone')
      .sort({ visitDate: 1, timeSlot: 1 });

    res.json({ bookings });
  } catch (err) {
    next(err);
  }
}

export async function updateBookingStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status, visitDate, timeSlot, ownerMessage } = req.body;

    const booking = await VisitBooking.findById(id);
    if (!booking) {
      return res.status(404).json({ message: 'Visit booking not found.' });
    }

    const isTenant = booking.tenantId.toString() === req.user._id.toString();
    const isOwner = booking.ownerId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isTenant && !isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to manage this booking.' });
    }

    if (isTenant && !isOwner && !isAdmin) {
      if (status !== 'cancelled') {
        return res.status(403).json({ message: 'Tenants can only cancel their visit bookings.' });
      }
      if (!['pending', 'confirmed'].includes(booking.status)) {
        return res.status(400).json({ message: 'Only pending or confirmed bookings can be cancelled.' });
      }
      booking.status = 'cancelled';
    } else {
      if (visitDate) booking.visitDate = visitDate;
      if (timeSlot) booking.timeSlot = timeSlot;
      if (ownerMessage !== undefined) booking.ownerMessage = ownerMessage.trim();
      if (status) {
        if (!['pending', 'confirmed', 'cancelled', 'completed'].includes(status)) {
          return res.status(400).json({ message: 'Invalid visit status.' });
        }
        booking.status = status;
      }
    }

    await booking.save();

    const [property, tenant] = await Promise.all([
      Property.findById(booking.propertyId).select('title city locality address images rentMonthly'),
      User.findById(booking.tenantId).select('name email phone'),
    ]);

    if (property && tenant) {
      sendBookingStatusEmail({ booking, property, tenant }).catch(() => {});
    }

    const updated = await VisitBooking.findById(booking._id)
      .populate('propertyId', 'title city locality address images rentMonthly type')
      .populate('tenantId', 'name email phone')
      .populate('ownerId', 'name email phone');

    res.json({ booking: updated });
  } catch (err) {
    next(err);
  }
}
