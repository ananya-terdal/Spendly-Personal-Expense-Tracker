const $ = id => document.getElementById(id);
const money = n => "₹" + Number(n || 0).toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2});
let allCategories = [];

async function api(url, options = {}) {
  const response = await fetch(url, { headers: { "Content-Type": "application/json" }, ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong");
  return data;
}
function today() { return new Date().toISOString().slice(0,10); }
function safe(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

async function loadCategories() {
  allCategories = await api("/api/categories");
  $("category").innerHTML = allCategories.map(c => `<option>${safe(c.name)}</option>`).join("");
  $("filterCategory").innerHTML = '<option value="">All categories</option>' + allCategories.map(c => `<option>${safe(c.name)}</option>`).join("");
}
async function loadSummary() {
  const s = await api("/api/summary");
  $("income").textContent = money(s.income);
  $("expense").textContent = money(s.expense);
  $("balance").textContent = money(s.balance);
  $("categoryBreakdown").innerHTML = s.byCategory.length ? s.byCategory.map(x => {
    const pct = s.expense ? Math.round(x.total / s.expense * 100) : 0;
    return `<div class="bar-row"><div class="bar-label"><span>${safe(x._id)}</span><b>${money(x.total)} · ${pct}%</b></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div></div>`;
  }).join("") : '<p class="empty">Add expenses to see your breakdown.</p>';
  $("monthlyBreakdown").innerHTML = s.byMonth.length ? s.byMonth.map(x => `<div class="month-item"><span>${safe(x._id)}</span><b>${money(x.total)}</b></div>`).join("") : '<p class="empty">No monthly data yet.</p>';
}
async function loadTransactions() {
  const params = new URLSearchParams();
  if ($("filterType").value) params.set("type", $("filterType").value);
  if ($("filterCategory").value) params.set("category", $("filterCategory").value);
  const rows = await api("/api/transactions?" + params.toString());
  $("transactionRows").innerHTML = rows.length ? rows.map(t => {
    const date = new Date(t.date).toLocaleDateString("en-IN");
    return `<tr><td><b>${safe(t.title)}</b><br><small>${safe(t.note || "")}</small></td><td>${safe(t.category)}</td><td>${date}</td><td><span class="pill ${t.type}">${t.type}</span></td><td class="amount-${t.type}">${t.type === "income" ? "+" : "−"}${money(t.amount)}</td><td><button class="action" onclick="editTransaction('${t._id}')">Edit</button><button class="action delete" onclick="deleteTransaction('${t._id}')">Delete</button></td></tr>`;
  }).join("") : '<tr><td colspan="6" class="empty">No matching transactions found.</td></tr>';
}
async function refresh() { await Promise.all([loadSummary(), loadTransactions()]); }

$("transactionForm").addEventListener("submit", async e => {
  e.preventDefault();
  const id = $("editId").value;
  const payload = { title: $("title").value, amount: Number($("amount").value), type: $("type").value,
    category: $("category").value, date: $("date").value, note: $("note").value };
  try {
    await api(id ? `/api/transactions/${id}` : "/api/transactions", { method: id ? "PUT" : "POST", body: JSON.stringify(payload) });
    $("message").textContent = id ? "Transaction updated successfully." : "Transaction saved successfully.";
    resetForm(); await refresh();
  } catch (err) { $("message").textContent = err.message; }
});
window.editTransaction = async id => {
  try {
    const rows = await api("/api/transactions");
    const t = rows.find(x => x._id === id);
    if (!t) return;
    $("editId").value = id; $("title").value = t.title; $("amount").value = t.amount;
    $("type").value = t.type; $("category").value = t.category;
    $("date").value = new Date(t.date).toISOString().slice(0,10); $("note").value = t.note || "";
    $("formHeading").textContent = "Edit transaction"; $("submitBtn").textContent = "Update transaction";
    $("cancelEdit").classList.remove("hidden"); window.scrollTo({top:0,behavior:"smooth"});
  } catch (err) { alert(err.message); }
};
window.deleteTransaction = async id => {
  if (!confirm("Delete this transaction?")) return;
  try { await api(`/api/transactions/${id}`, {method:"DELETE"}); await refresh(); }
  catch (err) { alert(err.message); }
};
function resetForm() {
  $("transactionForm").reset(); $("editId").value = ""; $("date").value = today();
  $("formHeading").textContent = "Add a transaction"; $("submitBtn").textContent = "Save transaction";
  $("cancelEdit").classList.add("hidden");
}
$("cancelEdit").addEventListener("click", resetForm);
$("filterType").addEventListener("change", loadTransactions);
$("filterCategory").addEventListener("change", loadTransactions);

(async function init() {
  $("date").value = today();
  try { await loadCategories(); await refresh(); }
  catch (err) { $("message").textContent = "Connection error: " + err.message + " Check your MongoDB setup."; }
})();