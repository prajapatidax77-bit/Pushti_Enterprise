import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { Company } from '../models/Company.js';
import { config } from '../config/config.js';

const generateToken = (id) => {
  return jwt.sign({ id }, config.jwtSecret, { expiresIn: config.jwtExpire });
};

export const register = async (req, res, next) => {
  try {
    const { firstName, lastName, username, email, password, role } = req.body;

    if (!username || !password || !firstName) {
      return res.status(400).json({
        success: false,
        message: 'First name, username and password are required'
      });
    }

    const cleanUsername = username.trim().toLowerCase();
    const existing = await User.findOne({ username: cleanUsername });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Username is already taken' });
    }

    const user = await User.create({
      firstName: firstName.trim(),
      lastName: (lastName || '').trim(),
      username: cleanUsername,
      email: email ? email.trim().toLowerCase() : `${cleanUsername}@tally.local`,
      password,
      role: role || 'admin'
    });

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active,
        token: generateToken(user._id)
      }
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const identifier = (req.body.username || req.body.email || req.body.userIdentifier || '').trim();
    const password = req.body.password;

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide username and password'
      });
    }

    // Search by username or email (case-insensitive)
    const user = await User.findOne({
      $or: [
        { username: identifier.toLowerCase() },
        { email: identifier.toLowerCase() }
      ]
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password'
      });
    }

    if (user.active === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account is deactivated. Please contact the administrator.'
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password'
      });
    }

    let company = await Company.findOne();
    if (!company) {
      company = await Company.create({
        companyName: 'Tally Prime Solutions Pvt. Ltd.',
        financialYear: '2026-2027'
      });
    }

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        name: user.name || `${user.firstName} ${user.lastName || ''}`.trim(),
        email: user.email,
        role: user.role,
        active: user.active,
            token: generateToken(user._id),
        company
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    res.json({
      success: true,
      data: req.user
    });
  } catch (error) {
    next(error);
  }
};
