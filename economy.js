const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'economy.json');
const STARTING_BALANCE = 10000;

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '{}');

let data = {};
try {
  data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
} catch {
  data = {};
}

function save() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// Economy is scoped per-server: the same person has a separate balance in each guild
function key(guildId, userId) {
  return `${guildId}:${userId}`;
}

function ensureUser(guildId, userId) {
  const k = key(guildId, userId);
  if (!data[k]) {
    data[k] = { balance: STARTING_BALANCE, lastWork: 0, lastRob: 0, lastSteal: 0 };
    save();
  }
  return data[k];
}

function getBalance(guildId, userId) {
  return ensureUser(guildId, userId).balance;
}

function addBalance(guildId, userId, amount) {
  const user = ensureUser(guildId, userId);
  user.balance = Math.max(0, Math.round(user.balance + amount));
  save();
  return user.balance;
}

function setBalance(guildId, userId, amount) {
  const user = ensureUser(guildId, userId);
  user.balance = Math.max(0, Math.round(amount));
  save();
  return user.balance;
}

function getCooldown(guildId, userId, field) {
  return ensureUser(guildId, userId)[field] || 0;
}

function setCooldown(guildId, userId, field, timestamp) {
  const user = ensureUser(guildId, userId);
  user[field] = timestamp;
  save();
}

function formatMoney(amount) {
  return `$${Math.round(amount).toLocaleString()}`;
}

module.exports = {
  STARTING_BALANCE,
  getBalance,
  addBalance,
  setBalance,
  getCooldown,
  setCooldown,
  formatMoney,
};
