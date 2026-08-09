require('dotenv').config();
const readline = require('readline');
const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
  EmbedBuilder,
} = require('discord.js');
const { errorEmbed, successEmbed } = require('./embeds');
const { resolveMember, parseDuration } = require('./helpers');
const games = require('./games');

const PREFIX = process.env.PREFIX || '.';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers, // privileged - must enable in dev portal
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, // privileged - must enable in dev portal
  ],
});

// ---------- terminal control ----------

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: '> ',
});

// The server and channel your typed messages currently get sent to
let activeGuild = null;
let activeChannel = null;

// Prints a line to the console without mangling whatever the user is currently typing
function terminalLog(text) {
  readline.cursorTo(process.stdout, 0);
  readline.clearLine(process.stdout, 0);
  console.log(text);
  rl.prompt(true);
}

client.once('ready', async () => {
  console.log(`Logged in as ${client.user.tag}`);
  console.log(`Prefix: ${PREFIX}`);

  if (process.env.TERMINAL_CHANNEL_ID) {
    try {
      const channel = await client.channels.fetch(process.env.TERMINAL_CHANNEL_ID);
      activeChannel = channel;
      activeGuild = channel.guild;
      console.log(`Active channel set to #${channel.name} in ${channel.guild.name}`);
    } catch {
      console.log('TERMINAL_CHANNEL_ID in .env is invalid or not reachable, ignoring.');
    }
  }

  if (client.guilds.cache.size > 1) {
    console.log(`In ${client.guilds.cache.size} servers. Use /guilds to list them, /guild <name> to switch.`);
  }

  console.log('\nTerminal control is live. Type /help for terminal commands.');
  console.log('Anything you type that is not a /command is sent to the active channel.\n');
  rl.prompt();
});

// ---------- helpers ----------
// parseDuration, resolveMember now live in helpers.js
// errorEmbed, successEmbed now live in embeds.js

// ---------- message handler ----------

function logIncomingMessage(message) {
  const who = message.author.bot ? `[BOT] ${message.author.tag}` : message.author.tag;
  const where = `${message.guild.name} #${message.channel.name}`;
  let content = message.content || '';
  if (message.attachments.size > 0) {
    const links = message.attachments.map((a) => a.url).join(' ');
    content += (content ? ' ' : '') + links;
  }
  terminalLog(`[${where}] ${who}: ${content}`);
}

client.on('messageCreate', async (message) => {
  if (!message.guild) return; // DMs aren't handled by this bridge

  // Mirror every message in the server to the terminal (skip our own sends,
  // those are already confirmed locally when you type them)
  if (message.author.id !== client.user.id) {
    logIncomingMessage(message);
  }

  if (message.author.bot) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const command = args.shift().toLowerCase();

  try {
    switch (command) {
      case 'ban':
        await handleBan(message, args);
        break;
      case 'kick':
        await handleKick(message, args);
        break;
      case 'mute':
        await handleMute(message, args);
        break;
      case 'unmute':
        await handleUnmute(message, args);
        break;
      case 'timeout':
        await handleTimeout(message, args);
        break;
      case 'untimeout':
        await handleUntimeout(message, args);
        break;
      case 'nickname':
      case 'nick':
        await handleNickname(message, args);
        break;
      case 'role':
        await handleRole(message, args);
        break;
      case 'balance':
      case 'bal':
        await games.handleBalance(message, args);
        break;
      case 'work':
        await games.handleWork(message);
        break;
      case 'slots':
        await games.handleSlots(message, args);
        break;
      case 'flip':
        await games.handleFlip(message, args);
        break;
      case 'roulette':
        await games.handleRoulette(message, args);
        break;
      case 'chickenfight':
      case 'cf':
        await games.handleChickenFight(message, args);
        break;
      case 'accept':
        await games.handleAccept(message);
        break;
      case 'decline':
        await games.handleDecline(message);
        break;
      case 'rob':
        await games.handleRob(message, args);
        break;
      case 'steal':
        await games.handleSteal(message, args);
        break;
      case 'help':
        await handleHelp(message);
        break;
    }
  } catch (err) {
    console.error(err);
    message.reply({ embeds: [errorEmbed('Something went wrong running that command.')] });
  }
});

// ---------- ban ----------

async function handleBan(message, args) {
  if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
    return message.reply({ embeds: [errorEmbed("You don't have permission to ban members.")] });
  }
  if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.BanMembers)) {
    return message.reply({ embeds: [errorEmbed("I don't have permission to ban members.")] });
  }

  const target = await resolveMember(message, args[0]);
  if (!target) {
    return message.reply({ embeds: [errorEmbed('Usage: `.ban @user [reason]`')] });
  }
  if (target.id === message.author.id) {
    return message.reply({ embeds: [errorEmbed("You can't ban yourself.")] });
  }
  if (!target.bannable) {
    return message.reply({ embeds: [errorEmbed("I can't ban this user (their role may be higher than mine).")] });
  }

  const reason = args.slice(1).join(' ') || 'No reason provided';
  await target.ban({ reason: `${reason} | Banned by ${message.author.tag}` });
  message.reply({ embeds: [successEmbed(`**${target.user.tag}** has been banned.\n**Reason:** ${reason}`)] });
}

// ---------- kick ----------

async function handleKick(message, args) {
  if (!message.member.permissions.has(PermissionsBitField.Flags.KickMembers)) {
    return message.reply({ embeds: [errorEmbed("You don't have permission to kick members.")] });
  }
  if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.KickMembers)) {
    return message.reply({ embeds: [errorEmbed("I don't have permission to kick members.")] });
  }

  const target = await resolveMember(message, args[0]);
  if (!target) {
    return message.reply({ embeds: [errorEmbed('Usage: `.kick @user [reason]`')] });
  }
  if (target.id === message.author.id) {
    return message.reply({ embeds: [errorEmbed("You can't kick yourself.")] });
  }
  if (!target.kickable) {
    return message.reply({ embeds: [errorEmbed("I can't kick this user (their role may be higher than mine).")] });
  }

  const reason = args.slice(1).join(' ') || 'No reason provided';
  await target.kick(`${reason} | Kicked by ${message.author.tag}`);
  message.reply({ embeds: [successEmbed(`**${target.user.tag}** has been kicked.\n**Reason:** ${reason}`)] });
}

// ---------- mute (indefinite, role-based) ----------

async function getOrCreateMuteRole(guild) {
  let role = guild.roles.cache.find((r) => r.name === 'Muted');
  if (!role) {
    role = await guild.roles.create({
      name: 'Muted',
      color: 'Grey',
      reason: 'Auto-created mute role',
    });
    for (const channel of guild.channels.cache.values()) {
      try {
        await channel.permissionOverwrites.edit(role, {
          SendMessages: false,
          Speak: false,
          AddReactions: false,
        });
      } catch {
        // skip channels the bot can't edit
      }
    }
  }
  return role;
}

async function handleMute(message, args) {
  if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
    return message.reply({ embeds: [errorEmbed("You don't have permission to mute members.")] });
  }

  const target = await resolveMember(message, args[0]);
  if (!target) {
    return message.reply({ embeds: [errorEmbed('Usage: `.mute @user [reason]`')] });
  }

  const muteRole = await getOrCreateMuteRole(message.guild);
  if (target.roles.cache.has(muteRole.id)) {
    return message.reply({ embeds: [errorEmbed(`**${target.user.tag}** is already muted.`)] });
  }

  const reason = args.slice(1).join(' ') || 'No reason provided';
  await target.roles.add(muteRole, `${reason} | Muted by ${message.author.tag}`);
  message.reply({ embeds: [successEmbed(`**${target.user.tag}** has been muted.\n**Reason:** ${reason}`)] });
}

async function handleUnmute(message, args) {
  if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
    return message.reply({ embeds: [errorEmbed("You don't have permission to unmute members.")] });
  }

  const target = await resolveMember(message, args[0]);
  if (!target) {
    return message.reply({ embeds: [errorEmbed('Usage: `.unmute @user`')] });
  }

  const muteRole = message.guild.roles.cache.find((r) => r.name === 'Muted');
  if (!muteRole || !target.roles.cache.has(muteRole.id)) {
    return message.reply({ embeds: [errorEmbed(`**${target.user.tag}** is not muted.`)] });
  }

  await target.roles.remove(muteRole, `Unmuted by ${message.author.tag}`);
  message.reply({ embeds: [successEmbed(`**${target.user.tag}** has been unmuted.`)] });
}

// ---------- timeout (native, temporary, max 28 days) ----------

async function handleTimeout(message, args) {
  if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
    return message.reply({ embeds: [errorEmbed("You don't have permission to timeout members.")] });
  }
  if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
    return message.reply({ embeds: [errorEmbed("I don't have permission to timeout members.")] });
  }

  const target = await resolveMember(message, args[0]);
  if (!target) {
    return message.reply({ embeds: [errorEmbed('Usage: `.timeout @user <duration> [reason]` e.g. `.timeout @user 10m spamming`')] });
  }

  const durationMs = parseDuration(args[1]);
  if (!durationMs) {
    return message.reply({ embeds: [errorEmbed('Invalid duration. Use a format like `10s`, `5m`, `2h`, `1d`.')] });
  }

  const maxTimeout = 28 * 24 * 60 * 60 * 1000;
  if (durationMs > maxTimeout) {
    return message.reply({ embeds: [errorEmbed('Timeout duration cannot exceed 28 days.')] });
  }
  if (!target.moderatable) {
    return message.reply({ embeds: [errorEmbed("I can't timeout this user (their role may be higher than mine).")] });
  }

  const reason = args.slice(2).join(' ') || 'No reason provided';
  await target.timeout(durationMs, `${reason} | Timed out by ${message.author.tag}`);
  message.reply({ embeds: [successEmbed(`**${target.user.tag}** has been timed out for **${args[1]}**.\n**Reason:** ${reason}`)] });
}

async function handleUntimeout(message, args) {
  if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
    return message.reply({ embeds: [errorEmbed("You don't have permission to remove timeouts.")] });
  }

  const target = await resolveMember(message, args[0]);
  if (!target) {
    return message.reply({ embeds: [errorEmbed('Usage: `.untimeout @user`')] });
  }

  await target.timeout(null, `Timeout removed by ${message.author.tag}`);
  message.reply({ embeds: [successEmbed(`**${target.user.tag}**'s timeout has been removed.`)] });
}

// ---------- nickname ----------

async function handleNickname(message, args) {
  if (!message.member.permissions.has(PermissionsBitField.Flags.ManageNicknames)) {
    return message.reply({ embeds: [errorEmbed("You don't have permission to change nicknames.")] });
  }

  const target = await resolveMember(message, args[0]);
  if (!target) {
    return message.reply({ embeds: [errorEmbed('Usage: `.nickname @user <new nickname>`')] });
  }

  const newNick = args.slice(1).join(' ');
  if (!newNick) {
    return message.reply({ embeds: [errorEmbed('Please provide a new nickname. Usage: `.nickname @user <new nickname>`')] });
  }
  if (newNick.length > 32) {
    return message.reply({ embeds: [errorEmbed('Nicknames must be 32 characters or fewer.')] });
  }
  if (!target.manageable) {
    return message.reply({ embeds: [errorEmbed("I can't change this user's nickname (their role may be higher than mine).")] });
  }

  const oldNick = target.displayName;
  await target.setNickname(newNick, `Changed by ${message.author.tag}`);
  message.reply({ embeds: [successEmbed(`Changed **${oldNick}**'s nickname to **${newNick}**.`)] });
}

// ---------- role ----------

async function handleRole(message, args) {
  if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
    return message.reply({ embeds: [errorEmbed("You don't have permission to manage roles.")] });
  }

  const sub = args[0]?.toLowerCase();
  if (sub !== 'add' && sub !== 'remove') {
    return message.reply({ embeds: [errorEmbed('Usage: `.role add @user <role name>` or `.role remove @user <role name>`')] });
  }

  const target = await resolveMember(message, args[1]);
  if (!target) {
    return message.reply({ embeds: [errorEmbed('Please mention a valid user or provide their ID.')] });
  }

  const roleName = args.slice(2).join(' ');
  if (!roleName) {
    return message.reply({ embeds: [errorEmbed('Please provide a role name.')] });
  }

  const role = message.guild.roles.cache.find((r) => r.name.toLowerCase() === roleName.toLowerCase());
  if (!role) {
    return message.reply({ embeds: [errorEmbed(`Couldn't find a role named "${roleName}".`)] });
  }
  if (role.position >= message.guild.members.me.roles.highest.position) {
    return message.reply({ embeds: [errorEmbed("I can't manage this role (it's higher than or equal to my highest role).")] });
  }

  if (sub === 'add') {
    if (target.roles.cache.has(role.id)) {
      return message.reply({ embeds: [errorEmbed(`**${target.user.tag}** already has the **${role.name}** role.`)] });
    }
    await target.roles.add(role, `Added by ${message.author.tag}`);
    message.reply({ embeds: [successEmbed(`Added **${role.name}** to **${target.user.tag}**.`)] });
  } else {
    if (!target.roles.cache.has(role.id)) {
      return message.reply({ embeds: [errorEmbed(`**${target.user.tag}** doesn't have the **${role.name}** role.`)] });
    }
    await target.roles.remove(role, `Removed by ${message.author.tag}`);
    message.reply({ embeds: [successEmbed(`Removed **${role.name}** from **${target.user.tag}**.`)] });
  }
}

// ---------- help ----------

async function handleHelp(message) {
  const modEmbed = new EmbedBuilder()
    .setColor('Blurple')
    .setTitle('Moderation Commands')
    .setDescription(
      [
        `\`${PREFIX}ban @user [reason]\` — Ban a member`,
        `\`${PREFIX}kick @user [reason]\` — Kick a member`,
        `\`${PREFIX}mute @user [reason]\` — Mute a member (indefinite, role-based)`,
        `\`${PREFIX}unmute @user\` — Unmute a member`,
        `\`${PREFIX}timeout @user <duration> [reason]\` — Timeout a member (e.g. 10m, 2h, 1d)`,
        `\`${PREFIX}untimeout @user\` — Remove a member's timeout`,
        `\`${PREFIX}nickname @user <new nickname>\` — Change a member's nickname`,
        `\`${PREFIX}role add @user <role name>\` — Add a role to a member`,
        `\`${PREFIX}role remove @user <role name>\` — Remove a role from a member`,
      ].join('\n')
    );

  const econEmbed = new EmbedBuilder()
    .setColor('Gold')
    .setTitle('Economy & Games')
    .setDescription(
      [
        `Everyone starts with **$10,000**. Balances are per-server.`,
        `\`${PREFIX}balance [@user]\` — Check a balance`,
        `\`${PREFIX}work\` — Earn money (30 min cooldown)`,
        `\`${PREFIX}slots <bet>\` — Slot machine`,
        `\`${PREFIX}flip <bet> <heads|tails>\` — Coinflip`,
        `\`${PREFIX}roulette <bet> <red|black|green|0-36>\` — Roulette`,
        `\`${PREFIX}chickenfight @user <bet>\` — Challenge someone to a bet (they \`${PREFIX}accept\`/\`${PREFIX}decline\`)`,
        `\`${PREFIX}rob @user\` — High risk/reward theft attempt (1h cooldown)`,
        `\`${PREFIX}steal @user\` — Smaller, more reliable theft (20 min cooldown)`,
        `Bets accept \`all\`/\`max\`, or shorthand like \`5k\` for $5,000.`,
      ].join('\n')
    );

  message.reply({ embeds: [modEmbed, econEmbed] });
}

// ---------- terminal input ----------

rl.on('line', async (line) => {
  const input = line.trim();
  if (!input) {
    rl.prompt();
    return;
  }

  if (input.startsWith('/')) {
    await handleTerminalCommand(input);
  } else if (!activeChannel) {
    terminalLog('No active channel set. Use /channels to list channels, then /channel <id> to pick one.');
  } else {
    try {
      await activeChannel.send(input);
      terminalLog(`[sent -> #${activeChannel.name}] ${input}`);
    } catch (err) {
      terminalLog(`Failed to send: ${err.message}`);
    }
  }
  rl.prompt();
});

async function handleTerminalCommand(input) {
  const [cmd, ...rest] = input.slice(1).trim().split(/\s+/);

  switch ((cmd || '').toLowerCase()) {
    case 'help':
      terminalLog(
        [
          '',
          'Terminal commands:',
          '  /guilds               list servers the bot is in',
          '  /guild <id|name>      set the active server (scopes /channels and /channel)',
          '  /channels [guild]     list text channels (active guild by default)',
          '  /channel <id|name>    set the active channel to send/receive from',
          '  /current              show the active server + channel',
          '  /quit or /exit        shut the bot down',
          '  anything else         sent as a message to the active channel',
        ].join('\n')
      );
      break;

    case 'guilds':
      terminalLog(
        client.guilds.cache.map((g) => `${g.name} (${g.id})${activeGuild?.id === g.id ? '  <- active' : ''}`).join('\n') ||
          'Not in any guilds.'
      );
      break;

    case 'guild':
    case 'server': {
      const query = rest.join(' ');
      if (!query) {
        terminalLog('Usage: /guild <id or name>');
        break;
      }
      const guild = findGuild(query);
      if (!guild) {
        terminalLog(`No server matching "${query}". Try /guilds to see options.`);
        break;
      }
      activeGuild = guild;
      // Drop the active channel if it belonged to a different server
      if (activeChannel && activeChannel.guild.id !== guild.id) activeChannel = null;
      terminalLog(`Active server set to ${guild.name}. Use /channels to see its channels.`);
      break;
    }

    case 'channels': {
      const query = rest.join(' ');
      const guild = query ? findGuild(query) : activeGuild || client.guilds.cache.first();
      if (!guild) {
        terminalLog('Server not found.');
        break;
      }
      const list = guild.channels.cache
        .filter((c) => c.isTextBased() && !c.isThread())
        .map((c) => `#${c.name} (${c.id})`)
        .join('\n');
      terminalLog(`Channels in ${guild.name}:\n${list || 'none'}`);
      break;
    }

    case 'channel': {
      const idOrName = rest.join(' ');
      if (!idOrName) {
        terminalLog('Usage: /channel <id or name>');
        break;
      }

      // ID match is unambiguous regardless of server
      let channel = client.channels.cache.get(idOrName);

      if (!channel) {
        // Name match: search the active server first to avoid cross-server collisions
        const scope = activeGuild ? activeGuild.channels.cache : client.channels.cache;
        let matches = scope.filter(
          (c) => c.isTextBased && c.isTextBased() && c.name && c.name.toLowerCase() === idOrName.toLowerCase()
        );

        // Nothing in the active server (or no active server set) - search everywhere
        if (matches.size === 0 && activeGuild) {
          matches = client.channels.cache.filter(
            (c) => c.isTextBased && c.isTextBased() && c.name && c.name.toLowerCase() === idOrName.toLowerCase()
          );
        }

        if (matches.size > 1) {
          const list = matches.map((c) => `#${c.name} in ${c.guild.name} (${c.id})`).join('\n');
          terminalLog(`Multiple channels named "${idOrName}":\n${list}\nUse the ID to pick one, or /guild <name> first to narrow it down.`);
          break;
        }
        channel = matches.first();
      }

      if (!channel || !channel.isTextBased()) {
        terminalLog('Channel not found. Try /channels to see available channels.');
        break;
      }
      activeChannel = channel;
      activeGuild = channel.guild;
      terminalLog(`Active channel set to #${channel.name} in ${channel.guild.name}`);
      break;
    }

    case 'current':
      if (activeChannel) {
        terminalLog(`Active: #${activeChannel.name} in ${activeChannel.guild.name}`);
      } else if (activeGuild) {
        terminalLog(`Active server: ${activeGuild.name} (no channel selected — use /channel <name>)`);
      } else {
        terminalLog('Nothing active yet. Use /guilds and /guild <name> to get started.');
      }
      break;

    case 'quit':
    case 'exit':
      terminalLog('Shutting down...');
      rl.close();
      client.destroy();
      process.exit(0);
      break;

    default:
      terminalLog(`Unknown command: /${cmd}. Type /help for a list.`);
  }
}

function findGuild(query) {
  return (
    client.guilds.cache.get(query) ||
    client.guilds.cache.find((g) => g.name.toLowerCase().includes(query.toLowerCase()))
  );
}

client.login(process.env.TOKEN);