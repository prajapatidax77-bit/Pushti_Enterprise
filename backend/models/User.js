import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true
  },
  lastName: {
    type: String,
    trim: true,
    default: ''
  },
  username: {
    type: String,
    required: [true, 'Username is required'],
    unique: true,
    lowercase: true,
    trim: true
  },
  name: {
    type: String,
    trim: true
  },
  email: {
    type: String,
    lowercase: true,
    trim: true,
    default: ''
  },
  password: {
    type: String,
    required: [true, 'Password is required']
  },
  role: {
    type: String,
    enum: ['admin', 'accountant', 'viewer', 'user'],
    default: 'admin'
  },
  active: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

// Pre-validate hook to populate auto fields
userSchema.pre('validate', function (next) {
  if (!this.name && this.firstName) {
    this.name = [this.firstName, this.lastName].filter(Boolean).join(' ');
  }
  if (!this.email && this.username) {
    this.email = `${this.username.toLowerCase()}@tally.local`;
  }
  next();
});

// Pre-save hook to hash password and sync full name
userSchema.pre('save', async function (next) {
  this.name = [this.firstName, this.lastName].filter(Boolean).join(' ') || this.username;

  if (!this.isModified('password')) return next();

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password method
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

export const User = mongoose.model('User', userSchema);
