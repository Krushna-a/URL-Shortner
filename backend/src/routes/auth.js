const router = require("express").Router();
const { register, login } = require("../services/authService");

router.post("/register", async (req, res, next) => {
  try {
    const data = await register(req.body);
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    res.json(await login(req.body));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
