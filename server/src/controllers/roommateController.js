import { RoommatePost } from '../models/RoommatePost.js';
import { RoommateRequest } from '../models/RoommateRequest.js';
import { Conversation } from '../models/Conversation.js';
import { Property } from '../models/Property.js';
import { LIFESTYLE_TAGS } from '../models/User.js';
import { computeRoommateMatch } from '../utils/compatibility.js';

const VALID_GENDERS = new Set(['Boys', 'Girls', 'Co-ed', 'Any']);
const VALID_TAGS = new Set(LIFESTYLE_TAGS);

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listRoommatePosts(req, res, next) {
  try {
    const { city, genderPreference, maxBudget, tag, search } = req.query;
    const query = { isActive: true };

    if (city) {
      query.city = new RegExp(`^${escapeRegex(city.trim())}$`, 'i');
    }
    if (genderPreference && genderPreference !== 'Any' && VALID_GENDERS.has(genderPreference)) {
      query.$or = [{ genderPreference }, { genderPreference: 'Any' }];
    }
    if (maxBudget && Number(maxBudget) > 0) {
      query.budgetMax = { $lte: Number(maxBudget) };
    }
    if (tag && VALID_TAGS.has(tag)) {
      query.lifestyleTags = tag;
    }
    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      const searchOr = [{ city: rx }, { locality: rx }, { occupation: rx }, { bio: rx }];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchOr }];
        delete query.$or;
      } else {
        query.$or = searchOr;
      }
    }

    const posts = await RoommatePost.find(query)
      .populate('userId', 'name kyc.status blockedUsers')
      .populate('preferredPropertyId', 'title city locality rentMonthly images')
      .sort({ updatedAt: -1 })
      .lean();

    const viewerId = req.user?._id?.toString() || null;
    const viewerTags = req.user?.preferences?.lifestyleTags || [];
    const viewerBlocked = new Set((req.user?.blockedUsers || []).map((id) => id.toString()));

    const requestByPeer = new Map();
    if (viewerId) {
      const myRequests = await RoommateRequest.find({
        $or: [{ fromUserId: req.user._id }, { toUserId: req.user._id }],
      }).lean();

      for (const r of myRequests) {
        const fromId = r.fromUserId.toString();
        const toId = r.toUserId.toString();
        const peerId = fromId === viewerId ? toId : fromId;
        const status =
          r.status === 'pending'
            ? fromId === viewerId
              ? 'sent_pending'
              : 'received_pending'
            : r.status;
        requestByPeer.set(peerId, {
          status,
          requestId: r._id,
          conversationId: r.status === 'accepted' ? r.conversationId : null,
        });
      }
    }

    const enriched = posts
      .filter((p) => {
        if (!p.userId) return false;
        const postOwnerId = p.userId._id.toString();
        if (viewerId && viewerBlocked.has(postOwnerId)) return false;
        const authorBlocked = (p.userId.blockedUsers || []).some((id) => id.toString() === viewerId);
        if (viewerId && authorBlocked) return false;
        return true;
      })
      .map((post) => {
        const postOwnerId = post.userId._id.toString();
        const { matchScore, sharedTags } = computeRoommateMatch(viewerTags, post.lifestyleTags);
        const conn = requestByPeer.get(postOwnerId);
        const safeUser = {
          _id: post.userId._id,
          name: post.userId.name,
          kycVerified: post.userId.kyc?.status === 'verified',
        };

        return {
          ...post,
          userId: safeUser,
          isOwnPost: Boolean(viewerId && postOwnerId === viewerId),
          matchScore,
          sharedTags,
          connectionStatus: conn?.status || 'none',
          requestId: conn?.requestId || null,
          conversationId: conn?.conversationId || null,
        };
      });

    if (viewerTags.length > 0) {
      enriched.sort((a, b) => (b.matchScore ?? -1) - (a.matchScore ?? -1));
    }

    res.json({ posts: enriched });
  } catch (err) {
    next(err);
  }
}

export async function getMyRoommateWorkspace(req, res, next) {
  try {
    const userId = req.user._id;
    const [myPost, incomingRequests, outgoingRequests] = await Promise.all([
      RoommatePost.findOne({ userId })
        .populate('preferredPropertyId', 'title city locality rentMonthly images')
        .lean(),
      RoommateRequest.find({ toUserId: userId })
        .populate('fromUserId', 'name preferences.preferredCity preferences.lifestyleTags')
        .populate('postId', 'city locality budgetMax')
        .sort({ createdAt: -1 })
        .lean(),
      RoommateRequest.find({ fromUserId: userId })
        .populate('toUserId', 'name')
        .populate('postId', 'city locality budgetMax genderPreference lifestyleTags')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const viewerTags = req.user?.preferences?.lifestyleTags || [];
    const enrichedIncoming = incomingRequests.map((item) => {
      const senderTags = item.fromUserId?.preferences?.lifestyleTags || [];
      const { matchScore, sharedTags } = computeRoommateMatch(viewerTags, senderTags);
      return { ...item, matchScore, sharedTags };
    });

    res.json({
      myPost: myPost || null,
      incomingRequests: enrichedIncoming,
      outgoingRequests,
    });
  } catch (err) {
    next(err);
  }
}

export async function upsertMyRoommatePost(req, res, next) {
  try {
    const {
      city,
      locality,
      budgetMax,
      genderPreference,
      moveInDate,
      occupation,
      lifestyleTags,
      bio,
      preferredPropertyId,
      isActive,
    } = req.body;

    if (!city || !String(city).trim()) {
      return res.status(400).json({ message: 'Preferred city is required.' });
    }
    const parsedBudget = Number(budgetMax);
    if (Number.isNaN(parsedBudget) || parsedBudget < 2000) {
      return res.status(400).json({ message: 'Monthly budget must be at least ₹2,000.' });
    }
    if (!bio || !String(bio).trim()) {
      return res.status(400).json({ message: 'Short bio is required.' });
    }

    let validPropertyId = null;
    if (preferredPropertyId) {
      const prop = await Property.findById(preferredPropertyId).select('_id isVerified');
      if (!prop || !prop.isVerified) {
        return res.status(400).json({ message: 'Selected preferred property must be verified.' });
      }
      validPropertyId = prop._id;
    }

    const sanitizedTags = Array.isArray(lifestyleTags)
      ? lifestyleTags.filter((t) => VALID_TAGS.has(t))
      : [];

    const update = {
      city: String(city).trim(),
      locality: locality ? String(locality).trim() : '',
      budgetMax: parsedBudget,
      genderPreference: VALID_GENDERS.has(genderPreference) ? genderPreference : 'Any',
      moveInDate: moveInDate ? String(moveInDate).trim().slice(0, 40) : 'Flexible',
      occupation: occupation ? String(occupation).trim().slice(0, 60) : '',
      lifestyleTags: sanitizedTags,
      bio: String(bio).trim().slice(0, 500),
      preferredPropertyId: validPropertyId,
      isActive: typeof isActive === 'boolean' ? isActive : true,
    };

    const post = await RoommatePost.findOneAndUpdate(
      { userId: req.user._id },
      { $set: update },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    )
      .populate('preferredPropertyId', 'title city locality rentMonthly images')
      .lean();

    res.json({ post, message: 'Roommate card saved.' });
  } catch (err) {
    next(err);
  }
}

export async function sendRoommateRequest(req, res, next) {
  try {
    const { postId } = req.params;
    const post = await RoommatePost.findById(postId);
    if (!post || !post.isActive) {
      return res.status(404).json({ message: 'Active roommate post not found.' });
    }

    if (post.userId.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot send a request to your own post.' });
    }

    const { User } = await import('../models/User.js');
    const recipient = await User.findById(post.userId).select('blockedUsers');
    const viewerBlockedRecipient = (req.user.blockedUsers || []).some(
      (id) => id.toString() === post.userId.toString()
    );
    const recipientBlockedViewer = (recipient?.blockedUsers || []).some(
      (id) => id.toString() === req.user._id.toString()
    );
    if (viewerBlockedRecipient || recipientBlockedViewer) {
      return res.status(403).json({ message: 'Cannot send request because one user blocked the other.' });
    }

    const [existingOutgoing, existingIncoming] = await Promise.all([
      RoommateRequest.findOne({ fromUserId: req.user._id, toUserId: post.userId }),
      RoommateRequest.findOne({ fromUserId: post.userId, toUserId: req.user._id }),
    ]);

    if (existingOutgoing) {
      return res.status(400).json({
        message:
          existingOutgoing.status === 'accepted'
            ? 'You are already connected with this roommate.'
            : 'You already sent a request to this roommate.',
      });
    }

    if (existingIncoming) {
      return res.status(400).json({
        message:
          existingIncoming.status === 'accepted'
            ? 'You are already connected with this roommate.'
            : 'This person has already sent you a request. Check Incoming Requests to accept!',
      });
    }

    const request = await RoommateRequest.create({
      fromUserId: req.user._id,
      toUserId: post.userId,
      postId: post._id,
      message: req.body?.message ? String(req.body.message).trim().slice(0, 300) : '',
    });

    res.status(201).json({
      request,
      message: 'Roommate request sent!',
    });
  } catch (err) {
    next(err);
  }
}

export async function respondToRoommateRequest(req, res, next) {
  try {
    const { requestId } = req.params;
    const { status } = req.body;

    if (!['accepted', 'declined'].includes(status)) {
      return res.status(400).json({ message: "Status must be 'accepted' or 'declined'." });
    }

    const request = await RoommateRequest.findById(requestId);
    if (!request) {
      return res.status(404).json({ message: 'Roommate request not found.' });
    }

    if (request.toUserId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to respond to this request.' });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ message: `Request is already ${request.status}.` });
    }

    if (status === 'accepted') {
      let conversation = await Conversation.findOne({ roommateRequestId: request._id });
      if (!conversation) {
        const post = await RoommatePost.findById(request.postId).select('preferredPropertyId');
        conversation = await Conversation.create({
          contextType: 'roommate',
          roommateRequestId: request._id,
          propertyId: post?.preferredPropertyId || null,
          tenantId: request.fromUserId,
          ownerId: request.toUserId,
        });
      }
      request.conversationId = conversation._id;
    }

    request.status = status;
    await request.save();

    res.json({
      request,
      conversationId: request.conversationId,
      message:
        status === 'accepted'
          ? 'Connection accepted! You can now chat securely.'
          : 'Request declined.',
    });
  } catch (err) {
    next(err);
  }
}

export async function cancelRoommateRequest(req, res, next) {
  try {
    const { requestId } = req.params;
    const request = await RoommateRequest.findById(requestId);
    if (!request) {
      return res.status(404).json({ message: 'Roommate request not found.' });
    }
    if (request.fromUserId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to cancel this request.' });
    }
    if (request.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending requests can be cancelled.' });
    }

    await request.deleteOne();
    res.json({ message: 'Request cancelled.' });
  } catch (err) {
    next(err);
  }
}
