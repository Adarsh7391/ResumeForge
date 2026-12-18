
const mongoose = require("mongoose");

async function connectToDB() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB Connected Successfully!");
        console.log("Database Name:", mongoose.connection.name);

    } catch (err) {
        console.error("MongoDB Connection Failed:", err.message);
        throw err;
    }
}

module.exports = connectToDB;
