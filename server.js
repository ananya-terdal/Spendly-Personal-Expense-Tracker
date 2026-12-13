require("dotenv").config();
const express = require("express");
const path = require("path");
const { MongoClient, ObjectId } = require("mongodb");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const client = new MongoClient(process.env.MONGODB_URI);
let db, transactions, categories;

async function start() {
  await client.connect();
  db = client.db(process.env.DB_NAME || "spendly_db");
  transactions = db.collection("transactions");
  categories = db.collection("categories");

  await transactions.createIndex({ date: -1 });
  await transactions.createIndex({ category: 1 });
  await categories.createIndex({ name: 1 }, { unique: true });

  const defaults = ["Food", "Transport", "Shopping", "Bills", "Education", "Health", "Entertainment", "Salary", "Other"];
  for (const name of defaults) {
    await categories.updateOne({ name }, { $setOnInsert: { name } }, { upsert: true });
  }

  app.get("/api/categories", async (_req, res) => {
    try { res.json(await categories.find().sort({ name: 1 }).toArray()); }
    catch (e) { res.status(500).json({ error: e.message }); }
  });

  app.get("/api/transactions", async (req, res) => {
    try {
      const filter = {};
      if (req.query.type && ["income", "expense"].includes(req.query.type)) filter.type = req.query.type;
      if (req.query.category) filter.category = req.query.category;
      const rows = await transactions.find(filter).sort({ date: -1, createdAt: -1 }).toArray();
      res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/transactions", async (req, res) => {
    try {
      const { title, amount, type, category, date, note = "" } = req.body;
      if (!title || !Number.isFinite(Number(amount)) || Number(amount) <= 0 ||
          !["income", "expense"].includes(type) || !category || !date) {
        return res.status(400).json({ error: "Please provide valid title, amount, type, category and date." });
      }
      const doc = {
        title: String(title).trim(),
        amount: Number(amount),
        type,
        category,
        date: new Date(date),
        note: String(note).trim(),
        createdAt: new Date()
      };
      const result = await transactions.insertOne(doc);
      res.status(201).json({ ...doc, _id: result.insertedId });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  app.put("/api/transactions/:id", async (req, res) => {
    try {
      if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: "Invalid transaction ID." });
      const { title, amount, type, category, date, note = "" } = req.body;
      if (!title || !Number.isFinite(Number(amount)) || Number(amount) <= 0 ||
          !["income", "expense"].includes(type) || !category || !date) {
        return res.status(400).json({ error: "Please provide valid transaction details." });
      }
      const update = { title: String(title).trim(), amount: Number(amount), type, category,
        date: new Date(date), note: String(note).trim(), updatedAt: new Date() };
      const result = await transactions.updateOne({ _id: new ObjectId(req.params.id) }, { $set: update });
      if (!result.matchedCount) return res.status(404).json({ error: "Transaction not found." });
      res.json({ message: "Transaction updated." });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  app.delete("/api/transactions/:id", async (req, res) => {
    try {
      if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: "Invalid transaction ID." });
      const result = await transactions.deleteOne({ _id: new ObjectId(req.params.id) });
      if (!result.deletedCount) return res.status(404).json({ error: "Transaction not found." });
      res.json({ message: "Transaction deleted." });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // MongoDB aggregation: totals, category-wise expense, and monthly expense.
  app.get("/api/summary", async (_req, res) => {
    try {
      const totals = await transactions.aggregate([
        { $group: { _id: "$type", total: { $sum: "$amount" }, count: { $sum: 1 } } }
      ]).toArray();
      const byCategory = await transactions.aggregate([
        { $match: { type: "expense" } },
        { $group: { _id: "$category", total: { $sum: "$amount" } } },
        { $sort: { total: -1 } }
      ]).toArray();
      const byMonth = await transactions.aggregate([
        { $match: { type: "expense" } },
        { $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$date" } },
          total: { $sum: "$amount" }
        }},
        { $sort: { _id: 1 } }
      ]).toArray();

      const income = totals.find(x => x._id === "income")?.total || 0;
      const expense = totals.find(x => x._id === "expense")?.total || 0;
      res.json({ income, expense, balance: income - expense, byCategory, byMonth });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Spendly running at http://localhost:${port}`));
}

start().catch(err => {
  console.error("Could not connect to MongoDB:", err.message);
  process.exit(1);
});