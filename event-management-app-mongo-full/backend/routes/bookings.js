const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const Booking = require("../models/Booking");

const JWT_SECRET = process.env.JWT_SECRET || "change_this_secret_for_prod";

function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Token missing" });
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: "Invalid/expired token" });
    req.user = user;
    next();
  });
}

// GET /api/bookings  -> bookings for current user
router.get("/bookings", authenticateToken, async (req, res) => {
  try {
    const username = req.user.username;
    const myBookings = await Booking.find({ username }).sort({ bookedAt: -1 });
    res.json(myBookings);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
