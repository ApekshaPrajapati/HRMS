const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Employee, Attendance, Leave } = require('./models');
const { authenticate, requireAdmin, publicUser } = require('./middleware');
const router = express.Router();
const dateKey = (date = new Date()) => date.toISOString().slice(0, 10);
const validDate = value => value && !Number.isNaN(new Date(value).getTime());

router.post('/auth/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim() || !email || !password) return res.status(400).json({ message: 'Name, email, and password are required' });
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
    const normalized = email.trim().toLowerCase();
    if (await Employee.exists({ email: normalized })) return res.status(409).json({ message: 'An account with this email already exists' });
    const passwordHash = await bcrypt.hash(password, 12);
    const employee = await Employee.create({ name: name.trim(), email: normalized, password: passwordHash, employeeId: `PF-${Date.now().toString().slice(-6)}` });
    const token = jwt.sign({ sub: employee.id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
    res.status(201).json({ token, user: publicUser(employee) });
  } catch (error) { next(error); }
});

router.post('/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });
    const employee = await Employee.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!employee || !(await bcrypt.compare(password, employee.password))) return res.status(401).json({ message: 'Email or password is incorrect' });
    if (employee.status !== 'active') return res.status(403).json({ message: 'This account is inactive' });
    const token = jwt.sign({ sub: employee.id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
    res.json({ token, user: publicUser(employee) });
  } catch (error) { next(error); }
});

router.use(authenticate);
router.get('/employees/me', (req, res) => res.json({ user: publicUser(req.user) }));
router.patch('/employees/me', async (req, res, next) => {
  try {
    const { name, phone } = req.body;
    if (name !== undefined) req.user.name = String(name).trim();
    if (phone !== undefined) req.user.phone = String(phone).trim();
    await req.user.save();
    res.json({ user: publicUser(req.user) });
  } catch (error) { next(error); }
});
router.get('/employees', requireAdmin, async (req, res, next) => {
  try { const employees = await Employee.find().sort({ name: 1 }); res.json({ employees: employees.map(publicUser) }); }
  catch (error) { next(error); }
});

router.get('/attendance/today', async (req, res, next) => {
  try { const attendance = await Attendance.findOne({ employee: req.user.id, date: dateKey() }); res.json({ attendance }); }
  catch (error) { next(error); }
});
router.post('/attendance/check-in', async (req, res, next) => {
  try {
    const today = dateKey();
    let attendance = await Attendance.findOne({ employee: req.user.id, date: today });
    if (attendance?.checkIn) return res.status(409).json({ message: 'You have already checked in today' });
    if (attendance) { attendance.checkIn = new Date(); await attendance.save(); }
    else attendance = await Attendance.create({ employee: req.user.id, date: today, checkIn: new Date() });
    res.status(201).json({ attendance });
  } catch (error) { next(error); }
});
router.post('/attendance/check-out', async (req, res, next) => {
  try {
    const attendance = await Attendance.findOne({ employee: req.user.id, date: dateKey() });
    if (!attendance?.checkIn) return res.status(400).json({ message: 'Check in before checking out' });
    if (attendance.checkOut) return res.status(409).json({ message: 'You have already checked out today' });
    attendance.checkOut = new Date(); await attendance.save(); res.json({ attendance });
  } catch (error) { next(error); }
});
router.get('/attendance', async (req, res, next) => {
  try {
    const employeeId = req.user.role === 'admin' && req.query.employee ? req.query.employee : req.user.id;
    const attendance = await Attendance.find({ employee: employeeId }).sort({ date: -1 }).limit(60);
    res.json({ attendance });
  } catch (error) { next(error); }
});

router.get('/leaves', async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { employee: req.user.id };
    const leaves = await Leave.find(filter).populate('employee', 'name email employeeId').sort({ createdAt: -1 });
    res.json({ leaves });
  } catch (error) { next(error); }
});
router.post('/leaves', async (req, res, next) => {
  try {
    const { type, startDate, endDate, reason = '' } = req.body;
    if (!['Annual leave', 'Sick leave', 'Personal'].includes(type) || !validDate(startDate) || !validDate(endDate)) return res.status(400).json({ message: 'Choose a leave type and valid start and end dates' });
    if (new Date(endDate) < new Date(startDate)) return res.status(400).json({ message: 'End date must be on or after start date' });
    const leave = await Leave.create({ employee: req.user.id, type, startDate, endDate, reason });
    res.status(201).json({ leave });
  } catch (error) { next(error); }
});
router.patch('/leaves/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ message: 'Status must be approved or rejected' });
    const leave = await Leave.findById(req.params.id);
    if (!leave) return res.status(404).json({ message: 'Leave request not found' });
    if (leave.status !== 'pending') return res.status(409).json({ message: 'This request has already been reviewed' });
    leave.status = status; leave.reviewedBy = req.user.id; leave.reviewedAt = new Date(); await leave.save();
    res.json({ leave });
  } catch (error) { next(error); }
});

router.get('/dashboard', async (req, res, next) => {
  try {
    const today = dateKey();
    if (req.user.role === 'admin') {
      const [activeEmployees, presentToday, pendingLeaves] = await Promise.all([
        Employee.countDocuments({ status: 'active', role: 'employee' }),
        Attendance.countDocuments({ date: today, checkIn: { $exists: true } }),
        Leave.countDocuments({ status: 'pending' })
      ]);
      return res.json({ activeEmployees, presentToday, pendingLeaves });
    }
    const [presentDays, pendingLeaves, attendance] = await Promise.all([
      Attendance.countDocuments({ employee: req.user.id, date: { $gte: dateKey(new Date(Date.now() - 6 * 86400000)) } }),
      Leave.countDocuments({ employee: req.user.id, status: 'pending' }),
      Attendance.find({ employee: req.user.id, date: { $gte: dateKey(new Date(Date.now() - 6 * 86400000)) } })
    ]);
    const hoursThisWeek = attendance.reduce((sum, item) => sum + (item.checkIn && item.checkOut ? (item.checkOut - item.checkIn) / 3600000 : 0), 0);
    res.json({ presentDays, pendingLeaves, hoursThisWeek: hoursThisWeek.toFixed(1), leaveBalance: req.user.leaveBalance });
  } catch (error) { next(error); }
});

module.exports = router;
