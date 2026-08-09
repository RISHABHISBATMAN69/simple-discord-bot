const economy = require('./economy');
const { errorEmbed, successEmbed, infoEmbed } = require('./embeds');
const { resolveMember, formatDuration } = require('./helpers');

const MIN_BET = 10;

// ---------- shared betting helpers ----------

// Accepts a plain number, "$1,000", "5k", or "all"/"max" (full balance)
function parseBet(arg, balance) {
  if (!arg) return null;
  const lower = arg.toLowerCase();
  if (lower === 'all' || lower === 'max') return balance;

  let clean = arg.replace(/[$,]/g, '');
  let multiplier = 1;
  if (/k$/i.test(clean)) {
    multiplier = 1000;
    clean = clean.slice(0, -1);
  }
  const num = parseFloat(clean);
  if (isNaN(num) || num <= 0) return null;
  return Math.floor(num * multiplier);
}

function validateBet(message, bet, balance) {
  if (bet === null || bet <= 0) return 'Enter a valid bet amount, e.g. `100`, `5k`, or `all`.';
  if (bet < MIN_BET) return `Minimum bet is ${economy.formatMoney(MIN_BET)}.`;
  if (bet > balance) return `You only have ${economy.formatMoney(balance)}.`;
  return null;
}

function getCooldownRemaining(guildId, userId, field, cooldownMs) {
  const last = economy.getCooldown(guildId, userId, field);
  const elapsed = Date.now() - last;
  return elapsed >= cooldownMs ? 0 : cooldownMs - elapsed;
}

// ---------- balance ----------

async function handleBalance(message, args) {
  let target = message.member;
  if (args[0]) {
    const resolved = await resolveMember(message, args[0]);
    if (resolved) target = resolved;
  }
  const balance = economy.getBalance(message.guild.id, target.id);
  message.reply({ embeds: [infoEmbed(`💵 **${target.user.tag}**'s balance: **${economy.formatMoney(balance)}**`)] });
}

// ---------- work ----------

const WORK_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes
const JOBS = [
  { text: 'delivered pizzas across town', min: 50, max: 250 },
  { text: 'mowed lawns around the neighborhood', min: 40, max: 200 },
  { text: 'worked a shift at the coffee shop', min: 60, max: 220 },
  { text: 'did some freelance coding', min: 100, max: 300 },
  { text: 'walked dogs all afternoon', min: 30, max: 150 },
  { text: 'busked on the street corner', min: 20, max: 180 },
  { text: 'helped move furniture', min: 70, max: 260 },
];

async function handleWork(message) {
  const remaining = getCooldownRemaining(message.guild.id, message.author.id, 'lastWork', WORK_COOLDOWN_MS);
  if (remaining > 0) {
    return message.reply({ embeds: [errorEmbed(`You're tired. Rest **${formatDuration(remaining)}** before working again.`)] });
  }

  economy.setCooldown(message.guild.id, message.author.id, 'lastWork', Date.now());
  const job = JOBS[Math.floor(Math.random() * JOBS.length)];
  const amount = Math.floor(job.min + Math.random() * (job.max - job.min));
  const newBalance = economy.addBalance(message.guild.id, message.author.id, amount);

  message.reply({
    embeds: [successEmbed(`💼 You ${job.text} and earned **${economy.formatMoney(amount)}**.\nBalance: ${economy.formatMoney(newBalance)}`)],
  });
}

// ---------- slots ----------

const SLOTS = [
  { symbol: '🍒', weight: 30 },
  { symbol: '🍋', weight: 25 },
  { symbol: '🍊', weight: 20 },
  { symbol: '🍇', weight: 15 },
  { symbol: '🔔', weight: 6 },
  { symbol: '💎', weight: 3 },
  { symbol: '7️⃣', weight: 1 },
];

function spinSlot() {
  const totalWeight = SLOTS.reduce((sum, s) => sum + s.weight, 0);
  let roll = Math.random() * totalWeight;
  for (const s of SLOTS) {
    if (roll < s.weight) return s.symbol;
    roll -= s.weight;
  }
  return SLOTS[0].symbol;
}

function getSlotMultiplier([a, b, c]) {
  if (a === b && b === c) {
    if (a === '7️⃣') return 20;
    if (a === '💎') return 12;
    if (a === '🔔') return 8;
    return 5; // any other matching triple
  }
  if (a === b || b === c || a === c) return 1.5;
  return 0;
}

async function handleSlots(message, args) {
  const balance = economy.getBalance(message.guild.id, message.author.id);
  const bet = parseBet(args[0], balance);
  const error = validateBet(message, bet, balance);
  if (error) return message.reply({ embeds: [errorEmbed(`${error}\nUsage: \`.slots <bet>\``)] });

  const reels = [spinSlot(), spinSlot(), spinSlot()];
  const multiplier = getSlotMultiplier(reels);
  const change = Math.round(bet * multiplier) - bet;
  const newBalance = economy.addBalance(message.guild.id, message.author.id, change);
  const line = `[ ${reels.join(' | ')} ]`;

  if (multiplier > 0) {
    message.reply({
      embeds: [successEmbed(`🎰 ${line}\nYou won **${economy.formatMoney(change)}**!\nBalance: ${economy.formatMoney(newBalance)}`)],
    });
  } else {
    message.reply({
      embeds: [errorEmbed(`🎰 ${line}\nYou lost **${economy.formatMoney(bet)}**.\nBalance: ${economy.formatMoney(newBalance)}`)],
    });
  }
}

// ---------- coinflip ----------

async function handleFlip(message, args) {
  const balance = economy.getBalance(message.guild.id, message.author.id);
  const bet = parseBet(args[0], balance);
  const choiceArg = (args[1] || '').toLowerCase();
  const validChoice = ['heads', 'tails', 'h', 't'].includes(choiceArg);

  const error = validateBet(message, bet, balance);
  if (error || !validChoice) {
    return message.reply({ embeds: [errorEmbed(`${error || 'Pick `heads` or `tails`.'}\nUsage: \`.flip <bet> <heads|tails>\``)] });
  }

  const choice = choiceArg.startsWith('h') ? 'heads' : 'tails';
  const result = Math.random() < 0.5 ? 'heads' : 'tails';
  const won = choice === result;
  const change = won ? bet : -bet;
  const newBalance = economy.addBalance(message.guild.id, message.author.id, change);
  const coinLine = `🪙 It landed on **${result}**!`;

  if (won) {
    message.reply({ embeds: [successEmbed(`${coinLine} You won **${economy.formatMoney(bet)}**.\nBalance: ${economy.formatMoney(newBalance)}`)] });
  } else {
    message.reply({ embeds: [errorEmbed(`${coinLine} You lost **${economy.formatMoney(bet)}**.\nBalance: ${economy.formatMoney(newBalance)}`)] });
  }
}

// ---------- roulette ----------

const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

async function handleRoulette(message, args) {
  const balance = economy.getBalance(message.guild.id, message.author.id);
  const bet = parseBet(args[0], balance);
  const choiceArg = (args[1] || '').toLowerCase();

  const error = validateBet(message, bet, balance);
  if (error) {
    return message.reply({ embeds: [errorEmbed(`${error}\nUsage: \`.roulette <bet> <red|black|green|0-36>\``)] });
  }

  let betType = null;
  let betNumber = null;
  if (['red', 'black', 'green'].includes(choiceArg)) {
    betType = choiceArg;
  } else if (/^\d+$/.test(choiceArg) && Number(choiceArg) >= 0 && Number(choiceArg) <= 36) {
    betType = 'number';
    betNumber = Number(choiceArg);
  } else {
    return message.reply({ embeds: [errorEmbed('Bet on `red`, `black`, `green`, or a number from 0-36.')] });
  }

  const spin = Math.floor(Math.random() * 37); // 0-36
  const spinColor = spin === 0 ? 'green' : RED_NUMBERS.has(spin) ? 'red' : 'black';

  let multiplier = 0;
  if (betType === 'number' && betNumber === spin) multiplier = 35;
  else if (betType === 'green' && spin === 0) multiplier = 14;
  else if ((betType === 'red' || betType === 'black') && betType === spinColor) multiplier = 2;

  const won = multiplier > 0;
  const change = won ? Math.round(bet * multiplier) - bet : -bet;
  const newBalance = economy.addBalance(message.guild.id, message.author.id, change);
  const resultLine = `🎡 Ball landed on **${spin} (${spinColor})**`;

  if (won) {
    message.reply({
      embeds: [successEmbed(`${resultLine}\nYou won **${economy.formatMoney(change)}**!\nBalance: ${economy.formatMoney(newBalance)}`)],
    });
  } else {
    message.reply({
      embeds: [errorEmbed(`${resultLine}\nYou lost **${economy.formatMoney(bet)}**.\nBalance: ${economy.formatMoney(newBalance)}`)],
    });
  }
}

// ---------- chicken fight (PvP) ----------

const FIGHT_EXPIRY_MS = 60 * 1000;
const pendingFights = new Map(); // key: `${guildId}:${opponentId}`

async function handleChickenFight(message, args) {
  const opponent = await resolveMember(message, args[0]);
  if (!opponent) return message.reply({ embeds: [errorEmbed('Usage: `.chickenfight @user <bet>`')] });
  if (opponent.id === message.author.id) return message.reply({ embeds: [errorEmbed("You can't fight yourself.")] });
  if (opponent.user.bot) return message.reply({ embeds: [errorEmbed("You can't fight a bot.")] });

  const challengerBalance = economy.getBalance(message.guild.id, message.author.id);
  const bet = parseBet(args[1], challengerBalance);
  const error = validateBet(message, bet, challengerBalance);
  if (error) return message.reply({ embeds: [errorEmbed(`${error}\nUsage: \`.chickenfight @user <bet>\``)] });

  const opponentBalance = economy.getBalance(message.guild.id, opponent.id);
  if (bet > opponentBalance) {
    return message.reply({ embeds: [errorEmbed(`${opponent.user.tag} doesn't have enough to match that bet.`)] });
  }

  const key = `${message.guild.id}:${opponent.id}`;
  if (pendingFights.has(key)) {
    return message.reply({ embeds: [errorEmbed(`${opponent.user.tag} already has a pending challenge.`)] });
  }

  const timeoutHandle = setTimeout(() => {
    if (pendingFights.has(key)) {
      pendingFights.delete(key);
      message.channel.send({ embeds: [errorEmbed(`The chicken fight challenge to ${opponent.user.tag} expired.`)] }).catch(() => {});
    }
  }, FIGHT_EXPIRY_MS);

  pendingFights.set(key, {
    challengerId: message.author.id,
    challengerTag: message.author.tag,
    bet,
    timeoutHandle,
  });

  message.channel.send(
    `🐔 ${opponent}, **${message.author.tag}** is challenging you to a chicken fight for **${economy.formatMoney(bet)}**!\n` +
      `Type \`.accept\` to fight or \`.decline\` to back out. (expires in 60s)`
  );
}

async function handleAccept(message) {
  const key = `${message.guild.id}:${message.author.id}`;
  const fight = pendingFights.get(key);
  if (!fight) return message.reply({ embeds: [errorEmbed('You have no pending chicken fight challenges.')] });

  clearTimeout(fight.timeoutHandle);
  pendingFights.delete(key);

  const challengerBalance = economy.getBalance(message.guild.id, fight.challengerId);
  const opponentBalance = economy.getBalance(message.guild.id, message.author.id);
  const bet = Math.min(fight.bet, challengerBalance, opponentBalance);

  if (bet < MIN_BET) {
    return message.reply({ embeds: [errorEmbed('One of you no longer has enough money for this fight.')] });
  }

  economy.addBalance(message.guild.id, fight.challengerId, -bet);
  economy.addBalance(message.guild.id, message.author.id, -bet);

  const challengerWins = Math.random() < 0.5;
  const winnerId = challengerWins ? fight.challengerId : message.author.id;
  const winnerTag = challengerWins ? fight.challengerTag : message.author.tag;
  const loserTag = challengerWins ? message.author.tag : fight.challengerTag;
  const pot = bet * 2;
  const newWinnerBalance = economy.addBalance(message.guild.id, winnerId, pot);

  message.channel.send({
    embeds: [
      successEmbed(
        `🐔💥 The chickens clashed! **${winnerTag}** wins and takes **${economy.formatMoney(pot)}**!\n` +
          `Better luck next time, ${loserTag}.\n${winnerTag}'s balance: ${economy.formatMoney(newWinnerBalance)}`
      ),
    ],
  });
}

async function handleDecline(message) {
  const key = `${message.guild.id}:${message.author.id}`;
  const fight = pendingFights.get(key);
  if (!fight) return message.reply({ embeds: [errorEmbed('You have no pending chicken fight challenges.')] });

  clearTimeout(fight.timeoutHandle);
  pendingFights.delete(key);
  message.reply({ embeds: [successEmbed(`Challenge from **${fight.challengerTag}** declined.`)] });
}

// ---------- rob (high risk, high reward) ----------

const ROB_COOLDOWN_MS = 60 * 60 * 1000; // 1 hour
const ROB_MIN_TARGET_BALANCE = 100;
const ROB_SUCCESS_CHANCE = 0.4;
const ROB_STEAL_PCT_MIN = 0.1;
const ROB_STEAL_PCT_MAX = 0.3;
const ROB_FINE_PCT = 0.1;

async function handleRob(message, args) {
  const target = await resolveMember(message, args[0]);
  if (!target) return message.reply({ embeds: [errorEmbed('Usage: `.rob @user`')] });
  if (target.id === message.author.id) return message.reply({ embeds: [errorEmbed("You can't rob yourself.")] });
  if (target.user.bot) return message.reply({ embeds: [errorEmbed("You can't rob a bot.")] });

  const remaining = getCooldownRemaining(message.guild.id, message.author.id, 'lastRob', ROB_COOLDOWN_MS);
  if (remaining > 0) {
    return message.reply({ embeds: [errorEmbed(`You need to lay low for **${formatDuration(remaining)}** before robbing again.`)] });
  }

  const targetBalance = economy.getBalance(message.guild.id, target.id);
  if (targetBalance < ROB_MIN_TARGET_BALANCE) {
    return message.reply({ embeds: [errorEmbed(`${target.user.tag} doesn't have enough worth stealing.`)] });
  }

  economy.setCooldown(message.guild.id, message.author.id, 'lastRob', Date.now());

  if (Math.random() < ROB_SUCCESS_CHANCE) {
    const pct = ROB_STEAL_PCT_MIN + Math.random() * (ROB_STEAL_PCT_MAX - ROB_STEAL_PCT_MIN);
    const amount = Math.max(1, Math.round(targetBalance * pct));
    economy.addBalance(message.guild.id, target.id, -amount);
    economy.addBalance(message.guild.id, message.author.id, amount);
    message.reply({ embeds: [successEmbed(`💰 You robbed **${economy.formatMoney(amount)}** from **${target.user.tag}**!`)] });
  } else {
    const robberBalance = economy.getBalance(message.guild.id, message.author.id);
    const fine = Math.round(robberBalance * ROB_FINE_PCT);
    economy.addBalance(message.guild.id, message.author.id, -fine);
    message.reply({
      embeds: [errorEmbed(`🚨 You got caught trying to rob **${target.user.tag}** and paid a **${economy.formatMoney(fine)}** fine.`)],
    });
  }
}

// ---------- steal (frequent, smaller, more reliable) ----------

const STEAL_COOLDOWN_MS = 20 * 60 * 1000; // 20 minutes
const STEAL_SUCCESS_CHANCE = 0.65;
const STEAL_MIN = 500;
const STEAL_MAX = 3000;

async function handleSteal(message, args) {
  const target = await resolveMember(message, args[0]);
  if (!target) return message.reply({ embeds: [errorEmbed('Usage: `.steal @user`')] });
  if (target.id === message.author.id) return message.reply({ embeds: [errorEmbed("You can't steal from yourself.")] });
  if (target.user.bot) return message.reply({ embeds: [errorEmbed("You can't steal from a bot.")] });

  const remaining = getCooldownRemaining(message.guild.id, message.author.id, 'lastSteal', STEAL_COOLDOWN_MS);
  if (remaining > 0) {
    return message.reply({ embeds: [errorEmbed(`Wait **${formatDuration(remaining)}** before you try to steal again.`)] });
  }

  const targetBalance = economy.getBalance(message.guild.id, target.id);
  if (targetBalance < 10) {
    return message.reply({ embeds: [errorEmbed(`${target.user.tag} has nothing worth stealing.`)] });
  }

  economy.setCooldown(message.guild.id, message.author.id, 'lastSteal', Date.now());

  if (Math.random() < STEAL_SUCCESS_CHANCE) {
    const amount = Math.min(targetBalance, Math.floor(STEAL_MIN + Math.random() * (STEAL_MAX - STEAL_MIN)));
    economy.addBalance(message.guild.id, target.id, -amount);
    economy.addBalance(message.guild.id, message.author.id, amount);
    message.reply({ embeds: [successEmbed(`🤏 You snuck **${economy.formatMoney(amount)}** out of **${target.user.tag}**'s pocket.`)] });
  } else {
    message.reply({ embeds: [errorEmbed(`👀 **${target.user.tag}** noticed you and you came away empty-handed.`)] });
  }
}

module.exports = {
  handleBalance,
  handleWork,
  handleSlots,
  handleFlip,
  handleRoulette,
  handleChickenFight,
  handleAccept,
  handleDecline,
  handleRob,
  handleSteal,
};
