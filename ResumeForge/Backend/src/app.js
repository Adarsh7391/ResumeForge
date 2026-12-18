const express = require("express")
const cookieParser = require("cookie-parser")
const cors = require("cors")

const app = express()

const trustedProxyHops = Number.parseInt(process.env.TRUST_PROXY_HOPS || "0", 10)
if (Number.isInteger(trustedProxyHops) && trustedProxyHops > 0 && trustedProxyHops <= 5) {
    app.set("trust proxy", trustedProxyHops)
}

app.use(express.json({ limit: "1mb" }))
app.use(cookieParser())
app.use(cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true
}))

/* require all the routes here */
const authRouter = require("./routes/auth.routes")
const interviewRouter = require("./routes/interview.routes")


/* using all the routes here */
const resumeRouter = require("./routes/resume.routes");
app.use("/api/resumes", resumeRouter);
app.use("/api/auth", authRouter)
app.use("/api/interview", interviewRouter)

app.use((req, res) => res.status(404).json({ message: "API endpoint not found." }))

// Global Error Handler Middleware
app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    console.error("Unhandled Error:", err.message)
    
    // Handle Multer filesize limit error cleanly
    if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
            message: "File exceeds 5MB size limit. Please upload a smaller file."
        })
    }
    if (err.statusCode === 400 || err.status === 400 || err instanceof SyntaxError) {
        return res.status(400).json({ message: err.message || "Invalid request body." })
    }
    
    const statusCode = err.statusCode || err.status || 500
    res.status(statusCode).json({
        message: err.message || "An unexpected error occurred on the server.",
        error: process.env.NODE_ENV === "production" ? undefined : err.stack
    })
})

module.exports = app
