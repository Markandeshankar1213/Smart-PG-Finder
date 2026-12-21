import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { User, LIFESTYLE_TAGS } from '../models/User.js';
import { Property } from '../models/Property.js';
import { signToken, setAuthCookie, clearAuthCookie } from '../middleware/auth.js';
import {
  sendPasswordResetOtpEmail,
  sendVerificationOtpEmail,
} from '../services/emailService.js';

const OTP_TTL_MS = 15 * 60 * 1000;

function generateNumericOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
}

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
    kyc: user.kyc || { status: 'none' },
    blockedUsers: (user.blockedUsers || []).map((id) => id.toString()),
    isActive: user.isActive,
    isEmailVerified: Boolean(user.isEmailVerified),
    authProvider: user.authProvider || 'local',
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
    const otp = generateNumericOtp();
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      role: assignedRole,
      phone: phone?.trim() || '',
      isEmailVerified: false,
      emailOtpHash: hashOtp(otp),
      emailOtpExpiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    sendVerificationOtpEmail({
      to: user.email,
      name: user.name,
      otp,
    }).catch(() => {});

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

export async function sendVerificationOtp(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    if (user.isEmailVerified) {
      return res.json({
        message: 'Email is already verified.',
        user: sanitizeUser(user),
      });
    }

    const otp = generateNumericOtp();
    user.emailOtpHash = hashOtp(otp);
    user.emailOtpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
    await user.save();

    const mailResult = await sendVerificationOtpEmail({
      to: user.email,
      name: user.name,
      otp,
    });
    if (!mailResult?.delivered) {
      return res.status(503).json({
        message: 'Unable to send verification email right now. Please check email configuration.',
      });
    }

    res.json({ message: 'Verification code sent to your email.' });
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(req, res, next) {
  try {
    const otp = String(req.body?.otp || '').trim();
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: 'A valid 6-digit verification code is required.' });
    }

    const user = await User.findById(req.user._id).select(
      '+emailOtpHash +emailOtpExpiresAt'
    );
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    if (user.isEmailVerified) {
      return res.json({
        message: 'Email is already verified.',
        user: sanitizeUser(user),
      });
    }

    const isExpired = !user.emailOtpExpiresAt || user.emailOtpExpiresAt <= new Date();
    if (!user.emailOtpHash || isExpired || user.emailOtpHash !== hashOtp(otp)) {
      return res.status(400).json({ message: 'Invalid or expired verification code.' });
    }

    user.isEmailVerified = true;
    user.emailOtpHash = '';
    user.emailOtpExpiresAt = null;
    await user.save();

    res.json({
      message: 'Email verified successfully.',
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    if (!email) {
      return res.status(400).json({ message: 'Email address is required.' });
    }

    const user = await User.findOne({ email });
    if (user && user.isActive) {
      const otp = generateNumericOtp();
      user.resetOtpHash = hashOtp(otp);
      user.resetOtpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
      await user.save();

      const mailResult = await sendPasswordResetOtpEmail({
        to: user.email,
        name: user.name,
        otp,
      });
      if (!mailResult?.delivered) {
        return res.status(503).json({
          message: 'Unable to send reset email right now. Please try again shortly.',
        });
      }
    }

    res.json({
      message:
        'If an account exists for that email, a 6-digit password reset code has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    const otp = String(req.body?.otp || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!email || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        message: 'Email and a valid 6-digit reset code are required.',
      });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({
        message: 'New password must be at least 6 characters.',
      });
    }

    const user = await User.findOne({ email }).select(
      '+resetOtpHash +resetOtpExpiresAt +passwordHash'
    );
    const isExpired = !user?.resetOtpExpiresAt || user.resetOtpExpiresAt <= new Date();
    if (
      !user ||
      !user.isActive ||
      !user.resetOtpHash ||
      isExpired ||
      user.resetOtpHash !== hashOtp(otp)
    ) {
      return res.status(400).json({ message: 'Invalid or expired reset code.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetOtpHash = '';
    user.resetOtpExpiresAt = null;
    user.isEmailVerified = true;
    await user.save();

    res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (err) {
    next(err);
  }
}

export async function googleAuth(req, res, next) {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      return res.status(501).json({
        message: 'Google Sign-In is not configured on the server yet.',
      });
    }

    const { credential, role } = req.body || {};
    if (!credential || typeof credential !== 'string') {
      return res.status(400).json({ message: 'Google credential token is required.' });
    }

    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    if (!verifyRes.ok) {
      return res.status(401).json({ message: 'Invalid Google sign-in token.' });
    }

    const payload = await verifyRes.json();
    const isVerified = payload.email_verified === true || payload.email_verified === 'true';
    if (payload.aud !== clientId || !payload.email || !isVerified) {
      return res.status(401).json({ message: 'Google account verification failed.' });
    }

    const email = payload.email.toLowerCase().trim();
    let user = await User.findOne({ email });

    if (user) {
      if (!user.isActive) {
        return res.status(403).json({ message: 'Account has been deactivated. Contact admin.' });
      }
      let modified = false;
      if (!user.googleId && payload.sub) {
        user.googleId = payload.sub;
        modified = true;
      }
      if (!user.isEmailVerified) {
        user.isEmailVerified = true;
        modified = true;
      }
      if (modified) await user.save();
    } else {
      const assignedRole = role === 'owner' ? 'owner' : 'tenant';
      const randomHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
      user = await User.create({
        name: (payload.name || email.split('@')[0]).trim().slice(0, 80),
        email,
        passwordHash: randomHash,
        role: assignedRole,
        authProvider: 'google',
        googleId: payload.sub || '',
        isEmailVerified: true,
      });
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
