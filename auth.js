const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Protect routes
exports.protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized. Token missing.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-password');

    if (!req.user || !req.user.isActive) {
      return res.status(401).json({ success: false, message: 'User not found or inactive.' });
    }
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Token invalid or expired.' });
  }
};

// Require premium subscription
exports.requirePremium = (req, res, next) => {
  if (!req.user.isPremium) {
    return res.status(403).json({
      success: false,
      message: 'This feature requires a Premium subscription.',
    });
  }
  next();
};

// Register device for compatibility
exports.registerDevice = async (req, res, next) => {
  const { deviceId, deviceName, deviceType, platform } = req.headers;

  if (deviceId && req.user) {
    const existing = req.user.devices.find((d) => d.deviceId === deviceId);
    if (!existing) {
      if (req.user.devices.length >= req.user.maxDevices) {
        return res.status(403).json({
          success: false,
          message: `Device limit reached (max ${req.user.maxDevices}). Please remove a device.`,
        });
      }
      req.user.devices.push({
        deviceId,
        deviceName: deviceName || 'Unknown Device',
        deviceType: deviceType || 'web',
        platform:   platform || 'Unknown',
        lastActive: new Date(),
      });
      await req.user.save();
    } else {
      existing.lastActive = new Date();
      await req.user.save();
    }
  }
  next();
};
