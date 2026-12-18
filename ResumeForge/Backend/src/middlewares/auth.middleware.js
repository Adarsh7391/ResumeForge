const jwt = require("jsonwebtoken")
const tokenBlacklistModel = require("../models/blacklist.model")



async function authUser(req, res, next) {

    const token = req.cookies.token

    if (!token) {
        return res.status(401).json({
            message: "Token not provided."
        })
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        const isTokenBlacklisted = await tokenBlacklistModel.exists({ token })
        if (isTokenBlacklisted) return res.status(401).json({ message: "Session expired. Please log in again." })

        req.user = decoded

        next()

    } catch (err) {

        if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
            return res.status(401).json({ message: "Session expired. Please log in again." })
        }

        return next(err)
    }

}


module.exports = { authUser }
