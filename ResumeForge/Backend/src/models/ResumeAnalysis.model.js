const mongoose = require("mongoose")


const resumeAnalysisSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: true,
        index: true,
    },

    resumeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Resume",
        required: true,
    },

    jobDescriptionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "JobDescription",
        required: true,
    },

    originalMatchScore: {
        type: Number,
        min: 0,
        max: 100,
    },

    optimizedMatchScore: {
        type: Number,
        min: 0,
        max: 100,
    },

    matchedSkills: [{ type: String }],

    missingSkills: [{ type: String }],

    suggestions: [{
        section: { type: String },
        original: { type: String },
        improved: { type: String },
        accepted: { type: Boolean, default: false },
    }],

    optimizedResume: {
        type: mongoose.Schema.Types.Mixed,
    },

    keywordGaps: [{ type: String }],

    addedKeywords: [{ type: String }],

    createdAt: {
        type: Date,
        default: Date.now,
    }
})


const ResumeAnalysis = mongoose.model("ResumeAnalysis", resumeAnalysisSchema)

module.exports = ResumeAnalysis
