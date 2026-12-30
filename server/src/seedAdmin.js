require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { Employee } = require('./models');

async function seedAdmin() {
  if (!process.env.MONGODB_URI || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || !process.env.JWT_SECRET) throw new Error('Set MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD, and JWT_SECRET in .env first');
  await mongoose.connect(process.env.MONGODB_URI);
  const email = process.env.ADMIN_EMAIL.toLowerCase();
  const password = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
  await Employee.findOneAndUpdate({ email }, { $set: { name: process.env.ADMIN_NAME || 'PeopleFlow Admin', email, password, role: 'admin', employeeId: 'PF-ADMIN', status: 'active' } }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true });
  console.log(`Admin account ready for ${email}`);
  await mongoose.disconnect();
}
seedAdmin().catch(error => { console.error(error); process.exit(1); });
