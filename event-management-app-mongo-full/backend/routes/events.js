const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const Event = require("../models/Event");
const Booking = require("../models/Booking");

const JWT_SECRET = process.env.JWT_SECRET || "change_this_secret_for_prod";

// Middleware to verify token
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

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
  next();
}

// GET /api/events  (public)
router.get("/events", async (req, res) => {
  try {
    const events = await Event.find().sort({ date: 1 });
    res.json(events);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/events  (admin)
router.post("/events", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { title, date, location, description } = req.body;
    if (!title || !date || !location) return res.status(400).json({ error: "Missing fields" });
    const ev = new Event({ title, date, location, description });
    await ev.save();
    res.json(ev);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// PUT /api/events/:id  (admin)
router.put("/events/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, date, location, description } = req.body;
    const ev = await Event.findByIdAndUpdate(id, { title, date, location, description }, { new: true });
    if (!ev) return res.status(404).json({ error: "Event not found" });
    res.json(ev);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// DELETE /api/events/:id  (admin)
router.delete("/events/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const ev = await Event.findByIdAndDelete(id);
    if (!ev) return res.status(404).json({ error: "Event not found" });
    // Optionally remove associated bookings
    await Booking.deleteMany({ eventId: ev._id });
    res.json({ message: "Deleted", event: ev });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/events/:id/register  (authenticated user)
router.post("/events/:id/register", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const ev = await Event.findById(id);
    if (!ev) return res.status(404).json({ error: "Event not found" });
    const username = req.user.username;
    if (ev.registrations.includes(username)) return res.status(409).json({ error: "Already registered" });
    ev.registrations.push(username);
    await ev.save();
    const booking = new Booking({ username, eventId: ev._id });
    await booking.save();
    res.json({ message: "Registered", booking });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Simple search /api/search?city=...  (A* placeholder)
const venues = [
  { id:1, name:"City Expo Center", city:"Chennai", address:"1 Marina" },
  { id:2, name:"Grand Grounds", city:"Bangalore", address:"MG Road" },
  { id:3, name:"Heritage Hall", city:"Hyderabad", address:"Banjara Hills" },
  { id:4, name:"Metro Convention", city:"Mumbai", address:"Andheri" },
  { id:5, name:"Capitol Arena", city:"Delhi", address:"Connaught Place" }
];

router.get("/search", (req, res) => {
  const q = (req.query.city || "").toLowerCase().trim();
  if (!q) return res.status(400).json({ error: "city query required" });
  const exact = venues.filter(v => v.city.toLowerCase() === q);
  const partial = venues.filter(v => v.city.toLowerCase().includes(q) && v.city.toLowerCase() !== q);
  res.json(exact.concat(partial));
});

module.exports = router;
