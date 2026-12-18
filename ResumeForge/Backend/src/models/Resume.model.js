const mongoose = require('mongoose');

const personalInfoSchema = new mongoose.Schema({
  fullName: String,
  email: String,
  phone: String,
  location: String,
  linkedin: String,
  portfolio: String,
}, { _id: false });

const educationSchema = new mongoose.Schema({
  institution: String,
  degree: String,
  fieldOfStudy: String,
  startDate: Date,
  endDate: Date,
  gpa: String,
  description: String,
}, { _id: false });

const skillSchema = new mongoose.Schema({
  technical: [String],
  soft: [String],
  tools: [String],
}, { _id: false });

const experienceSchema = new mongoose.Schema({
  company: String,
  position: String,
  location: String,
  startDate: Date,
  endDate: Date,
  current: Boolean,
  description: String,
  highlights: [String],
}, { _id: false });

const internshipSchema = new mongoose.Schema({
  company: String,
  position: String,
  location: String,
  startDate: Date,
  endDate: Date,
  description: String,
  highlights: [String],
}, { _id: false });

const projectSchema = new mongoose.Schema({
  title: String,
  description: String,
  technologies: [String],
  link: String,
  highlights: [String],
}, { _id: false });

const certificationSchema = new mongoose.Schema({
  name: String,
  issuer: String,
  date: Date,
  link: String,
}, { _id: false });

const resumeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  personalInfo: personalInfoSchema,
  summary: String,
  education: [educationSchema],
  skills: skillSchema,
  experience: [experienceSchema],
  internships: [internshipSchema],
  projects: [projectSchema],
  certifications: [certificationSchema],
  achievements: [String],
  extracurricular: [String],
  extractedText: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Resume', resumeSchema);
