require("dotenv").config();

function assertRequiredEnv() {
  const missing = ["GROQ_API_KEY", "CLERK_SECRET_KEY", "CLERK_PUBLISHABLE_KEY"].filter(
    (key) => !process.env[key] || !process.env[key].trim()
  );
  if (missing.length > 0) {
    console.error(`❌ Missing required environment variable(s): ${missing.join(", ")}`);
    process.exit(1);
  }
}

assertRequiredEnv();

const connectDB = require("./db");
const { createApp } = require("./app");

connectDB();

const { app, allowedOrigins } = createApp();
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 HireIQ Server running on port ${PORT}`);
  console.log("✅ Allowed Origins:", allowedOrigins.length ? allowedOrigins.join(", ") : "(none)");
});
