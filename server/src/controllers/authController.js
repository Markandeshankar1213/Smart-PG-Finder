import bcrypt from 'bcryptjs';
import { User, LIFESTYLE_TAGS } from '../models/User.js';
import { Property } from '../models/Property.js';
import { signToken, setAuthCookie, clearAuthCookie } from '../middleware/auth.js';

function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    preferences: user.preferences,
    savedProperties: user.savedProperties,
    publicKey: user.publicKey || null,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

export async function register(req, res, next) {
  try {
    const { name, email, password, role, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const allowedPublicRoles = ['tenant', 'owner'];
    const assignedRole = allowedPublicRoles.includes(role) ? role : 'tenant';

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      role: assignedRole,
      phone: phone?.trim() || '',
    });

    const token = signToken(user);
    setAuthCookie(res, token);

    res.status(201).json({
      user: sanitizeUser(user),
      token,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: 'Account has been deactivated. Contact admin.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user);
    setAuthCookie(res, token);

    res.json({
      user: sanitizeUser(user),
      token,
    });
  } catch (err) {
    next(err);
  }
}

export function logout(_req, res) {
  clearAuthCookie(res);
  res.json({ message: 'Logged out successfully' });
}

export async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user._id)
      .select('-passwordHash')
      .populate({
        path: 'savedProperties',
        match: { isVerified: true },
        select: 'title city locality type genderAllowed rentMonthly deposit images availableBeds location averageRating reviewCount',
      });

    res.json({ user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function updatePreferences(req, res, next) {
  try {
    const { name, phone, lifestyleTags, preferredCity, maxBudget, genderPreference } = req.body;
    const user = await User.findById(req.user._id);

    if (name) user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();

    if (Array.isArray(lifestyleTags)) {
      user.preferences.lifestyleTags = lifestyleTags.filter((t) =>
        LIFESTYLE_TAGS.includes(t)
      );
    }
    if (preferredCity !== undefined) {
      user.preferences.preferredCity = preferredCity.trim();
    }
    if (maxBudget !== undefined) {
      user.preferences.maxBudget = Math.max(1000, Number(maxBudget) || 20000);
    }
    if (['Boys', 'Girls', 'Co-ed', 'Any'].includes(genderPreference)) {
      user.preferences.genderPreference = genderPreference;
    }

    await user.save();
    res.json({ user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function toggleWishlist(req, res, next) {
  try {
    const { propertyId } = req.params;
    const property = await Property.findById(propertyId);
    if (!property || !property.isVerified) {
      return res.status(404).json({ message: 'Verified property not found.' });
    }

    const user = await User.findById(req.user._id);
    const idx = user.savedProperties.findIndex((id) => id.toString() === propertyId);

    let saved = false;
    if (idx >= 0) {
      user.savedProperties.splice(idx, 1);
    } else {
      user.savedProperties.push(property._id);
      saved = true;
    }

    await user.save();
    res.json({
      saved,
      savedProperties: user.savedProperties,
    });
  } catch (err) {
    next(err);
  }
}
