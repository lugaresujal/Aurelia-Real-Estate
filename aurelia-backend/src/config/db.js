
const mongoose = require("mongoose");
const dns = require("dns");

const connectDB = async () => {
    try {
        // Apply custom DNS servers if configured.
        const dnsServers = process.env.MONGODB_DNS_SERVERS;

        if (dnsServers) {
            dns.setServers(
                dnsServers.split(",").map((server) => server.trim())
            );
        }

        if (!process.env.MONGODB_URI) {
            throw new Error("MONGODB_URI is missing in environment variables.");
        }

        await mongoose.connect(process.env.MONGODB_URI, {
            serverSelectionTimeoutMS: 15000,
        });

        console.log("MongoDB Connected Successfully!");
        console.log(`Database: ${mongoose.connection.name}`);

        return mongoose.connection;
    } catch (error) {
        console.error("MongoDB Connection Failed:", error.message);
        throw error;
    }
};

module.exports = connectDB;
