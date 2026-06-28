const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function register({ name, email, password }) {
  const exists = await User.findOne({ email });
  if (exists) {
    const e = new Error("Email already in use");
    e.status = 409;
    throw e;
  }

  const user = await User.create({ name, email, password });
  return signToken(user);
}

async function login({ email, password }) {
  const user = await User.findOne({ email });
  if (!user || !(await user.comparePassword(password))) {
    const e = new Error("Wrong email or password");
    e.status = 401;
    throw e;
  }

  return signToken(user);
}

function signToken(user) {
  const token = jwt.sign(
    { id: user._id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
  return { token, user: { id: user._id, name: user.name, email: user.email } };
}

module.exports = { register, login };
