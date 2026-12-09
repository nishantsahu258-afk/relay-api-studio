const express = require("express");
const jwt = require("jsonwebtoken");

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || "relay_dev_secret_key_2026";

router.post("/login", (req, res) => {
  const { email } = req.body;
  const token = jwt.sign({ email: email || "nishant@relay.dev" }, JWT_SECRET, {
    expiresIn: "7d",
  });
  res.json({
    token,
    user: { email: email || "nishant@relay.dev", name: "Nishant" },
  });
});

module.exports = router;
