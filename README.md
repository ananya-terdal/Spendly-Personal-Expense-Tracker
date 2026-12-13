# Spendly - Personal Expense Tracker

A DBMS mini project using MongoDB, Node.js, Express, HTML, CSS and JavaScript.

## Features
- Add, view, update and delete income/expense transactions (CRUD).
- Filter transactions by type and category.
- Dashboard totals for income, expenses and balance.
- MongoDB aggregation for category-wise and monthly expense summaries.
- MongoDB indexes on date and category.
- Categories collection is initialized automatically.

## Setup
1. Install Node.js (LTS).
2. Create a MongoDB Atlas cluster, create a database user, and allow your current IP address in Network Access.
3. Copy `.env.example` to a new file named `.env`.
4. Replace `MONGODB_URI` with your Atlas connection string. Keep the username/password correct and URL-encode special characters in the password.
5. In a terminal opened inside this folder, run:
   ```
   npm install
   npm start
   ```
6. Open `http://localhost:3000`.

## Database
Database: `spendly_db`

Collections:
- `transactions`: title, amount, type, category, date, note, createdAt, optional updatedAt.
- `categories`: name.

## Main MongoDB operations used
- Create: `insertOne()` to add a transaction.
- Read: `find()` to display and filter transactions.
- Update: `updateOne()` with `$set` to edit a transaction.
- Delete: `deleteOne()` to remove a transaction.
- Aggregation: `$group`, `$sum`, `$match`, `$sort`, `$dateToString`.
- Indexes: `createIndex()` on date and category.

## Important
Never share or submit your real `.env` file or MongoDB password. Submit screenshots with sample data, not credentials.
