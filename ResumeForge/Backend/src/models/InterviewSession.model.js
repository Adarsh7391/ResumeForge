const mongoose = require("mongoose")


const interviewSessionSchema = new mongoose.Schema({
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

    experienceLevel: {
        type: String,
        enum: ["fresher", "intermediate", "experienced"],
    },

    interviewType: {
        type: String,
        enum: ["technical", "hr", "coding", "managerial", "behavioral", "complete"],
    },

    questions: [{
        category: { type: String },
        question: { type: String },
        expectedAnswer: { type: String },
        explanation: { type: String },
    }],

    mockInterviewData: {
        questions: [{
            question: { type: String },
            userAnswer: { type: String },
            feedback: { type: String },
            sampleAnswer: { type: String },
            scores: {
                technicalAccuracy: { type: Number },
                communication: { type: Number },
                relevance: { type: Number },
                problemSolving: { type: Number },
            }
        }],
        overallScore: { type: Number },
        strengths: [{ type: String }],
        weaknesses: [{ type: String }],
        areasOfImprovement: [{ type: String }],
        recommendedTopics: [{ type: String }],
    },

    status: {
        type: String,
        enum: ["generated", "in-progress", "completed"],
        default: "generated",
    },

    createdAt: {
        type: Date,
        default: Date.now,
    }
})


const InterviewSession = mongoose.model("InterviewSession", interviewSessionSchema)

module.exports = InterviewSession
