require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const { apiLimiter } = require("./middleware/rateLimiter");
const errorHandler = require("./middleware/errorHandler");

const app = express();

app.use(cors());
app.use(express.json());
app.use(apiLimiter);

app.use("/api/auth", require("./routes/auth"));
app.use("/api", require("./routes/url"));
app.use("/", require("./routes/redirect"));

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => console.log(`running on :${PORT}`));
});
