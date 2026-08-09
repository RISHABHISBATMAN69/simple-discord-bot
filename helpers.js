// Resolves a guild member from a mention (<@id>) or a raw ID
async function resolveMember(message, arg) {
  if (!arg) return null;
  const id = arg.replace(/[<@!>]/g, '');
  try {
    return await message.guild.members.fetch(id);
  } catch {
    return null;
  }
}

// Parses "10s", "5m", "2h", "1d" into milliseconds
function parseDuration(str) {
  if (!str) return null;
  const match = /^(\d+)(s|m|h|d)$/.exec(str);
  if (!match) return null;
  const num = parseInt(match[1], 10);
  const unit = match[2];
  const multipliers = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 };
  return num * multipliers[unit];
}

// Formats a millisecond duration as "1h 5m 3s" (skips zero units, always shows something)
function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const parts = [];
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (s || parts.length === 0) parts.push(`${s}s`);
  return parts.join(' ');
}

module.exports = { resolveMember, parseDuration, formatDuration };
