const express = require("express");
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const { isDBConnected } = require("../config/db");
const memory = require("../store/memory");
const {
  signToken,
  requireAuth,
} = require("../middleware/auth");

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function publicUser(user) {
  return {
    id: String(user._id || user.id),
    name: user.name,
    email: user.email,
  };
}

async function findUserByEmail(email) {
  if (isDBConnected()) {
    return User.findOne({ email });
  }
  return memory.usersByEmail.get(email) || null;
}

router.post("/signup", async (req, res, next) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || "");

    if (name.length < 2) {
      return res.status(400).json({ error: "Name must be at least 2 characters" });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: "Enter a valid email address" });
    }
    if (password.length < 8) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters" });
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    let user;
    if (isDBConnected()) {
      user = await User.create({ name, email, passwordHash });
    } else {
      user = {
        _id: memory.id("usr"),
        name,
        email,
        passwordHash,
      };
      memory.usersByEmail.set(email, user);
      memory.usersById.set(String(user._id), user);
    }

    res.status(201).json({
      token: signToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ error: "An account with this email already exists" });
    }
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const email = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || "");

    if (!EMAIL_RE.test(email) || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    res.json({
      token: signToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    next(error);
  }
});

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    if (isDBConnected()) {
      const user = await User.findById(req.user.sub);
      if (!user) return res.status(401).json({ error: "Account no longer exists" });
      return res.json({ user: publicUser(user) });
    }
    const user = memory.usersById.get(String(req.user.sub));
    if (!user) return res.status(401).json({ error: "Account no longer exists" });
    return res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
