const mongoose = require("mongoose")


const jobApplicationSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: true,
        index: true,
    },

    companyName: {
        type: String,
        required: [true, "Company name is required"],
        trim: true,
    },

    jobRole: {
        type: String,
        required: [true, "Job role is required"],
        trim: true,
    },

    jobDescription: {
        type: String,
        trim: true,
    },

    applicationStatus: {
        type: String,
        enum: ["interested", "applied", "assessment", "interview-scheduled", "selected", "rejected"],
        default: "interested",
    },

    resumeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Resume",
    },

    matchScore: {
        type: Number,
        min: 0,
        max: 100,
    },

    appliedDate: {
        type: Date,
    },

    interviewPrepStatus: {
        type: String,
        enum: ["not-started", "in-progress", "completed"],
        default: "not-started",
    },

    notes: {
        type: String,
        trim: true,
    }
}, {
    timestamps: true
})


const JobApplication = mongoose.model("JobApplication", jobApplicationSchema)

module.exports = JobApplication
