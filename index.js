const express = require("express");
const path = require("path");
const db = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// PostgreSQL алдааны кодыг хэрэглэгчид ойлгомжтой мессеж болгох туслах функц
function handlePgError(res, err, fallbackMessage = "Өгөгдлийн сангийн алдаа гарлаа") {
  console.error("PG Error:", err);

  if (err.code === "23505") {
    return res.status(400).json({ error: "Давхардсан утга байна (ID, username эсвэл email бүртгэлтэй)." });
  }
  if (err.code === "23502") {
    return res.status(400).json({ error: "Шаардлагатай талбар хоосон байна." });
  }
  if (err.code === "23514") {
    return res.status(400).json({ error: "Утгын хязгаар эсвэл нөхцөл зөрчигдлөө (жишээ нь үнэ > 0 байх ёстой)." });
  }
  if (err.code === "23503") {
    return res.status(400).json({ error: "Бусад хүснэгттэй холбоотой тул энэ үйлдлийг хийх боломжгүй." });
  }
  if (err.code === "22P02") {
    return res.status(400).json({ error: "Өгөгдлийн төрөл буруу байна." });
  }

  return res.status(500).json({ error: fallbackMessage });
}

// ==================== PLAN CRUD ====================

// Read all plans
app.get("/api/plans", async (req, res) => {
  try {
    const { rows } = await db.query(
      "select tier, price from plan order by price asc, tier asc"
    );
    res.json(rows);
  } catch (err) {
    handlePgError(res, err, "Багцуудыг уншихад алдаа гарлаа");
  }
});

// Create plan
app.post("/api/plans", async (req, res) => {
  const { tier, price } = req.body;

  if (!tier || !tier.trim() || price === undefined || price === "") {
    return res.status(400).json({ error: "Tier болон Price талбарыг бөглөнө үү." });
  }

  try {
    const { rows } = await db.query(
      "insert into plan (tier, price) values ($1, $2) returning tier, price",
      [tier.trim(), Number(price)]
    );
    res.status(201).json({ message: "Багц амжилттай нэмэгдлээ", data: rows[0] });
  } catch (err) {
    handlePgError(res, err, "Багц нэмэхэд алдаа гарлаа");
  }
});

// Update plan price
app.put("/api/plans/:tier", async (req, res) => {
  const { tier } = req.params;
  const { price } = req.body;

  if (price === undefined || price === "") {
    return res.status(400).json({ error: "Шинэ үнэ (price) оруулна уу." });
  }

  try {
    const { rows } = await db.query(
      "update plan set price = $1 where tier = $2 returning tier, price",
      [Number(price), tier]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Тухайн багц олдсонгүй." });
    }

    res.json({ message: "Багцын үнэ шинэчлэгдлээ", data: rows[0] });
  } catch (err) {
    handlePgError(res, err, "Багц шинэчлэхэд алдаа гарлаа");
  }
});

// Delete plan
app.delete("/api/plans/:tier", async (req, res) => {
  const { tier } = req.params;

  try {
    const { rows } = await db.query(
      "delete from plan where tier = $1 returning tier",
      [tier]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Устгах багц олдсонгүй." });
    }

    res.json({ message: "Багц устгагдлаа" });
  } catch (err) {
    handlePgError(res, err, "Багц устгахад алдаа гарлаа");
  }
});

// ==================== USER CRUD ====================

// Read all users
app.get("/api/users", async (req, res) => {
  try {
    const { rows } = await db.query(
      'select userid, username, email, createddate from "User" order by userid asc'
    );
    res.json(rows);
  } catch (err) {
    handlePgError(res, err, "Хэрэглэгчдийг уншихад алдаа гарлаа");
  }
});

// Create user
app.post("/api/users", async (req, res) => {
  const { userid, username, email, createddate } = req.body;

  if (!userid || !username || !email) {
    return res.status(400).json({ error: "UserID, Username, Email заавал шаардлагатай." });
  }

  try {
    const queryText = createddate
      ? 'insert into "User" (userid, username, email, createddate) values ($1, $2, $3, $4) returning userid, username, email, createddate'
      : 'insert into "User" (userid, username, email) values ($1, $2, $3) returning userid, username, email, createddate';

    const params = createddate
      ? [userid.trim(), username.trim(), email.trim(), createddate]
      : [userid.trim(), username.trim(), email.trim()];

    const { rows } = await db.query(queryText, params);
    res.status(201).json({ message: "Хэрэглэгч амжилттай бүртгэгдлээ", data: rows[0] });
  } catch (err) {
    handlePgError(res, err, "Хэрэглэгч нэмэхэд алдаа гарлаа");
  }
});

// Update user (username, email)
app.put("/api/users/:userid", async (req, res) => {
  const { userid } = req.params;
  const { username, email } = req.body;

  if (!username || !email) {
    return res.status(400).json({ error: "Username болон Email оруулна уу." });
  }

  try {
    const { rows } = await db.query(
      'update "User" set username = $1, email = $2 where userid = $3 returning userid, username, email, createddate',
      [username.trim(), email.trim(), userid]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Хэрэглэгч олдсонгүй." });
    }

    res.json({ message: "Хэрэглэгчийн мэдээлэл шинэчлэгдлээ", data: rows[0] });
  } catch (err) {
    handlePgError(res, err, "Хэрэглэгч шинэчлэхэд алдаа гарлаа");
  }
});

// Delete user
app.delete("/api/users/:userid", async (req, res) => {
  const { userid } = req.params;

  try {
    const { rows } = await db.query(
      'delete from "User" where userid = $1 returning userid',
      [userid]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Устгах хэрэглэгч олдсонгүй." });
    }

    res.json({ message: "Хэрэглэгч устгагдлаа" });
  } catch (err) {
    handlePgError(res, err, "Хэрэглэгч устгахад алдаа гарлаа");
  }
});

// ==================== VIEWS / REPORTS ====================

// View 1: Хэрэглэгчдийн захиалгын мэдээлэл (user_subscriptions)
app.get("/api/user-subscriptions", async (req, res) => {
  try {
    const { rows } = await db.query(
      "select subid, username, tier, price, paid, datefrom, dateto from user_subscriptions order by subid asc"
    );
    res.json(rows);
  } catch (err) {
    handlePgError(res, err, "Захиалгын мэдээллийг уншихад алдаа гарлаа");
  }
});

// View 2: Моделиудын дундаж үнэлгээ (model_ratings)
app.get("/api/model-ratings", async (req, res) => {
  try {
    const { rows } = await db.query(
      "select modelid, modelname, round(dundaj_rating, 2) as dundaj_rating from model_ratings order by dundaj_rating desc"
    );
    res.json(rows);
  } catch (err) {
    handlePgError(res, err, "Моделийн үнэлгээг уншихад алдаа гарлаа");
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});