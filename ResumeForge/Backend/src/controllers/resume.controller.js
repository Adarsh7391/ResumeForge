const Resume = require('../models/Resume.model');
const { extractPdfText: parsePdfText } = require('../services/resume-parser.service');

function parseBodyJson(value, field, fallback) {
  if (value === undefined || value === '') return fallback;
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch {
    throw Object.assign(new Error(`Invalid JSON in ${field}.`), { statusCode: 400 });
  }
}
async function extractPdfText(file) {
  if (!file || !file.originalname || !file.originalname.toLowerCase().endsWith('.pdf') || file.mimetype !== 'application/pdf' || file.buffer.subarray(0, 5).toString() !== '%PDF-') {
    throw Object.assign(new Error('Only valid PDF files are supported.'), { statusCode: 400 });
  }
  try {
    const text = await parsePdfText(file.buffer);
    if (!text.trim()) throw new Error('No extractable text');
    return text;
  } catch {
    throw Object.assign(new Error('Could not read this PDF. Please upload a valid, text-based PDF.'), { statusCode: 400 });
  }
}

/**
 * @description Upload a PDF resume, extract text, and save resume record.
 */
async function uploadResumeController(req, res) {
  try {
    // multer middleware already ensures file present and size limit
    if (!req.file) {
      return res.status(400).json({ message: 'Resume PDF file is required.' });
    }

    const extractedText = await extractPdfText(req.file);

    // Gather optional metadata from body (title, etc.)
    const { title, personalInfo, summary, education, skills, experience, internships, projects, certifications, achievements, extracurricular, templateId } = req.body;

    const resume = await Resume.create({
      userId: req.user.id,
      title: title || req.file.originalname,
      personalInfo: parseBodyJson(personalInfo, 'personalInfo', {}),
      summary,
      education: parseBodyJson(education, 'education', []),
      skills: parseBodyJson(skills, 'skills', {}),
      experience: parseBodyJson(experience, 'experience', []),
      internships: parseBodyJson(internships, 'internships', []),
      projects: parseBodyJson(projects, 'projects', []),
      certifications: parseBodyJson(certifications, 'certifications', []),
      achievements: parseBodyJson(achievements, 'achievements', []),
      extracurricular: parseBodyJson(extracurricular, 'extracurricular', []),
      templateId: templateId || 'professional',
      // store the raw extracted text for search/analysis (optional field)
      extractedText,
    });

    res.status(201).json({ message: 'Resume uploaded successfully.', resume });
  } catch (err) {
    console.error('Upload resume error:', err.message);
    res.status(err.statusCode || 500).json({ message: err.statusCode ? err.message : 'Internal server error while uploading resume.' });
  }
}

/** Get all resumes for logged-in user */
async function getAllResumesController(req, res) {
  try {
    const resumes = await Resume.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.status(200).json({ resumes });
  } catch (err) {
    console.error('Get all resumes error:', err);
    res.status(500).json({ message: 'Internal server error while fetching resumes.' });
  }
}

/** Get single resume by ID with ownership check */
async function getResumeByIdController(req, res) {
  try {
    const { id } = req.params;
    const resume = await Resume.findOne({ _id: id, userId: req.user.id });
    if (!resume) {
      return res.status(404).json({ message: 'Resume not found.' });
    }
    res.status(200).json({ resume });
  } catch (err) {
    console.error('Get resume error:', err);
    res.status(500).json({ message: 'Internal server error while fetching resume.' });
  }
}

/** Update resume details (optionally replace PDF) */
async function updateResumeController(req, res) {
  try {
    const { id } = req.params;
    const resume = await Resume.findOne({ _id: id, userId: req.user.id });
    if (!resume) {
      return res.status(404).json({ message: 'Resume not found.' });
    }

    // If a new file is provided, extract text again
    if (req.file) {
      resume.extractedText = await extractPdfText(req.file);
    }

    // Update fields present in body
    const updatableFields = [
      'title', 'personalInfo', 'summary', 'education', 'skills',
      'experience', 'internships', 'projects', 'certifications',
      'achievements', 'extracurricular', 'templateId'
    ];
    updatableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        // Parse JSON strings for complex fields
        if (['personalInfo', 'education', 'skills', 'experience', 'internships', 'projects', 'certifications', 'achievements', 'extracurricular'].includes(field)) {
          resume[field] = parseBodyJson(req.body[field], field, undefined);
        } else {
          resume[field] = req.body[field];
        }
      }
    });

    await resume.save();
    res.status(200).json({ message: 'Resume updated successfully.', resume });
  } catch (err) {
    console.error('Update resume error:', err.message);
    res.status(err.statusCode || 500).json({ message: err.statusCode ? err.message : 'Internal server error while updating resume.' });
  }
}

/** Delete a resume */
async function deleteResumeController(req, res) {
  try {
    const { id } = req.params;
    const resume = await Resume.findOneAndDelete({ _id: id, userId: req.user.id });
    if (!resume) {
      return res.status(404).json({ message: 'Resume not found.' });
    }
    res.status(200).json({ message: 'Resume deleted successfully.' });
  } catch (err) {
    console.error('Delete resume error:', err);
    res.status(500).json({ message: 'Internal server error while deleting resume.' });
  }
}

module.exports = {
  uploadResumeController,
  getAllResumesController,
  getResumeByIdController,
  updateResumeController,
  deleteResumeController,
};
