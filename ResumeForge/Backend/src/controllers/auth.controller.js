const userModel = require("../models/user.model");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const tokenBlacklistModel = require("../models/blacklist.model");

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  maxAge: 24 * 60 * 60 * 1000 // 1 day
};

/**
 * @name registerUserController
 * @description Register a new user. Accepts `name` or `fullName` for compatibility.
 * @access Public
 */
async function registerUserController(req, res) {
  try {
    const { name, fullName, email, password, confirmPassword } = req.body;
    const userName = String(name || fullName || req.body.username || "").trim();
    const normalizedEmail = String(email || "").trim().toLowerCase();

    if (userName.length < 2 || userName.length > 80) {
      return res.status(400).json({ message: "Name must be between 2 and 80 characters." });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ message: "Please provide a valid email address." });
    }

    if (typeof password !== "string" || password.length < 8 || password.length > 128) {
      return res.status(400).json({ message: "Password must be between 8 and 128 characters." });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({
        message: "Password and confirmPassword do not match"
      });
    }

    const isUserAlreadyExists = await userModel.findOne({ email: normalizedEmail }).select("_id").lean();
    if (isUserAlreadyExists) {
      return res.status(400).json({
        message: "Account already exists with this email address"
      });
    }

    const user = await userModel.create({
      name: userName,
      email: normalizedEmail,
      password
    });

    const token = jwt.sign(
      { id: user._id, name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: "1d", jwtid: crypto.randomUUID() }
    );

    res.cookie("token", token, COOKIE_OPTIONS);
    res.status(201).json({
      message: "User registered successfully",
      user: { id: user._id, name: user.name, email: user.email }
    });
  } catch (err) {
    console.error("Register controller error:", err);
    if (err.code === 11000) return res.status(409).json({ message: "Account already exists with this email address." });
    res.status(500).json({
      message: "An internal server error occurred during registration."
    });
  }
}

/**
 * @name loginUserController
 * @description Log a user in, returning a JWT cookie.
 * @access Public
 */
async function loginUserController(req, res) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || typeof password !== "string" || !password) {
      return res.status(400).json({
        message: "Please provide email and password"
      });
    }
    const user = await userModel.findOne({ email: normalizedEmail }).select("+password");
    if (!user) {
      return res.status(400).json({
        message: "Invalid email or password"
      });
    }
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(400).json({
        message: "Invalid email or password"
      });
    }
    const token = jwt.sign(
      { id: user._id, name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: "1d", jwtid: crypto.randomUUID() }
    );
    res.cookie("token", token, COOKIE_OPTIONS);
    res.status(200).json({
      message: "User loggedIn successfully",
      user: { id: user._id, name: user.name, email: user.email }
    });
  } catch (err) {
    console.error("Login controller error:", err);
    res.status(500).json({
      message: "An internal server error occurred during login."
    });
  }
}

/**
 * @name logoutUserController
 * @description Clear auth cookie and blacklist the token.
 * @access Public
 */
async function logoutUserController(req, res) {
  try {
    const token = req.cookies.token;
    if (token) {
      try { await tokenBlacklistModel.create({ token }); } catch (err) {
        if (err.code !== 11000) throw err;
      }
    }
    res.clearCookie("token", COOKIE_OPTIONS);
    res.status(200).json({ message: "User logged out successfully" });
  } catch (err) {
    console.error("Logout controller error:", err);
    res.status(500).json({
      message: "An internal server error occurred during logout."
    });
  }
}

/**
 * @name getMeController
 * @description Return the currently authenticated user's details.
 * @access Private
 */
async function getMeController(req, res) {
  try {
    const user = await userModel.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.status(200).json({
      message: "User details fetched successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    console.error("GetMe controller error:", err);
    res.status(500).json({
      message: "An internal server error occurred while fetching user profile."
    });
  }
}

/**
 * @name forgotPasswordController
 * @description Generate a reset token and mock email it.
 * @access Public
 */
async function forgotPasswordController(req, res) {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        message: "Please provide your email address"
      });
    }
    const genericMessage = "If an account with that email exists, password reset instructions will be sent.";
    if (!process.env.PASSWORD_RESET_WEBHOOK_URL) {
      return res.status(200).json({ message: genericMessage });
    }
    const deliveryUrl = new URL(process.env.PASSWORD_RESET_WEBHOOK_URL);
    if (process.env.NODE_ENV === "production" && deliveryUrl.protocol !== "https:") {
      throw Object.assign(new Error("Password reset delivery must use HTTPS in production."), { statusCode: 503 });
    }
    const user = await userModel.findOne({ email: String(email).trim().toLowerCase() });
    if (!user) {
      return res.status(200).json({ message: genericMessage });
    }
    const resetToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");
    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save({ validateBeforeSave: false });
    const resetUrl = `${process.env.FRONTEND_URL || "http://localhost:5173"}/reset-password/${resetToken}`;
    if (process.env.PASSWORD_RESET_WEBHOOK_URL) {
      try {
        const response = await fetch(deliveryUrl, {
          method: "POST",
          signal: AbortSignal.timeout(10_000),
          headers: {
            "Content-Type": "application/json",
            ...(process.env.PASSWORD_RESET_WEBHOOK_TOKEN ? { Authorization: `Bearer ${process.env.PASSWORD_RESET_WEBHOOK_TOKEN}` } : {})
          },
          body: JSON.stringify({ to: user.email, subject: "Reset your ResumeForge password", resetUrl, expiresInMinutes: 60 })
        });
        if (!response.ok) throw new Error("Password reset email delivery failed");
      } catch (deliveryError) {
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save({ validateBeforeSave: false });
        throw deliveryError;
      }
    }
    res.status(200).json({
      message: genericMessage
    });
  } catch (err) {
    console.error("Forgot password controller error:", err);
    res.status(err.statusCode || 500).json({
      message: "An internal server error occurred. Please try again later."
    });
  }
}

/**
 * @name resetPasswordController
 * @description Reset password using token.
 * @access Public
 */
async function resetPasswordController(req, res) {
  try {
    const { token, password } = req.body;
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token) || typeof password !== "string") {
      return res.status(400).json({
        message: "Please provide reset token and new password"
      });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        message: "Password must be between 8 and 128 characters."
      });
    }
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await userModel.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() }
    }).select("+password");
    if (!user) {
      return res.status(400).json({
        message: "Invalid or expired reset token"
      });
    }
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();
    res.status(200).json({
      message: "Password has been reset successfully. You can now login with your new password."
    });
  } catch (err) {
    console.error("Reset password controller error:", err);
    res.status(500).json({
      message: "An internal server error occurred while resetting your password."
    });
  }
}

module.exports = {
  registerUserController,
  loginUserController,
  logoutUserController,
  getMeController,
  forgotPasswordController,
  resetPasswordController
};
