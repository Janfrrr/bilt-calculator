// -------------------------
// 1) RULES (edit here)
// -------------------------

// Point valuation: the UI uses cents-per-point (e.g., 2.2¢)
function dollarsFromPoints(points, centsPerPoint) {
  return (points * (centsPerPoint / 100));
}

// "No Transaction Fee" mode uses Bilt Cash:
// $3 -> 100 points => 1 point costs $0.03 Bilt Cash
const BILT_CASH_DOLLARS_PER_POINT = 0.03;

// Card rules are intentionally simple.
// If you want exact behavior of another site, you tweak these functions.
const CARD_RULES = {
  palladium: {
    name: "Palladium",
    hint: "Spend: 2X everywhere. Rent depends on rent mode.",
    spendPoints: (monthlySpend) => Math.round(monthlySpend * 2),
    // Optional: if the card generates Bilt Cash from spend, set a rate here.
    biltCashFromSpend: (_monthlySpend) => 0
  },
  obsidian: {
    name: "Obsidian",
    hint: "This demo treats Obsidian as 1.5X blended spend (edit in app.js).",
    spendPoints: (monthlySpend) => Math.round(monthlySpend * 1.5),
    biltCashFromSpend: (_monthlySpend) => 0
  },
  blue: {
    name: "Blue",
    hint: "Spend: 1X everywhere. Rent depends on rent mode.",
    spendPoints: (monthlySpend) => Math.round(monthlySpend * 1),
    biltCashFromSpend: (_monthlySpend) => 0
  },
  wf_autograph: {
    name: "WF Autograph",
    hint: "Demo: Spend 1.2X blended. Rent bonus off in many setups (edit here).",
    spendPoints: (monthlySpend) => Math.round(monthlySpend * 1.2),
    biltCashFromSpend: (_monthlySpend) => 0
  }
};

// Rent logic:
// Mode A: "maxPoints" => 1 point per $1 of rent + 3% fee
// Mode B: "noFee" => unlock points using Bilt Cash ($0.03 per point), max 1pt/$1 rent
function calcRent({ rentAmount, rentMode, availableBiltCashDollars }) {
  const rent = Math.max(0, Number(rentAmount) || 0);

  if (rentMode === "maxPoints") {
    const points = Math.round(rent); // 1pt per $1
    const fee = rent * 0.03;         // 3% fee
    return {
      rentPoints: points,
      feeDollars: fee,
      feeExplain: "3% rent transaction fee",
      biltCashUsed: 0
    };
  }

  // noFee mode: use Bilt Cash to unlock points
  const cash = Math.max(0, Number(availableBiltCashDollars) || 0);
  const maxUnlockablePoints = Math.floor(cash / BILT_CASH_DOLLARS_PER_POINT);
  const rentPoints = Math.min(Math.round(rent), maxUnlockablePoints);
  const biltCashUsed = rentPoints * BILT_CASH_DOLLARS_PER_POINT;

  return {
    rentPoints,
    feeDollars: biltCashUsed,
    feeExplain: "Bilt Cash used to unlock rent points",
    biltCashUsed
  };
}

// -------------------------
// 2) UI wiring
// -------------------------

const els = {
  cardType: document.getElementById("cardType"),
  monthlySpend: document.getElementById("monthlySpend"),
  rentAmount: document.getElementById("rentAmount"),
  extraBiltCash: document.getElementById("extraBiltCash"),
  cpp: document.getElementById("cpp"),

  rentMaxPoints: document.getElementById("rentMaxPoints"),
  rentNoFee: document.getElementById("rentNoFee"),

  cardHint: document.getElementById("cardHint"),
  howList: document.getElementById("howList"),

  spendPoints: document.getElementById("spendPoints"),
  rentPoints: document.getElementById("rentPoints"),
  feeYouPay: document.getElementById("feeYouPay"),
  feeExplain: document.getElementById("feeExplain"),
  totalPoints: document.getElementById("totalPoints"),
  netValue: document.getElementById("netValue"),
  netExplain: document.getElementById("netExplain"),

  resetBtn: document.getElementById("resetBtn"),
  copyLinkBtn: document.getElementById("copyLinkBtn")
};

let rentMode = "maxPoints"; // "maxPoints" | "noFee"

function money(n) {
  const v = Number(n) || 0;
  return v.toLocaleString(undefined, { style: "currency", currency: "USD" });
}

function int(n) {
  const v = Math.round(Number(n) || 0);
  return v.toLocaleString();
}

function setRentMode(mode) {
  rentMode = mode;
  els.rentMaxPoints.classList.toggle("active", mode === "maxPoints");
  els.rentNoFee.classList.toggle("active", mode === "noFee");
  render();
}

function buildHowItWorks(cardKey) {
  const r = CARD_RULES[cardKey];
  const items = [
    `Spending points are computed from your Monthly Card Spending using the selected card rule (see app.js).`,
    `Max Points mode: rent earns 1 point per $1, and you pay a 3% rent transaction fee.`,
    `No Transaction Fee mode: rent points are unlocked using Bilt Cash at $3 → 100 points (=$0.03 per point), capped at 1 point per $1 of rent.`,
    `Net Value = (Total Points × your point value) − (Fee you pay).`
  ];

  els.howList.innerHTML = "";
  items.forEach((t) => {
    const li = document.createElement("li");
    li.textContent = t;
    els.howList.appendChild(li);
  });

  els.cardHint.textContent = `${r.name}: ${r.hint}`;
}

function getState() {
  const cardKey = els.cardType.value;
  const monthlySpend = Number(els.monthlySpend.value) || 0;
  const rentAmount = Number(els.rentAmount.value) || 0;
  const extraBiltCash = Number(els.extraBiltCash.value) || 0;
  const cpp = Number(els.cpp.value) || 0;

  // If you later decide Bilt Cash is generated by spend, wire it here:
  const biltCashFromSpend = CARD_RULES[cardKey].biltCashFromSpend(monthlySpend);
  const availableBiltCashDollars = biltCashFromSpend + extraBiltCash;

  return { cardKey, monthlySpend, rentAmount, extraBiltCash, cpp, availableBiltCashDollars };
}

function render() {
  const s = getState();
  buildHowItWorks(s.cardKey);

  const spendPts = CARD_RULES[s.cardKey].spendPoints(s.monthlySpend);

  const rent = calcRent({
    rentAmount: s.rentAmount,
    rentMode,
    availableBiltCashDollars: s.availableBiltCashDollars
  });

  const totalPts = spendPts + rent.rentPoints;

  const grossValue = dollarsFromPoints(totalPts, s.cpp);
  const net = grossValue - rent.feeDollars;

  els.spendPoints.textContent = int(spendPts);
  els.rentPoints.textContent = int(rent.rentPoints);
  els.feeYouPay.textContent = money(rent.feeDollars);
  els.feeExplain.textContent =
    rentMode === "noFee"
      ? `${rent.feeExplain} (${money(s.availableBiltCashDollars)} available)`
      : rent.feeExplain;

  els.totalPoints.textContent = int(totalPts);

  els.netValue.textContent = money(net);
  els.netExplain.textContent = `Gross value: ${money(grossValue)} at ${s.cpp.toFixed(1)}¢/pt`;

  // Keep URL in sync for easy sharing
  syncUrl();
}

function syncUrl() {
  const s = getState();
  const params = new URLSearchParams();
  params.set("card", s.cardKey);
  params.set("spend", String(Math.round(s.monthlySpend)));
  params.set("rent", String(Math.round(s.rentAmount)));
  params.set("mode", rentMode);
  params.set("cash", String(Math.round(s.extraBiltCash)));
  params.set("cpp", String(s.cpp));

  const newUrl = `${location.pathname}?${params.toString()}${location.hash || ""}`;
  history.replaceState(null, "", newUrl);
}

function loadFromUrl() {
  const p = new URLSearchParams(location.search);
  const card = p.get("card");
  const spend = p.get("spend");
  const rent = p.get("rent");
  const mode = p.get("mode");
  const cash = p.get("cash");
  const cpp = p.get("cpp");

  if (card && CARD_RULES[card]) els.cardType.value = card;
  if (spend) els.monthlySpend.value = String(Number(spend) || 0);
  if (rent) els.rentAmount.value = String(Number(rent) || 0);
  if (cash) els.extraBiltCash.value = String(Number(cash) || 0);
  if (cpp) els.cpp.value = String(Number(cpp) || 2.2);

  if (mode === "noFee") setRentMode("noFee");
  else setRentMode("maxPoints");
}

function resetAll() {
  els.cardType.value = "palladium";
  els.monthlySpend.value = "3000";
  els.rentAmount.value = "2000";
  els.extraBiltCash.value = "0";
  els.cpp.value = "2.2";
  setRentMode("maxPoints");
}

async function copyShareableLink() {
  try {
    await navigator.clipboard.writeText(location.href);
    els.copyLinkBtn.textContent = "Copied!";
    setTimeout(() => (els.copyLinkBtn.textContent = "Copy shareable link"), 900);
  } catch {
    alert("Copy failed. You can manually copy the URL from the address bar.");
  }
}

// events
["input", "change"].forEach((evt) => {
  els.cardType.addEventListener(evt, render);
  els.monthlySpend.addEventListener(evt, render);
  els.rentAmount.addEventListener(evt, render);
  els.extraBiltCash.addEventListener(evt, render);
  els.cpp.addEventListener(evt, render);
});

els.rentMaxPoints.addEventListener("click", () => setRentMode("maxPoints"));
els.rentNoFee.addEventListener("click", () => setRentMode("noFee"));

els.resetBtn.addEventListener("click", resetAll);
els.copyLinkBtn.addEventListener("click", copyShareableLink);

// init
loadFromUrl();
render();
