const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "relay_dev_secret_key_2026";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

if (!process.env.JWT_SECRET && process.env.NODE_ENV === "production") {
  console.warn(
    "[relay] JWT_SECRET is not set. Using the development fallback secret is unsafe in production."
  );
}

function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id || user.id),
      email: user.email,
      name: user.name,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function readToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  return null;
}

function optionalAuth(req, _res, next) {
  const token = readToken(req);
  if (!token) return next();
  try {
    req.user = jwt.verify(token, JWT_SECRET);
  } catch {
    // Invalid/expired token behaves like an anonymous request.
  }
  next();
}

function requireAuth(req, res, next) {
  if (req.user?.sub) return next();
  return res.status(401).json({ error: "Authentication required" });
}

module.exports = {
  JWT_SECRET,
  signToken,
  optionalAuth,
  requireAuth,
  readToken,
};
