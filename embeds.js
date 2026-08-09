const { EmbedBuilder } = require('discord.js');

function errorEmbed(desc) {
  return new EmbedBuilder().setColor('Red').setDescription(`❌ ${desc}`);
}

function successEmbed(desc) {
  return new EmbedBuilder().setColor('Green').setDescription(`✅ ${desc}`);
}

function infoEmbed(desc) {
  return new EmbedBuilder().setColor('Blurple').setDescription(desc);
}

module.exports = { errorEmbed, successEmbed, infoEmbed };