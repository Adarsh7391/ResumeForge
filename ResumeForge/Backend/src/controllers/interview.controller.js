const mammoth = require("mammoth")
const path = require("path")
const { extractPdfText: parsePdfText } = require("../services/resume-parser.service");
// Lazy‑load AI service to avoid initialization errors when the API key is missing
const { generateInterviewReport, generateResumePdf } = require("../services/ai.service");
const interviewReportModel = require("../models/interviewReport.model")




/**
 * @description Controller to generate interview report based on user self description, resume and job description.
 */
async function generateInterViewReportController(req, res) {
    try {
        const { selfDescription, jobDescription } = req.body

        if (typeof jobDescription !== "string" || !jobDescription.trim() || jobDescription.length > 20000) {
            return res.status(400).json({
                message: "Job description is required and must be 20,000 characters or fewer."
            })
        }
        if (selfDescription !== undefined && (typeof selfDescription !== "string" || selfDescription.length > 5000)) {
            return res.status(400).json({ message: "Self-description must be 5,000 characters or fewer." });
        }

        let resumeText = ""

        if (req.file) {
            const file = req.file
            const ext = path.extname(file.originalname).toLowerCase()
            const mime = file.mimetype

            const isPdf = ext === '.pdf' && mime === 'application/pdf'
            const isDocx = ext === '.docx' && mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

            if (!isPdf && !isDocx) {
                return res.status(400).json({
                    message: "Invalid file type. Only PDF and DOCX files are supported."
                })
            }

            try {
                if (isPdf) {
                    if (file.buffer.subarray(0, 5).toString() !== "%PDF-") throw new Error("Invalid PDF signature");
                    resumeText = await parsePdfText(file.buffer);
                } else {
                    if (file.buffer.subarray(0, 2).toString() !== "PK") throw new Error("Invalid DOCX signature");
                    const parsed = await mammoth.extractRawText({ buffer: file.buffer })
                    resumeText = parsed.value || ""
                }
                if (!resumeText.trim()) throw new Error("The document contains no extractable text.");
            } catch (parseError) {
                console.error("Resume parsing failed:", parseError.message)
                return res.status(400).json({
                    message: "Failed to parse the uploaded resume file. Please ensure it is not corrupted."
                })
            }
        }

        if (!resumeText.trim() && (!selfDescription || !selfDescription.trim())) {
            return res.status(400).json({
                message: "Either a valid resume or a quick self description is required to generate a plan."
            })
        }

        const interViewReportByAi = await generateInterviewReport({
            resume: resumeText,
            selfDescription: selfDescription || "",
            jobDescription
        })

        const interviewReport = await interviewReportModel.create({
            user: req.user.id,
            resume: resumeText,
            selfDescription: selfDescription || "",
            jobDescription,
            ...interViewReportByAi
        })

        res.status(201).json({
            message: "Interview report generated successfully.",
            interviewReport
        })

    } catch (err) {
        console.error("Error generating interview report:", err.message)
        res.status(err.statusCode || 500).json({ message: err.statusCode ? err.message : "Could not generate the interview report. Please try again." })
    }
}

/**
 * @description Controller to get interview report by interviewId.
 */
async function getInterviewReportByIdController(req, res) {
    try {
        const { interviewId } = req.params

        const interviewReport = await interviewReportModel.findOne({ _id: interviewId, user: req.user.id })

        if (!interviewReport) {
            return res.status(404).json({
                message: "Interview report not found."
            })
        }

        res.status(200).json({
            message: "Interview report fetched successfully.",
            interviewReport
        })
    } catch (err) {
        console.error("Error fetching interview report:", err)
        res.status(500).json({
            message: "An internal server error occurred while fetching the interview report."
        })
    }
}


/** 
 * @description Controller to get all interview reports of logged in user.
 */
async function getAllInterviewReportsController(req, res) {
    try {
        const interviewReports = await interviewReportModel.find({ user: req.user.id }).sort({ createdAt: -1 }).select("-resume -selfDescription -jobDescription -__v -technicalQuestions -behavioralQuestions -skillGaps -preparationPlan")

        res.status(200).json({
            message: "Interview reports fetched successfully.",
            interviewReports
        })
    } catch (err) {
        console.error("Error fetching all interview reports:", err)
        res.status(500).json({
            message: "An internal server error occurred while fetching interview reports."
        })
    }
}


/**
 * @description Controller to generate resume PDF based on user self description, resume and job description.
 */
async function generateResumePdfController(req, res) {
    try {
        const { interviewReportId } = req.params

        const interviewReport = await interviewReportModel.findOne({ _id: interviewReportId, user: req.user.id })

        if (!interviewReport) {
            return res.status(404).json({
                message: "Interview report not found."
            })
        }

        const { resume, selfDescription, title, jobDescription } = interviewReport

        const pdfBuffer = await generateResumePdf({ resume, selfDescription, title, jobDescription })

        res.set({
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename=resume_${interviewReportId}.pdf`
        })

        res.send(pdfBuffer)
    } catch (err) {
        console.error("Error generating resume PDF:", err.message)
        res.status(err.statusCode || 500).json({ message: err.statusCode ? err.message : "Could not generate the resume PDF." })
    }
}

module.exports = { generateInterViewReportController, getInterviewReportByIdController, getAllInterviewReportsController, generateResumePdfController }
