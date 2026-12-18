const mongoose = require("mongoose")


const jobDescriptionSchema = new mongoose.Schema({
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

    description: {
        type: String,
        required: [true, "Job description is required"],
        trim: true,
    },

    requiredSkills: [{
        type: String,
        trim: true,
    }],

    createdAt: {
        type: Date,
        default: Date.now,
    }
})


const JobDescription = mongoose.model("JobDescription", jobDescriptionSchema)

module.exports = JobDescription
