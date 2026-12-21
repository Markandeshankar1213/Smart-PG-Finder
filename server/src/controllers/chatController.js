import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { Property } from '../models/Property.js';
import { User } from '../models/User.js';
import { getIO } from '../socket.js';

function isValidEcPublicKey(jwk) {
  return (
    jwk &&
    typeof jwk === 'object' &&
    jwk.kty === 'EC' &&
    jwk.crv === 'P-256' &&
    typeof jwk.x === 'string' &&
    typeof jwk.y === 'string'
  );
}

export async function publishPublicKey(req, res, next) {
  try {
    const { publicKey } = req.body;
    if (!isValidEcPublicKey(publicKey)) {
      return res.status(400).json({
        message: 'Valid ECDH P-256 JWK publicKey is required.',
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        publicKey: {
          kty: publicKey.kty,
          crv: publicKey.crv,
          x: publicKey.x,
          y: publicKey.y,
          ext: true,
        },
      },
      { new: true }
    ).select('_id name role publicKey');

    const io = getIO();
    if (io) {
      io.emit('chat:key-ready', {
        userId: user._id.toString(),
        publicKey: user.publicKey,
      });
    }

    res.json({ publicKey: user.publicKey });
  } catch (err) {
    next(err);
  }
}

export async function createOrGetConversation(req, res, next) {
  try {
    const { propertyId, tenantId: bodyTenantId } = req.body;
    if (!propertyId) {
      return res.status(400).json({ message: 'propertyId is required.' });
    }

    const property = await Property.findById(propertyId).select(
      'ownerId isVerified title city locality'
    );
    if (!property || !property.isVerified) {
      return res.status(404).json({ message: 'Verified property not found.' });
    }

    const ownerId = property.ownerId.toString();
    const userId = req.user._id.toString();

    let tenantId;
    if (req.user.role === 'owner' && userId === ownerId) {
      if (!bodyTenantId) {
        return res
          .status(400)
          .json({ message: 'tenantId is required when owner initiates chat.' });
      }
      tenantId = bodyTenantId;
    } else {
      if (userId === ownerId) {
        return res
          .status(400)
          .json({ message: 'You cannot start a conversation on your own property.' });
      }
      tenantId = userId;
    }

    let conversation = await Conversation.findOne({
      propertyId: property._id,
      tenantId,
      ownerId,
    });

    if (!conversation) {
      conversation = await Conversation.create({
        propertyId: property._id,
        tenantId,
        ownerId,
      });
    }

    const populated = await Conversation.findById(conversation._id)
      .populate('propertyId', 'title city locality rentMonthly images type')
      .populate('tenantId', 'name role publicKey')
      .populate('ownerId', 'name role publicKey')
      .lean();

    res.status(200).json({ conversation: populated });
  } catch (err) {
    next(err);
  }
}

export async function listMyConversations(req, res, next) {
  try {
    const userId = req.user._id;
    const conversations = await Conversation.find({
      $or: [{ tenantId: userId }, { ownerId: userId }],
    })
      .populate('propertyId', 'title city locality rentMonthly images type')
      .populate('tenantId', 'name role publicKey')
      .populate('ownerId', 'name role publicKey')
      .sort({ lastMessageAt: -1 })
      .lean();

    const convoIds = conversations.map((c) => c._id);
    const unreadAgg = await Message.aggregate([
      {
        $match: {
          conversationId: { $in: convoIds },
          senderId: { $ne: userId },
          readBy: { $ne: userId },
        },
      },
      { $group: { _id: '$conversationId', count: { $sum: 1 } } },
    ]);

    const unreadMap = new Map(unreadAgg.map((u) => [u._id.toString(), u.count]));

    const enriched = conversations.map((c) => ({
      ...c,
      unreadCount: unreadMap.get(c._id.toString()) || 0,
    }));

    res.json({ conversations: enriched });
  } catch (err) {
    next(err);
  }
}

async function computeUnreadCount(userObjectId) {
  const myConvos = await Conversation.find({
    $or: [{ tenantId: userObjectId }, { ownerId: userObjectId }],
  }).select('_id');

  return Message.countDocuments({
    conversationId: { $in: myConvos.map((c) => c._id) },
    senderId: { $ne: userObjectId },
    readBy: { $ne: userObjectId },
  });
}

async function markConversationMessagesRead(conversationId, userObjectId) {
  await Message.updateMany(
    {
      conversationId,
      senderId: { $ne: userObjectId },
      readBy: { $ne: userObjectId },
    },
    { $addToSet: { readBy: userObjectId } }
  );

  const unreadCount = await computeUnreadCount(userObjectId);
  const io = getIO();
  if (io) {
    io.to(`user:${userObjectId.toString()}`).emit('chat:read', {
      conversationId: conversationId.toString(),
      unreadCount,
    });
  }
  return unreadCount;
}

export async function getConversationMessages(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user._id.toString();

    const conversation = await Conversation.findById(id)
      .populate('propertyId', 'title city locality rentMonthly images type')
      .populate('tenantId', 'name role publicKey')
      .populate('ownerId', 'name role publicKey')
      .lean();

    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found.' });
    }

    const isParticipant =
      conversation.tenantId?._id?.toString() === userId ||
      conversation.ownerId?._id?.toString() === userId;

    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized to view this conversation.' });
    }

    const unreadCount = await markConversationMessagesRead(id, req.user._id);

    const messages = await Message.find({ conversationId: id })
      .sort({ createdAt: 1 })
      .lean();

    res.json({ conversation, messages, unreadCount });
  } catch (err) {
    next(err);
  }
}

export async function markConversationRead(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user._id.toString();

    const conversation = await Conversation.findById(id).select('tenantId ownerId');
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found.' });
    }

    const isParticipant =
      conversation.tenantId?.toString() === userId ||
      conversation.ownerId?.toString() === userId;

    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized to update this conversation.' });
    }

    const unreadCount = await markConversationMessagesRead(id, req.user._id);
    res.json({ unreadCount });
  } catch (err) {
    next(err);
  }
}

export async function sendEncryptedMessage(req, res, next) {
  try {
    const { id } = req.params;
    const { ciphertext, iv, senderPublicKey, recipientPublicKey, plaintext, text } =
      req.body;

    // Enforce strict E2EE: server refuses unencrypted plaintext payloads
    if (plaintext !== undefined || text !== undefined) {
      return res.status(400).json({
        message: 'Plaintext messages are rejected. Encrypt message client-side first.',
      });
    }

    if (
      typeof ciphertext !== 'string' ||
      !ciphertext.trim() ||
      typeof iv !== 'string' ||
      !iv.trim() ||
      !isValidEcPublicKey(senderPublicKey) ||
      !isValidEcPublicKey(recipientPublicKey)
    ) {
      return res.status(400).json({
        message: 'Encrypted ciphertext, iv, senderPublicKey, and recipientPublicKey are required.',
      });
    }

    const conversation = await Conversation.findById(id);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found.' });
    }

    const userId = req.user._id.toString();
    const isTenant = conversation.tenantId.toString() === userId;
    const isOwner = conversation.ownerId.toString() === userId;

    if (!isTenant && !isOwner) {
      return res.status(403).json({ message: 'Not authorized to send messages here.' });
    }

    const peerId = isTenant ? conversation.ownerId : conversation.tenantId;
    const recipient = await User.findById(peerId).select('blockedUsers');
    const senderBlockedPeer = (req.user.blockedUsers || []).some(
      (bid) => bid.toString() === peerId.toString()
    );
    const peerBlockedSender = (recipient?.blockedUsers || []).some(
      (bid) => bid.toString() === userId
    );
    if (senderBlockedPeer || peerBlockedSender) {
      return res.status(403).json({
        message: 'Messaging unavailable because one participant has blocked the other.',
      });
    }

    const message = await Message.create({
      conversationId: conversation._id,
      senderId: req.user._id,
      ciphertext: ciphertext.trim(),
      iv: iv.trim(),
      senderPublicKey,
      recipientPublicKey,
      readBy: [req.user._id],
    });

    conversation.lastMessageAt = new Date();
    await conversation.save();

    const recipientId = isTenant
      ? conversation.ownerId.toString()
      : conversation.tenantId.toString();

    const io = getIO();
    if (io) {
      io.to(`conversation:${id}`).emit('chat:message', message);
      io.to(`user:${recipientId}`).emit('chat:notification', {
        conversationId: id,
        messageId: message._id,
      });
    }

    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
}

export async function getUnreadCount(req, res, next) {
  try {
    const count = await computeUnreadCount(req.user._id);
    res.json({ unreadCount: count });
  } catch (err) {
    next(err);
  }
}
