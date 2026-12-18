const { Router } = require('express')
const authController = require("../controllers/auth.controller")
const authMiddleware = require("../middlewares/auth.middleware")
const { rateLimit } = require("../middlewares/rateLimit.middleware")
const { validateBody } = require("../middlewares/validate.middleware")
const { z } = require("zod")

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: "Too many authentication attempts. Try again in 15 minutes." })
const resetLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, message: "Too many password reset requests. Try again later." })
const registerSchema = z.object({
  username: z.string().trim().min(2).max(80).optional(),
  name: z.string().trim().min(2).max(80).optional(),
  fullName: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  confirmPassword: z.string().optional()
}).refine((data) => data.username || data.name || data.fullName, { message: "Name is required.", path: ["name"] })
  .refine((data) => !data.confirmPassword || data.password === data.confirmPassword, { message: "Passwords do not match.", path: ["confirmPassword"] })
const loginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) })
const forgotSchema = z.object({ email: z.string().trim().email().max(254) })
const resetSchema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/i), password: z.string().min(8).max(128) })

const authRouter = Router()

/**
 * @route POST /api/auth/register
 * @description Register a new user
 * @access Public
 */
authRouter.post("/register", authLimiter, validateBody(registerSchema), authController.registerUserController)


/**
 * @route POST /api/auth/login
 * @description login user with email and password
 * @access Public
 */
authRouter.post("/login", authLimiter, validateBody(loginSchema), authController.loginUserController)


/**
 * @route GET /api/auth/logout
 * @description clear token from user cookie and add the token in blacklist
 * @access public
 */
authRouter.post("/logout", authController.logoutUserController)
// Preserve the existing GET endpoint for older clients; new clients use POST.
authRouter.get("/logout", authController.logoutUserController)
authRouter.post("/forgot-password", resetLimiter, validateBody(forgotSchema), authController.forgotPasswordController)
authRouter.post("/reset-password", resetLimiter, validateBody(resetSchema), authController.resetPasswordController)


/**
 * @route GET /api/auth/get-me
 * @description get the current logged in user details
 * @access private
 */
authRouter.get("/get-me", authMiddleware.authUser, authController.getMeController)


module.exports = authRouter
