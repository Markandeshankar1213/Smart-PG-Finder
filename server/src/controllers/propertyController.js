import { Property, PROPERTY_TYPES, GENDER_CATEGORIES } from '../models/Property.js';
import { User } from '../models/User.js';
import { VisitBooking } from '../models/VisitBooking.js';
import { Review } from '../models/Review.js';
import { BedAlert } from '../models/BedAlert.js';
import { storeUploadedImages } from '../services/uploadService.js';
import { fetchNearbyEssentials } from '../services/nearbyService.js';
import { notifyMatchingBedAlerts } from '../services/bedAlertService.js';
import { computePropertyCompatibility as computeCompatibility } from '../utils/compatibility.js';

function parseArrayField(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
    } catch {
      // Fall back to comma-separated string
    }
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export async function getDiscoveryMeta(_req, res, next) {
  try {
    const [cities, landmarkAgg] = await Promise.all([
      Property.distinct('city', { isVerified: true }),
      Property.aggregate([
        {
          $match: {
            isVerified: true,
            landmark: { $exists: true, $ne: '' },
          },
        },
        {
          $group: {
            _id: { landmark: '$landmark', city: '$city' },
            count: { $sum: 1 },
            coordinates: { $first: '$location.coordinates' },
          },
        },
        { $sort: { count: -1, '_id.landmark': 1 } },
        { $limit: 8 },
      ]),
    ]);

    const hubs = landmarkAgg
      .filter((item) => Array.isArray(item.coordinates) && item.coordinates.length === 2)
      .map((item) => ({
        name: item._id.landmark,
        city: item._id.city,
        lng: item.coordinates[0],
        lat: item.coordinates[1],
        count: item.count,
      }));

    res.json({
      cities: cities.filter(Boolean).sort(),
      hubs,
    });
  } catch (err) {
    next(err);
  }
}

export async function listProperties(req, res, next) {
  try {
    const {
      city,
      type,
      genderAllowed,
      minRent,
      maxRent,
      amenities,
      lifestyleTags,
      search,
      lat,
      lng,
      radiusKm = 5,
      onlyAvailable,
      sort = 'relevance',
      page = 1,
      limit = 40,
    } = req.query;

    const matchQuery = { isVerified: true };

    if (city && city.trim()) {
      matchQuery.city = new RegExp(city.trim(), 'i');
    }
    if (type && PROPERTY_TYPES.includes(type)) {
      matchQuery.type = type;
    }
    if (genderAllowed && GENDER_CATEGORIES.includes(genderAllowed)) {
      matchQuery.genderAllowed = genderAllowed;
    }
    if (minRent || maxRent) {
      matchQuery.rentMonthly = {};
      if (minRent) matchQuery.rentMonthly.$gte = Number(minRent);
      if (maxRent) matchQuery.rentMonthly.$lte = Number(maxRent);
    }
    if (onlyAvailable === 'true') {
      matchQuery.availableBeds = { $gt: 0 };
    }

    const amenityList = parseArrayField(amenities);
    if (amenityList.length) {
      matchQuery.amenities = { $all: amenityList };
    }

    const tagList = parseArrayField(lifestyleTags);
    if (tagList.length) {
      matchQuery.roommatePreferences = { $all: tagList };
    }

    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      matchQuery.$or = [
        { title: rx },
        { city: rx },
        { locality: rx },
        { district: rx },
        { state: rx },
        { pincode: rx },
        { landmark: rx },
        { address: rx },
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 40));
    const skip = (pageNum - 1) * limitNum;

    let properties = [];
    let total = 0;

    const parsedLat = lat !== undefined && lat !== '' ? Number(lat) : null;
    const parsedLng = lng !== undefined && lng !== '' ? Number(lng) : null;

    if (
      parsedLat !== null &&
      parsedLng !== null &&
      !Number.isNaN(parsedLat) &&
      !Number.isNaN(parsedLng)
    ) {
      const clampedRadiusKm = Math.min(50, Math.max(0.5, Number(radiusKm) || 5));
      const maxDistanceMeters = clampedRadiusKm * 1000;

      const pipeline = [
        {
          $geoNear: {
            near: { type: 'Point', coordinates: [parsedLng, parsedLat] },
            distanceField: 'distanceMeters',
            maxDistance: maxDistanceMeters,
            query: matchQuery,
            spherical: true,
          },
        },
        {
          $facet: {
            metadata: [{ $count: 'total' }],
            data: [{ $skip: skip }, { $limit: limitNum }],
          },
        },
      ];

      const [result] = await Property.aggregate(pipeline);
      total = result?.metadata?.[0]?.total || 0;
      properties = (result?.data || []).map((p) => ({
        ...p,
        distanceKm: Number((p.distanceMeters / 1000).toFixed(2)),
      }));
    } else {
      const sortMap = {
        rent_asc: { rentMonthly: 1 },
        rent_desc: { rentMonthly: -1 },
        rating: { averageRating: -1, reviewCount: -1 },
        newest: { createdAt: -1 },
        relevance: { averageRating: -1, createdAt: -1 },
      };

      const [items, count] = await Promise.all([
        Property.find(matchQuery)
          .sort(sortMap[sort] || sortMap.relevance)
          .skip(skip)
          .limit(limitNum)
          .lean(),
        Property.countDocuments(matchQuery),
      ]);
      properties = items;
      total = count;
    }

    const userTags = req.user?.preferences?.lifestyleTags || [];
    const enriched = properties.map((prop) => ({
      ...prop,
      compatibilityScore: computeCompatibility(prop.roommatePreferences, userTags),
    }));

    res.json({
      properties: enriched,
      pagination: {
        total,
        page: pageNum,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getPropertyById(req, res, next) {
  try {
    const property = await Property.findById(req.params.id)
      .populate('ownerId', 'name publicKey kyc.status')
      .lean();

    if (!property) {
      return res.status(404).json({ message: 'Property not found.' });
    }

    const isOwnerOrAdmin =
      req.user &&
      (req.user.role === 'admin' ||
        property.ownerId?._id?.toString() === req.user._id.toString());

    if (!property.isVerified && !isOwnerOrAdmin) {
      return res.status(403).json({ message: 'This property is pending admin verification.' });
    }

    const reviews = await Review.find({ propertyId: property._id })
      .populate('tenantId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    let canReview = false;
    let hasReviewed = false;
    if (req.user && req.user.role === 'tenant') {
      const [completedVisit, existingReview] = await Promise.all([
        VisitBooking.findOne({
          propertyId: property._id,
          tenantId: req.user._id,
          status: 'completed',
        }),
        Review.findOne({
          propertyId: property._id,
          tenantId: req.user._id,
        }),
      ]);
      hasReviewed = Boolean(existingReview);
      canReview = Boolean(completedVisit) && !hasReviewed;
    }

    const userTags = req.user?.preferences?.lifestyleTags || [];
    res.json({
      property: {
        ...property,
        compatibilityScore: computeCompatibility(property.roommatePreferences, userTags),
      },
      reviews,
      canReview,
      hasReviewed,
    });
  } catch (err) {
    next(err);
  }
}

export async function createProperty(req, res, next) {
  try {
    const {
      title,
      description,
      city,
      locality,
      district,
      state,
      pincode,
      address,
      landmark,
      type,
      genderAllowed,
      rentMonthly,
      deposit,
      amenities,
      houseRules,
      roommatePreferences,
      totalBeds,
      availableBeds,
      latitude,
      longitude,
      imageUrls,
    } = req.body;

    const lat = Number(latitude);
    const lng = Number(longitude);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ message: 'Valid latitude and longitude coordinates are required.' });
    }

    const imageFiles = Array.isArray(req.files) ? req.files : req.files?.images || [];
    const docFiles = !Array.isArray(req.files) ? req.files?.verificationDoc || [] : [];

    const [uploadedImages, uploadedDocs] = await Promise.all([
      storeUploadedImages(imageFiles),
      storeUploadedImages(docFiles),
    ]);
    const providedUrls = parseArrayField(imageUrls).map((url) => ({
      url,
      publicId: '',
    }));

    const verificationDoc = uploadedDocs[0]
      ? {
          url: uploadedDocs[0].url,
          publicId: uploadedDocs[0].publicId || '',
          docType: String(req.body.verificationDocType || 'Ownership Proof').slice(0, 60),
        }
      : { url: '', publicId: '', docType: '' };

    const images = [...uploadedImages, ...providedUrls];
    if (!images.length) {
      images.push({
        url: '/room-placeholder.svg',
        publicId: 'default-placeholder',
      });
    }

    const parsedTotalBeds = Math.max(1, Number(totalBeds) || 1);
    const parsedAvailableBeds =
      availableBeds !== undefined
        ? Math.min(parsedTotalBeds, Math.max(0, Number(availableBeds)))
        : parsedTotalBeds;

    const property = await Property.create({
      ownerId: req.user._id,
      title,
      description,
      city,
      locality: locality || '',
      district: district ? String(district).trim() : '',
      state: state ? String(state).trim() : '',
      pincode: pincode ? String(pincode).trim() : '',
      address,
      landmark: landmark || '',
      type,
      genderAllowed,
      rentMonthly: Number(rentMonthly),
      deposit: Number(deposit) || 0,
      amenities: parseArrayField(amenities),
      houseRules: parseArrayField(houseRules),
      roommatePreferences: parseArrayField(roommatePreferences),
      totalBeds: parsedTotalBeds,
      availableBeds: parsedAvailableBeds,
      images,
      location: {
        type: 'Point',
        coordinates: [lng, lat],
      },
      isVerified: false,
      verificationDoc,
    });

    res.status(201).json({ property });
  } catch (err) {
    next(err);
  }
}

export async function getMyProperties(req, res, next) {
  try {
    const properties = await Property.find({ ownerId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ properties });
  } catch (err) {
    next(err);
  }
}

export async function updateProperty(req, res, next) {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ message: 'Property not found.' });
    }

    const isOwner = property.ownerId.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to update this property.' });
    }

    const previousBeds = property.availableBeds;

    const updatable = [
      'title',
      'description',
      'city',
      'locality',
      'district',
      'state',
      'pincode',
      'address',
      'landmark',
      'type',
      'genderAllowed',
      'rentMonthly',
      'deposit',
      'totalBeds',
      'availableBeds',
    ];

    for (const field of updatable) {
      if (req.body[field] !== undefined) {
        property[field] = req.body[field];
      }
    }

    if (req.body.amenities !== undefined) {
      property.amenities = parseArrayField(req.body.amenities);
    }
    if (req.body.houseRules !== undefined) {
      property.houseRules = parseArrayField(req.body.houseRules);
    }
    if (req.body.roommatePreferences !== undefined) {
      property.roommatePreferences = parseArrayField(req.body.roommatePreferences);
    }
    if (req.body.latitude !== undefined && req.body.longitude !== undefined) {
      const lat = Number(req.body.latitude);
      const lng = Number(req.body.longitude);
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
        property.location = { type: 'Point', coordinates: [lng, lat] };
      }
    }

    const imageFiles = Array.isArray(req.files) ? req.files : req.files?.images || [];
    const docFiles = !Array.isArray(req.files) ? req.files?.verificationDoc || [] : [];

    if (imageFiles.length) {
      const newImages = await storeUploadedImages(imageFiles);
      property.images.push(...newImages);
    }
    if (docFiles.length) {
      const [newDoc] = await storeUploadedImages(docFiles);
      if (newDoc) {
        property.verificationDoc = {
          url: newDoc.url,
          publicId: newDoc.publicId || '',
          docType: String(req.body.verificationDocType || 'Ownership Proof').slice(0, 60),
        };
      }
    }

    if (property.availableBeds > property.totalBeds) {
      property.availableBeds = property.totalBeds;
    }

    await property.save();
    if (previousBeds === 0 && property.availableBeds > 0 && property.isVerified) {
      await notifyMatchingBedAlerts({
        property,
        previousBeds,
        wasVerified: true,
      }).catch(() => {});
    }
    res.json({ property });
  } catch (err) {
    next(err);
  }
}

export async function updateBedCount(req, res, next) {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ message: 'Property not found.' });
    }
    if (
      property.ownerId.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({ message: 'Not authorized to update bed availability.' });
    }

    const beds = Number(req.body.availableBeds);
    if (Number.isNaN(beds) || beds < 0 || beds > property.totalBeds) {
      return res.status(400).json({
        message: `Available beds must be between 0 and ${property.totalBeds}.`,
      });
    }

    const previousBeds = property.availableBeds;
    property.availableBeds = beds;
    await property.save();
    if (previousBeds === 0 && beds > 0 && property.isVerified) {
      await notifyMatchingBedAlerts({
        property,
        previousBeds,
        wasVerified: true,
      }).catch(() => {});
    }
    res.json({ property });
  } catch (err) {
    next(err);
  }
}

export async function flagProperty(req, res, next) {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ message: 'Property not found.' });
    }

    property.isFlagged = true;
    property.flagReason = (req.body.reason || 'Reported by user for review').trim();
    await property.save();

    res.json({ message: 'Listing flagged for administrator moderation.' });
  } catch (err) {
    next(err);
  }
}

export async function deleteProperty(req, res, next) {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ message: 'Property not found.' });
    }
    if (
      property.ownerId.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({ message: 'Not authorized to delete this property.' });
    }

    await Promise.all([
      VisitBooking.deleteMany({ propertyId: property._id }),
      Review.deleteMany({ propertyId: property._id }),
      BedAlert.deleteMany({ propertyId: property._id }),
      User.updateMany({}, { $pull: { savedProperties: property._id } }),
      property.deleteOne(),
    ]);
    res.json({ message: 'Property removed.' });
  } catch (err) {
    next(err);
  }
}

export async function getNearbyEssentials(req, res, next) {
  try {
    const property = await Property.findById(req.params.id).select('location isVerified');
    if (!property || !property.location?.coordinates?.length) {
      return res.status(404).json({ message: 'Property not found.' });
    }

    const [lng, lat] = property.location.coordinates;
    const result = await fetchNearbyEssentials({
      propertyId: property._id.toString(),
      lat,
      lng,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
}
