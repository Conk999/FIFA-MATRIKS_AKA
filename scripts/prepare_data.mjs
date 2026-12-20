import fs from 'fs';
import path from 'path';

const csvPath = path.resolve('data/FIFA23_official_data.csv');
const raw = fs.readFileSync(csvPath, 'utf8');

function parseCSV(str) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (inQuotes) {
      if (c === '"' && str[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        field += c;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
      } else if (c === ',') {
        row.push(field);
        field = '';
      } else if (c === '\n') {
        row.push(field.replace(/\r$/, ''));
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += c;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.replace(/\r$/, ''));
    rows.push(row);
  }
  return rows;
}

const rows = parseCSV(raw);
const header = rows[0];
const idx = {
  name: header.indexOf('Name'),
  age: header.indexOf('Age'),
  nationality: header.indexOf('Nationality'),
  overall: header.indexOf('Overall'),
  potential: header.indexOf('Potential'),
  club: header.indexOf('Club'),
  special: header.indexOf('Special'),
  reputation: header.indexOf('International Reputation'),
  skill: header.indexOf('Skill Moves'),
  bestOverall: header.indexOf('Best Overall Rating'),
};

const clubsMap = new Map();
let validPlayers = 0;

for (let i = 1; i < rows.length; i++) {
  const r = rows[i];
  if (!r || r.length < header.length) continue;
  const club = (r[idx.club] || '').trim();
  const overall = parseFloat(r[idx.overall]);
  const potential = parseFloat(r[idx.potential]);
  const special = parseFloat(r[idx.special]);
  const rep = parseFloat(r[idx.reputation]);
  const age = parseFloat(r[idx.age]);

  if (!club || club.toLowerCase() === 'nan' || Number.isNaN(overall)) continue;
  validPlayers++;

  if (!clubsMap.has(club)) {
    clubsMap.set(club, {
      name: club,
      players: [],
      overallSum: 0,
      potentialSum: 0,
      specialSum: 0,
      repSum: 0,
      ageSum: 0,
    });
  }
  const c = clubsMap.get(club);
  c.players.push({
    name: r[idx.name],
    overall,
    potential: Number.isNaN(potential) ? overall : potential,
    special: Number.isNaN(special) ? 1500 : special,
  });
  c.overallSum += overall;
  c.potentialSum += Number.isNaN(potential) ? overall : potential;
  c.specialSum += Number.isNaN(special) ? 1500 : special;
  c.repSum += Number.isNaN(rep) ? 1 : rep;
  c.ageSum += Number.isNaN(age) ? 25 : age;
}

const clubs = [...clubsMap.values()]
  .filter((c) => c.players.length >= 11)
  .map((c) => {
    c.players.sort((a, b) => b.overall - a.overall);
    const count = c.players.length;
    const top11 = c.players.slice(0, 11);
    const top11Overall = top11.reduce((s, p) => s + p.overall, 0) / 11;
    const top11Potential = top11.reduce((s, p) => s + p.potential, 0) / 11;
    const top11Special = top11.reduce((s, p) => s + p.special, 0) / 11;
    const avgOverall = c.overallSum / count;
    const avgPotential = c.potentialSum / count;
    const avgSpecial = c.specialSum / count;
    // Composite Team Strength Index (0 - 100 scale):
    // 55% Starting XI Overall + 20% Squad Avg Overall + 15% Starting XI Potential + 10% Normalized Special
    const strength =
      0.55 * top11Overall +
      0.20 * avgOverall +
      0.15 * top11Potential +
      0.10 * ((top11Special / 2400) * 100);

    return {
      name: c.name,
      playerCount: count,
      top11Overall: +top11Overall.toFixed(2),
      avgOverall: +avgOverall.toFixed(2),
      avgPotential: +avgPotential.toFixed(2),
      avgSpecial: +avgSpecial.toFixed(1),
      strength: +strength.toFixed(3),
      starPlayer: c.players[0].name,
      starOverall: c.players[0].overall,
    };
  })
  .sort((a, b) => b.strength - a.strength);

fs.mkdirSync('app', { recursive: true });
fs.mkdirSync('results', { recursive: true });

const summary = {
  source: 'FIFA23_official_data.csv (Kaggle: bryanb/fifa-player-stats-database)',
  totalRows: rows.length - 1,
  validPlayersWithClub: validPlayers,
  totalUniqueClubs: clubsMap.size,
  eligibleClubsMin11Players: clubs.length,
  top15Clubs: clubs.slice(0, 15),
};

fs.writeFileSync('results/dataset_summary.json', JSON.stringify(summary, null, 2), 'utf8');
fs.writeFileSync('results/teams.json', JSON.stringify(clubs, null, 2), 'utf8');

// Data bawaan ini dibaca oleh browser dan skrip Node.js.
const metadata = {
  source: summary.source,
  totalRows: summary.totalRows,
  validPlayersWithClub: summary.validPlayersWithClub,
  eligibleClubsMin11Players: summary.eligibleClubsMin11Players,
};
const jsContent = `// Data klub hasil olahan FIFA Player Stats Database.
(function () {
  const metadata = ${JSON.stringify(metadata)};
  const teams = ${JSON.stringify(clubs)};
  if (typeof module === 'object' && module.exports) {
    module.exports = { metadata, teams };
  } else {
    globalThis.FIFA_TEAMS_META = metadata;
    globalThis.FIFA_TEAMS = teams;
  }
})();
`;
fs.writeFileSync('app/teams-data.js', jsContent, 'utf8');

console.log('Dataset Summary:');
console.log(JSON.stringify(summary, null, 2));
