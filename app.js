/* =========================
   CONFIGURACIÓN FIREBASE
========================= */
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";


const firebaseConfig = {
  apiKey: "AIzaSyDwvw4j3InxTtvESZVJy5EoOPCApeANZCM",
  authDomain: "checkado.firebaseapp.com",
  projectId: "checkado",
  storageBucket: "checkado.appspot.com",
  messagingSenderId: "593498123937",
  appId: "1:593498123937:web:21b2da735bbed30e06cae0"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();


/* =========================
   USUARIO ANÓNIMO PERSISTENTE
========================= */
let USER_ID = localStorage.getItem("checkado_uid");

if (!USER_ID) {
  USER_ID = crypto.randomUUID();
  localStorage.setItem("checkado_uid", USER_ID);
}

console.log("Usuario Checkado:", USER_ID);

/* =========================
   ESTADO GLOBAL
========================= */
let transactions = [];
let categories = ["Comida", "Transporte", "Hogar", "Ocio", "Salud", "Otros"];

/* =========================
   REFERENCIAS DOM
========================= */
const form = document.getElementById("transactionForm");
const list = document.getElementById("transactionList");
const balanceEl = document.getElementById("balance");
const incomeEl = document.getElementById("income");
const expenseEl = document.getElementById("expense");
const categorySelect = document.getElementById("category");
const exportPdfBtn = document.getElementById("exportPdfBtn");

/* =========================
   FIRESTORE CRUD
========================= */
async function loadTransactions() {
  const ref = collection(db, "users", USER_ID, "transactions");
  const snap = await getDocs(ref);

  transactions = snap.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));

  renderAll();
}

async function addTransaction(tx) {
  const ref = collection(db, "users", USER_ID, "transactions");
  await addDoc(ref, tx);
  loadTransactions();
}

async function removeTransaction(id) {
  const ref = doc(db, "users", USER_ID, "transactions", id);
  await deleteDoc(ref);
  loadTransactions();
}

/* =========================
   RENDER UI
========================= */
function renderAll() {
  list.innerHTML = "";

  let income = 0;
  let expense = 0;

  transactions.forEach(tx => {
    const li = document.createElement("li");
    li.className = tx.amount > 0 ? "income" : "expense";

    li.innerHTML = `
      <span>${tx.text} (${tx.category})</span>
      <span>
        ${tx.amount.toFixed(2)} €
        <button data-id="${tx.id}">✕</button>
      </span>
    `;

    li.querySelector("button").addEventListener("click", () => {
      removeTransaction(tx.id);
    });

    list.appendChild(li);

    if (tx.amount > 0) income += tx.amount;
    else expense += tx.amount;
  });

  balanceEl.textContent = (income + expense).toFixed(2) + " €";
  incomeEl.textContent = income.toFixed(2) + " €";
  expenseEl.textContent = Math.abs(expense).toFixed(2) + " €";
  renderDonutChart();

}

let donutChart;

function renderDonutChart() {
  const ctx = document.getElementById("donutChart");
  if (!ctx) return;

  const totals = {};

  transactions.forEach(tx => {
    if (tx.amount < 0) {
      totals[tx.category] = (totals[tx.category] || 0) + Math.abs(tx.amount);
    }
  });

  const labels = Object.keys(totals);
  const data = Object.values(totals);

  if (donutChart) donutChart.destroy();

  donutChart = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels,
      datasets: [{
        data
      }]
    },
    options: {
      plugins: {
        legend: {
          position: "bottom"
        }
      }
    }
  });
}

/* =========================
   FORMULARIO
========================= */
form.addEventListener("submit", e => {
  e.preventDefault();

  const text = document.getElementById("text").value.trim();
  const amount = +document.getElementById("amount").value;
  const category = categorySelect.value;

  if (!text || !amount) return;

  addTransaction({
    text,
    amount,
    category,
    date: Date.now()
  });

  form.reset();
});

/* =========================
   CATEGORÍAS
========================= */
function renderCategories() {
  categorySelect.innerHTML = "";
  categories.forEach(cat => {
    const option = document.createElement("option");
    option.value = cat;
    option.textContent = cat;
    categorySelect.appendChild(option);
  });
}

/* =========================
   EXPORTAR PDF MENSUAL
========================= */
exportPdfBtn.addEventListener("click", exportMonthlyPDF);

function exportMonthlyPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  const now = new Date();
  const monthLabel = now.toLocaleString("es-ES", { month: "long", year: "numeric" });

  let income = 0;
  let expense = 0;

  const monthTx = transactions.filter(tx => {
    const d = new Date(tx.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });

  monthTx.forEach(tx => {
    if (tx.amount > 0) income += tx.amount;
    else expense += tx.amount;
  });

  let y = 20;
  doc.setFontSize(18);
  doc.text("Checkado", 20, y);
  y += 10;

  doc.setFontSize(12);
  doc.text(`Resumen mensual · ${monthLabel}`, 20, y);
  y += 10;

  doc.text(`Ingresos: ${income.toFixed(2)} €`, 20, y);
  y += 8;
  doc.text(`Gastos: ${Math.abs(expense).toFixed(2)} €`, 20, y);
  y += 8;
  doc.text(`Balance: ${(income + expense).toFixed(2)} €`, 20, y);
  y += 12;

  doc.text("Movimientos:", 20, y);
  y += 8;

  monthTx.forEach(tx => {
    const line = `${new Date(tx.date).toLocaleDateString()} · ${tx.category} · ${tx.amount.toFixed(2)} €`;
    doc.text(line, 20, y);
    y += 7;

    if (y > 280) {
      doc.addPage();
      y = 20;
    }
  });

  doc.save(`checkado-${monthLabel}.pdf`);
}

/* =========================
   INIT
========================= */
renderCategories();
loadTransactions();
const loginBtn = document.getElementById("loginGoogle");

if (loginBtn) {
  loginBtn.addEventListener("click", async () => {
    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      console.log("Usuario Google logueado:", {
        uid: user.uid,
        email: user.email,
        name: user.displayName
      });

      alert("Sesión iniciada como " + user.email);
    } catch (err) {
      console.error("Error al iniciar sesión:", err);
      alert("Error al iniciar sesión con Google");
    }
  });
}
