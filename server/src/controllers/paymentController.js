import crypto from 'node:crypto';
import { Property } from '../models/Property.js';
import { TokenBooking } from '../models/TokenBooking.js';

export function computeTokenAmountInr(property) {
  const base = Math.round(Number(property?.rentMonthly || 4000) * 0.25);
  return Math.min(5000, Math.max(1000, base));
}

function generateReceiptNumber() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SPG-${year}-${suffix}`;
}

function timingSafeHexEqual(a = '', b = '') {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function finalizePaidBooking({ booking, paymentId, signature = '' }) {
  if (booking.status === 'paid') {
    return { booking, alreadyPaid: true };
  }

  const decrementedProperty = await Property.findOneAndUpdate(
    { _id: booking.propertyId, availableBeds: { $gt: 0 } },
    { $inc: { availableBeds: -1 } },
    { new: true }
  );

  booking.status = 'paid';
  booking.paymentId = paymentId;
  booking.signature = signature;
  booking.paidAt = new Date();
  booking.bedLocked = Boolean(decrementedProperty);
  await booking.save();

  return { booking, alreadyPaid: false, property: decrementedProperty };
}

export async function createTokenOrder(req, res, next) {
  try {
    const { propertyId, moveInDate } = req.body;
    if (!propertyId || !moveInDate || !String(moveInDate).trim()) {
      return res.status(400).json({ message: 'propertyId and moveInDate are required.' });
    }

    const property = await Property.findById(propertyId).select(
      'ownerId title rentMonthly availableBeds isVerified'
    );
    if (!property || !property.isVerified) {
      return res.status(404).json({ message: 'Verified property not found.' });
    }
    if (property.ownerId.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'Owners cannot book their own property.' });
    }
    if (property.availableBeds <= 0) {
      return res.status(409).json({
        message: 'No vacant beds are currently open to reserve at this property.',
      });
    }

    const amountInr = computeTokenAmountInr(property);
    const amountPaise = amountInr * 100;
    const receiptNumber = generateReceiptNumber();

    const rzpKeyId = process.env.RAZORPAY_KEY_ID;
    const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET;

    let orderId;
    let provider = 'demo_sandbox';

    if (rzpKeyId && rzpKeySecret) {
      const auth = Buffer.from(`${rzpKeyId}:${rzpKeySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: receiptNumber,
          notes: {
            propertyId: property._id.toString(),
            tenantId: req.user._id.toString(),
          },
        }),
        signal: AbortSignal.timeout(8000),
      });

      const rzpData = await rzpRes.json().catch(() => ({}));
      if (!rzpRes.ok || !rzpData.id) {
        return res.status(502).json({
          message: rzpData?.error?.description || 'Failed to create Razorpay order.',
        });
      }
      orderId = rzpData.id;
      provider = 'razorpay';
    } else {
      orderId = `order_demo_${crypto.randomBytes(6).toString('hex')}`;
    }

    const booking = await TokenBooking.create({
      propertyId: property._id,
      tenantId: req.user._id,
      ownerId: property.ownerId,
      amountInr,
      currency: 'INR',
      moveInDate: String(moveInDate).trim().slice(0, 30),
      provider,
      orderId,
      receiptNumber,
      status: 'created',
    });

    res.status(201).json({
      booking,
      order: {
        id: orderId,
        amountPaise,
        amountInr,
        currency: 'INR',
        keyId: provider === 'razorpay' ? rzpKeyId : null,
        mode: provider,
        propertyTitle: property.title,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyTokenPayment(req, res, next) {
  try {
    const { orderId, razorpayPaymentId, razorpaySignature } = req.body;
    if (!orderId) {
      return res.status(400).json({ message: 'orderId is required.' });
    }

    const booking = await TokenBooking.findOne({ orderId });
    if (!booking) {
      return res.status(404).json({ message: 'Token booking order not found.' });
    }
    if (booking.tenantId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to verify this booking.' });
    }

    let verifiedPaymentId = razorpayPaymentId || '';
    if (booking.provider === 'razorpay') {
      const secret = process.env.RAZORPAY_KEY_SECRET;
      if (!secret || !razorpayPaymentId || !razorpaySignature) {
        return res.status(400).json({ message: 'Missing Razorpay payment signature fields.' });
      }
      const expected = crypto
        .createHmac('sha256', secret)
        .update(`${orderId}|${razorpayPaymentId}`)
        .digest('hex');
      if (!timingSafeHexEqual(expected, razorpaySignature)) {
        return res.status(400).json({ message: 'Invalid payment signature.' });
      }
    } else {
      verifiedPaymentId = verifiedPaymentId || `pay_demo_${crypto.randomBytes(6).toString('hex')}`;
    }

    const { booking: updated } = await finalizePaidBooking({
      booking,
      paymentId: verifiedPaymentId,
      signature: razorpaySignature || 'demo_verified',
    });

    const populated = await TokenBooking.findById(updated._id)
      .populate('propertyId', 'title city locality rentMonthly deposit availableBeds totalBeds')
      .populate('tenantId', 'name email')
      .populate('ownerId', 'name email')
      .lean();

    res.json({
      booking: populated,
      message: populated.bedLocked
        ? 'Token payment verified and 1 bed locked for your move-in!'
        : 'Payment recorded, but the last vacant bed was just taken before settlement.',
    });
  } catch (err) {
    next(err);
  }
}

export async function handleRazorpayWebhook(req, res, next) {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) {
      return res.status(503).json({ message: 'Webhook secret not configured.' });
    }

    const signature = req.headers['x-razorpay-signature'];
    const raw = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
    const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');

    if (!timingSafeHexEqual(expected, String(signature || ''))) {
      return res.status(400).json({ message: 'Invalid webhook signature.' });
    }

    const event = req.body?.event;
    const entity = req.body?.payload?.payment?.entity;
    if (event === 'payment.captured' && entity?.order_id) {
      const booking = await TokenBooking.findOne({ orderId: entity.order_id });
      if (booking) {
        await finalizePaidBooking({
          booking,
          paymentId: entity.id || '',
          signature: String(signature || ''),
        });
      }
    }

    res.json({ received: true });
  } catch (err) {
    next(err);
  }
}

export async function listMyTokenBookings(req, res, next) {
  try {
    const query =
      req.user.role === 'owner'
        ? { ownerId: req.user._id, status: 'paid' }
        : { tenantId: req.user._id };

    const bookings = await TokenBooking.find(query)
      .populate('propertyId', 'title city locality address rentMonthly deposit images')
      .populate('tenantId', 'name email')
      .populate('ownerId', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ bookings });
  } catch (err) {
    next(err);
  }
}

export async function getBookingReceipt(req, res, next) {
  try {
    const booking = await TokenBooking.findById(req.params.bookingId)
      .populate('propertyId', 'title city locality address type rentMonthly deposit')
      .populate('tenantId', 'name email')
      .populate('ownerId', 'name email')
      .lean();

    if (!booking) {
      return res.status(404).json({ message: 'Receipt not found.' });
    }

    const uid = req.user._id.toString();
    const isAllowed =
      req.user.role === 'admin' ||
      booking.tenantId?._id?.toString() === uid ||
      booking.ownerId?._id?.toString() === uid;

    if (!isAllowed) {
      return res.status(403).json({ message: 'Not authorized to view this receipt.' });
    }

    res.json({ receipt: booking });
  } catch (err) {
    next(err);
  }
}
