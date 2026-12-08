import { Review } from '../models/Review.js';
import { Property } from '../models/Property.js';
import { VisitBooking } from '../models/VisitBooking.js';

export async function createReview(req, res, next) {
  try {
    const { propertyId, rating, cleanlinessScore, foodScore, comment } = req.body;

    if (!propertyId || !rating || !cleanlinessScore || !foodScore || !comment) {
      return res.status(400).json({
        message: 'propertyId, rating, cleanlinessScore, foodScore, and comment are required.',
      });
    }

    const property = await Property.findById(propertyId);
    if (!property || !property.isVerified) {
      return res.status(404).json({ message: 'Verified property not found.' });
    }

    // Objective 4 & Section 5.1: Post-visit verified ratings only after completing a visit
    const completedVisit = await VisitBooking.findOne({
      propertyId,
      tenantId: req.user._id,
      status: 'completed',
    });

    if (!completedVisit) {
      return res.status(403).json({
        message: 'Verified reviews can only be submitted after completing a property visit.',
      });
    }

    const review = await Review.create({
      propertyId,
      tenantId: req.user._id,
      rating: Number(rating),
      cleanlinessScore: Number(cleanlinessScore),
      foodScore: Number(foodScore),
      comment: comment.trim(),
    });

    const stats = await Review.aggregate([
      { $match: { propertyId: property._id } },
      {
        $group: {
          _id: '$propertyId',
          avgRating: { $avg: '$rating' },
          count: { $sum: 1 },
        },
      },
    ]);

    if (stats.length) {
      property.averageRating = Number(stats[0].avgRating.toFixed(1));
      property.reviewCount = stats[0].count;
      await property.save();
    }

    const populated = await Review.findById(review._id).populate('tenantId', 'name');
    res.status(201).json({ review: populated });
  } catch (err) {
    next(err);
  }
}

export async function getPropertyReviews(req, res, next) {
  try {
    const reviews = await Review.find({ propertyId: req.params.propertyId })
      .populate('tenantId', 'name')
      .sort({ createdAt: -1 });
    res.json({ reviews });
  } catch (err) {
    next(err);
  }
}
