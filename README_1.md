# Discord Mod Bot

A basic moderation bot using prefix commands (default `.`).

## Commands

| Command | Usage | Permission needed |
|---|---|---|
| Ban | `.ban @user [reason]` | Ban Members |
| Kick | `.kick @user [reason]` | Kick Members |
| Mute | `.mute @user [reason]` | Moderate Members |
| Unmute | `.unmute @user` | Moderate Members |
| Timeout | `.timeout @user <duration> [reason]` (e.g. `10m`, `2h`, `1d`) | Moderate Members |
| Untimeout | `.untimeout @user` | Moderate Members |
| Nickname | `.nickname @user <new nickname>` | Manage Nicknames |
| Role | `.role add @user <role name>` / `.role remove @user <role name>` | Manage Roles |
| Help | `.help` | none |

You can mention the user (`@user`) or paste their user ID for any command.

Note: `mute`/`unmute` create and use a "Muted" role (indefinite, until manually unmuted). `timeout`/`untimeout` use Discord's built-in timeout feature (auto-expires, max 28 days).

## Setup

1. **Install dependencies**
   ```
   npm install
   ```

2. **Enable privileged intents** — Go to the [Discord Developer Portal](https://discord.com/developers/applications) → your application → **Bot** tab, and turn ON:
   - `SERVER MEMBERS INTENT`
   - `MESSAGE CONTENT INTENT`

3. **Set your token** — Rename `.env.example` to `.env` and paste your bot token in:
   ```
   TOKEN=your_bot_token_here
   PREFIX=.
   ```

4. **Invite the bot to your server** with these permissions (OAuth2 → URL Generator → scope `bot`):
   - Ban Members
   - Kick Members
   - Moderate Members (needed for timeout + role management of the Muted role)
   - Manage Roles
   - Manage Nicknames
   - Send Messages, Read Message History, View Channels

   **Important:** the bot's role must be positioned **above** any role it needs to manage (including the Muted role and any roles you assign with `.role`), or those actions will fail.

5. **Run the bot**
   ```
   npm start
   ```

## Terminal control

Once the bot is running, your terminal doubles as a live chat client — **and this works fine across multiple servers at once.**

- **Every message sent in any channel, in any server** the bot can see is printed to the terminal as `[Guild #channel] User: message`, so you see everything in one stream regardless of which server it came from.
- **Anything you type** (that doesn't start with `/`) is sent to whichever channel is currently "active" — one channel at a time. Switch servers/channels with the commands below.

Terminal-only commands (all start with `/`):

| Command | What it does |
|---|---|
| `/help` | List terminal commands |
| `/guilds` | List servers the bot is in (marks which one is active) |
| `/guild <id or name>` | Set the active server — scopes `/channels` and narrows `/channel` name lookups to it |
| `/channels [guild]` | List text channels in the active server (or a named one) |
| `/channel <id or name>` | Set the active channel — this is where your typed messages go |
| `/current` | Show the active server + channel |
| `/quit` or `/exit` | Shut the bot down cleanly |

**If two servers both have a channel with the same name** (e.g. `#general`), `/channel general` searches the active server first. If it still finds more than one match, it lists them with IDs and guild names and asks you to either use the ID or run `/guild <name>` first to narrow it down.

**Getting started:** run `npm start`, then `/guilds` to see your servers, `/guild <name>` to pick one, `/channels` to see its channels, and `/channel <name>` to make it active. Set `TERMINAL_CHANNEL_ID` in `.env` if you always want the same channel active on startup.

## Economy & games

Every member starts with **$10,000**, tracked separately per server (so the same person has independent balances in different servers). Data is stored in `data/economy.json`, created automatically the first time the bot runs — back it up if you care about people's balances.

| Command | Usage | Notes |
|---|---|---|
| Balance | `.balance [@user]` | Check your balance, or someone else's |
| Work | `.work` | Earn a random amount ($20–$300 depending on the job). 30 min cooldown. |
| Slots | `.slots <bet>` | 3-reel slot machine, up to 20x on a jackpot |
| Coinflip | `.flip <bet> <heads\|tails>` | 50/50, double or nothing |
| Roulette | `.roulette <bet> <red\|black\|green\|0-36>` | Colors pay 2x (14x on green), exact numbers pay 35x |
| Chicken fight | `.chickenfight @user <bet>` | Challenges another member; they respond with `.accept` or `.decline`. Winner takes the pot. Expires after 60s. |
| Rob | `.rob @user` | High risk: 40% success stealing 10–30% of their balance; if caught, you pay a 10% fine. 1 hour cooldown. |
| Steal | `.steal @user` | Lower risk: 65% success for a smaller $50–$300 grab, no penalty on failure. 20 min cooldown. |

Bets accept `all` / `max` (your full balance), or shorthand like `5k` for $5,000. Minimum bet is $10.

## Notes / next steps

This is a minimal starting point — no database, so nothing (warnings, mute history, etc.) persists between restarts beyond what Discord itself stores (roles, timeouts, bans). Good next additions once you're comfortable: a warn command with a stored case log, slash commands, per-server configurable prefix, and a cooldown/anti-spam system.
