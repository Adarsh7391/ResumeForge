const mongoose = require("mongoose");

function validateMongoId(param) {
  return (req, res, next) => {
    if (!mongoose.isObjectIdOrHexString(req.params[param])) {
      return res.status(404).json({ message: "Resource not found." });
    }
    return next();
  };
}

module.exports = { validateMongoId };
