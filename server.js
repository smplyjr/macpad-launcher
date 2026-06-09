// server.js  (Node.js — requires: npm install express cors)
const express = require("express");
const cors = require("cors");
const { exec } = require("child_process");

const app = express();
app.use(cors({
  origin: '*',
  allowedHeaders: ['Content-Type', 'ngrok-skip-browser-warning'],
  methods: ['GET', 'POST', 'OPTIONS'],
  preflightContinue: false,
  optionsSuccessStatus: 204,
}));
app.use(express.json());

app.get("/ping", (_, res) => res.json({ ok: true }));

app.post("/launch", (req, res) => {
  const { app: appName } = req.body;
  if (!appName) return res.status(400).json({ error: "no app" });

  exec(`open -a "${appName}"`, (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ ok: true, launched: appName });
  });
});

app.listen(7878, "0.0.0.0", () =>
  console.log("🟢 MacPad server running on :7878")
);
