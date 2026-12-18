const multer = require("multer")


const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB
    },
    fileFilter: (req, file, callback) => {
        const ext = require("path").extname(file.originalname || "").toLowerCase();
        const isPdf = ext === ".pdf" && file.mimetype === "application/pdf";
        const isDocx = ext === ".docx" && file.mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        if (!isPdf && !isDocx) return callback(Object.assign(new Error("Only valid PDF or DOCX files are supported."), { statusCode: 400 }));
        return callback(null, true);
    }
})


module.exports = upload
