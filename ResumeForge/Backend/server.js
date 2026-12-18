
require("dotenv").config();

const app = require("./src/app");
const connectToDB = require("./src/config/database");

const PORT = process.env.PORT || 3000;

async function startServer() {
    try {
        const required = ["MONGO_URI", "JWT_SECRET"];
        const missing = required.filter((key) => !process.env[key]);
        if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
        await connectToDB();

        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });

    } catch (err) {
        console.error("Failed to start server:", err.message);
        process.exit(1);
    }
}

startServer();
