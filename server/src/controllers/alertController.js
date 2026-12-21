import { BedAlert } from '../models/BedAlert.js';
import { Property } from '../models/Property.js';

export async function listMyAlerts(req, res, next) {
  try {
    const alerts = await BedAlert.find({ userId: req.user._id, isActive: true })
      .populate('propertyId', 'title city locality rentMonthly availableBeds totalBeds images')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ alerts });
  } catch (err) {
    next(err);
  }
}

export async function togglePropertyBedAlert(req, res, next) {
  try {
    const { propertyId } = req.params;
    const property = await Property.findById(propertyId).select('ownerId isVerified title');
    if (!property || !property.isVerified) {
      return res.status(404).json({ message: 'Verified property not found.' });
    }
    if (property.ownerId.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot set a bed alert on your own property.' });
    }

    const existing = await BedAlert.findOne({
      userId: req.user._id,
      type: 'property',
      propertyId: property._id,
      isActive: true,
    });

    if (existing) {
      existing.isActive = false;
      await existing.save();
      return res.json({
        subscribed: false,
        message: 'Bed availability alert removed.',
      });
    }

    const alert = await BedAlert.create({
      userId: req.user._id,
      type: 'property',
      propertyId: property._id,
      isActive: true,
    });

    res.status(201).json({
      subscribed: true,
      alert,
      message: `We will email ${req.user.email} as soon as a bed opens at ${property.title}.`,
    });
  } catch (err) {
    next(err);
  }
}

export async function createSearchBedAlert(req, res, next) {
  try {
    const city = String(req.body?.city || '').trim();
    const type = String(req.body?.type || '').trim();
    const genderAllowed = String(req.body?.genderAllowed || '').trim();
    const maxRent = Number(req.body?.maxRent) || 0;

    if (!city && !type && !genderAllowed && !(maxRent > 0 && maxRent < 35000)) {
      return res.status(400).json({
        message: 'Choose at least one filter (city, type, gender, or max rent) to save a search alert.',
      });
    }

    const filters = {
      city,
      type,
      genderAllowed,
      maxRent: maxRent > 0 && maxRent < 35000 ? maxRent : 0,
    };

    const duplicate = await BedAlert.findOne({
      userId: req.user._id,
      type: 'search',
      isActive: true,
      'filters.city': filters.city,
      'filters.type': filters.type,
      'filters.genderAllowed': filters.genderAllowed,
      'filters.maxRent': filters.maxRent,
    });

    if (duplicate) {
      return res.json({
        alert: duplicate,
        message: 'You already have an active alert for this search.',
      });
    }

    const alert = await BedAlert.create({
      userId: req.user._id,
      type: 'search',
      filters,
      isActive: true,
    });

    res.status(201).json({
      alert,
      message: `Search alert active! We will email ${req.user.email} when matching beds open.`,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteAlert(req, res, next) {
  try {
    const alert = await BedAlert.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: { isActive: false } },
      { new: true }
    );
    if (!alert) {
      return res.status(404).json({ message: 'Alert not found.' });
    }
    res.json({ message: 'Alert removed.' });
  } catch (err) {
    next(err);
  }
}
