import { User } from '../models/User.js';
import { Property } from '../models/Property.js';
import { VisitBooking } from '../models/VisitBooking.js';
import { Review } from '../models/Review.js';
import { notifyMatchingBedAlerts } from '../services/bedAlertService.js';

export async function getDashboardStats(_req, res, next) {
  try {
    const [
      totalUsers,
      tenantsCount,
      ownersCount,
      totalProperties,
      verifiedProperties,
      pendingProperties,
      flaggedProperties,
      bedAgg,
      totalBookings,
      confirmedBookings,
      completedBookings,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'tenant' }),
      User.countDocuments({ role: 'owner' }),
      Property.countDocuments(),
      Property.countDocuments({ isVerified: true }),
      Property.countDocuments({ isVerified: false }),
      Property.countDocuments({ isFlagged: true }),
      Property.aggregate([
        { $match: { isVerified: true } },
        {
          $group: {
            _id: null,
            availableBeds: { $sum: '$availableBeds' },
            totalBeds: { $sum: '$totalBeds' },
          },
        },
      ]),
      VisitBooking.countDocuments(),
      VisitBooking.countDocuments({ status: 'confirmed' }),
      VisitBooking.countDocuments({ status: 'completed' }),
    ]);

    res.json({
      stats: {
        users: { total: totalUsers, tenants: tenantsCount, owners: ownersCount },
        properties: {
          total: totalProperties,
          verified: verifiedProperties,
          pending: pendingProperties,
          flagged: flaggedProperties,
          availableBeds: bedAgg[0]?.availableBeds || 0,
          totalBeds: bedAgg[0]?.totalBeds || 0,
        },
        bookings: {
          total: totalBookings,
          confirmed: confirmedBookings,
          completed: completedBookings,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getPropertiesQueue(req, res, next) {
  try {
    const { filter = 'pending' } = req.query;
    const query = {};
    if (filter === 'pending') query.isVerified = false;
    else if (filter === 'flagged') query.isFlagged = true;
    else if (filter === 'verified') query.isVerified = true;

    const properties = await Property.find(query)
      .populate('ownerId', 'name email phone')
      .sort({ createdAt: -1 });

    res.json({ properties });
  } catch (err) {
    next(err);
  }
}

export async function verifyProperty(req, res, next) {
  try {
    const { isVerified, verificationNotes, clearFlag } = req.body;
    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ message: 'Property not found.' });
    }

    const wasVerified = Boolean(property.isVerified);
    if (typeof isVerified === 'boolean') {
      property.isVerified = isVerified;
    }
    if (verificationNotes !== undefined) {
      property.verificationNotes = verificationNotes.trim();
    }
    if (clearFlag) {
      property.isFlagged = false;
      property.flagReason = '';
    }

    await property.save();
    if (!wasVerified && property.isVerified && property.availableBeds > 0) {
      await notifyMatchingBedAlerts({
        property,
        previousBeds: property.availableBeds,
        wasVerified,
      }).catch(() => {});
    }
    res.json({ property });
  } catch (err) {
    next(err);
  }
}

export async function listUsers(req, res, next) {
  try {
    const { role, search } = req.query;
    const query = {};
    if (role && ['tenant', 'owner', 'admin'].includes(role)) {
      query.role = role;
    }
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      query.$or = [{ name: rx }, { email: rx }];
    }

    const users = await User.find(query)
      .select('-passwordHash')
      .sort({ createdAt: -1 });
    res.json({ users });
  } catch (err) {
    next(err);
  }
}

export async function toggleUserActive(req, res, next) {
  try {
    const user = await User.findById(req.params.id).select('-passwordHash');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot deactivate your own admin account.' });
    }

    user.isActive = !user.isActive;
    await user.save();
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function deleteUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot delete your own admin account.' });
    }
    if (user.role === 'admin') {
      return res.status(403).json({ message: 'Cannot delete another administrator account.' });
    }

    const ownedProperties = await Property.find({ ownerId: user._id }).select('_id');
    const ownedPropIds = ownedProperties.map((p) => p._id);

    if (ownedPropIds.length) {
      await Promise.all([
        VisitBooking.deleteMany({ propertyId: { $in: ownedPropIds } }),
        Review.deleteMany({ propertyId: { $in: ownedPropIds } }),
        User.updateMany({}, { $pull: { savedProperties: { $in: ownedPropIds } } }),
        Property.deleteMany({ _id: { $in: ownedPropIds } }),
      ]);
    }

    await Promise.all([
      VisitBooking.deleteMany({ $or: [{ tenantId: user._id }, { ownerId: user._id }] }),
      Review.deleteMany({ tenantId: user._id }),
      user.deleteOne(),
    ]);

    res.json({ message: 'User and associated records removed.' });
  } catch (err) {
    next(err);
  }
}

export async function listKycQueue(req, res, next) {
  try {
    const status = req.query.status || 'pending';
    const query =
      status === 'all' ? { 'kyc.status': { $ne: 'none' } } : { 'kyc.status': status };
    const users = await User.find(query).select('-passwordHash').sort({ 'kyc.submittedAt': -1 });
    res.json({ users });
  } catch (err) {
    next(err);
  }
}

export async function reviewUserKyc(req, res, next) {
  try {
    const { status, reviewedNotes } = req.body;
    if (!['verified', 'rejected'].includes(status)) {
      return res.status(400).json({ message: "KYC decision must be 'verified' or 'rejected'." });
    }
    const user = await User.findById(req.params.id).select('-passwordHash');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    user.kyc = {
      ...(user.kyc?.toObject ? user.kyc.toObject() : user.kyc || {}),
      status,
      reviewedNotes: reviewedNotes ? String(reviewedNotes).trim().slice(0, 300) : '',
    };
    await user.save();
    res.json({ user, message: `User KYC marked as ${status}.` });
  } catch (err) {
    next(err);
  }
}

export async function listReports(req, res, next) {
  try {
    const { Report } = await import('../models/Report.js');
    const status = req.query.status;
    const query = status && ['open', 'resolved', 'dismissed'].includes(status) ? { status } : {};
    const reports = await Report.find(query)
      .populate('reporterId', 'name email role')
      .populate('targetUserId', 'name email role isActive')
      .populate('targetPropertyId', 'title city isVerified')
      .populate('targetRoommatePostId', 'city locality bio')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ reports });
  } catch (err) {
    next(err);
  }
}

export async function updateReportStatus(req, res, next) {
  try {
    const { Report } = await import('../models/Report.js');
    const { status, adminNotes } = req.body;
    if (!['open', 'resolved', 'dismissed'].includes(status)) {
      return res.status(400).json({ message: 'Invalid report status.' });
    }
    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }
    report.status = status;
    if (adminNotes !== undefined) {
      report.adminNotes = String(adminNotes).trim().slice(0, 400);
    }
    await report.save();
    res.json({ report, message: 'Report updated.' });
  } catch (err) {
    next(err);
  }
}
