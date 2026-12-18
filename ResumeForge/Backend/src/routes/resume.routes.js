const { Router } = require('express');
const upload = require('../middlewares/file.middleware');
const authMiddleware = require('../middlewares/auth.middleware');
const resumeController = require('../controllers/resume.controller');
const { validateMongoId } = require('../middlewares/mongoId.middleware');

const router = Router();

// All routes require authentication
router.use(authMiddleware.authUser);

/**
 * @route POST /api/resumes/upload
 * @description Upload a PDF resume, extract text and save.
 */
router.post('/upload', upload.single('resume'), resumeController.uploadResumeController);

/**
 * @route GET /api/resumes
 * @description Get all resumes for logged-in user.
 */
router.get('/', resumeController.getAllResumesController);

/**
 * @route GET /api/resumes/:id
 * @description Get a single resume by ID (ownership verified).
 */
router.get('/:id', validateMongoId('id'), resumeController.getResumeByIdController);

/**
 * @route PUT /api/resumes/:id
 * @description Update resume (optionally replace PDF).
 */
router.put('/:id', validateMongoId('id'), upload.single('resume'), resumeController.updateResumeController);

/**
 * @route DELETE /api/resumes/:id
 * @description Delete a resume.
 */
router.delete('/:id', validateMongoId('id'), resumeController.deleteResumeController);

module.exports = router;
