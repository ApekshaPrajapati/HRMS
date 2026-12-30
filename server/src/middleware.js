const jwt = require('jsonwebtoken');
const { Employee } = require('./models');

async function authenticate(req, res, next) {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ message: 'Authentication required' });
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await Employee.findById(payload.sub);
    if (!user || user.status !== 'active') return res.status(401).json({ message: 'Account is unavailable' });
    req.user = user;
    next();
  } catch { return res.status(401).json({ message: 'Invalid or expired token' }); }
}
function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Administrator access required' });
  next();
}
function publicUser(user) {
  const value = user.toObject ? user.toObject() : user;
  delete value.password;
  return value;
}
module.exports = { authenticate, requireAdmin, publicUser };
