import { User } from '../models/User.js';
import { Report } from '../models/Report.js';
import { storeUploadedImages } from '../services/uploadService.js';

export async function submitKyc(req, res, next) {
  try {
    const docType = String(req.body?.docType || '').trim();
    const organizationOrCollege = String(req.body?.organizationOrCollege || '').trim();

    if (!docType) {
      return res.status(400).json({ message: 'Document type is required.' });
    }

    let documentUrl = req.user.kyc?.documentUrl || '';
    let documentPublicId = req.user.kyc?.documentPublicId || '';

    if (req.file) {
      const stored = await storeUploadedImages([req.file]);
      if (stored[0]) {
        documentUrl = stored[0].url;
        documentPublicId = stored[0].publicId || '';
      }
    } else if (!organizationOrCollege && !documentUrl) {
      return res.status(400).json({
        message: 'Upload an ID document or provide your college/company name for verification.',
      });
    }

    req.user.kyc = {
      status: 'pending',
      docType: docType.slice(0, 60),
      organizationOrCollege: organizationOrCollege.slice(0, 120),
      documentUrl,
      documentPublicId,
      reviewedNotes: '',
      submittedAt: new Date(),
    };
    await req.user.save();

    res.json({
      kyc: req.user.kyc,
      message: 'KYC verification submitted! An admin will review it shortly.',
    });
  } catch (err) {
    next(err);
  }
}

export async function createSafetyReport(req, res, next) {
  try {
    const { targetType, targetId, reason, details } = req.body;
    if (!['user', 'property', 'roommate_post'].includes(targetType) || !targetId) {
      return res.status(400).json({ message: 'Valid targetType and targetId are required.' });
    }
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ message: 'Please provide a reason for the report.' });
    }
    if (targetType === 'user' && String(targetId) === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot report your own account.' });
    }

    const payload = {
      reporterId: req.user._id,
      targetType,
      reason: String(reason).trim().slice(0, 120),
      details: details ? String(details).trim().slice(0, 600) : '',
    };

    if (targetType === 'user') payload.targetUserId = targetId;
    if (targetType === 'property') payload.targetPropertyId = targetId;
    if (targetType === 'roommate_post') payload.targetRoommatePostId = targetId;

    const report = await Report.create(payload);
    res.status(201).json({
      report,
      message: 'Report submitted to our moderation team. Thank you for keeping SmartPG safe.',
    });
  } catch (err) {
    next(err);
  }
}

export async function toggleBlockUser(req, res, next) {
  try {
    const { userId } = req.params;
    if (!userId || userId === req.user._id.toString()) {
      return res.status(400).json({ message: 'Invalid target user.' });
    }

    const target = await User.findById(userId).select('_id');
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const current = (req.user.blockedUsers || []).map((id) => id.toString());
    const alreadyBlocked = current.includes(userId);

    req.user.blockedUsers = alreadyBlocked
      ? current.filter((id) => id !== userId)
      : [...current, userId];

    await req.user.save();

    res.json({
      blocked: !alreadyBlocked,
      blockedUsers: req.user.blockedUsers.map((id) => id.toString()),
      message: !alreadyBlocked ? 'User blocked.' : 'User unblocked.',
    });
  } catch (err) {
    next(err);
  }
}
