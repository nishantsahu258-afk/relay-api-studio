const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { connectDB } = require("./config/db");
const authRoutes = require("./routes/auth");
const proxyRoutes = require("./routes/proxy");
const mockRoutes = require("./routes/mock");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

connectDB();

app.use("/api/auth", authRoutes);
app.use("/api/proxy", proxyRoutes);
app.use("/api", mockRoutes);

app.listen(PORT, () => {
  console.log(`Relay Backend running on http://localhost:${PORT}`);
});
