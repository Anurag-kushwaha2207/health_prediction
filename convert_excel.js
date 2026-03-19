const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

const INPUT_FILE = path.join('C:\\', 'Users', 'Anurag kushwaha', 'Downloads', 'FINAL_DATABASE_MEDIBELL.xlsx');
const OUTPUT_DIR = path.join(__dirname, 'public', 'data');

// Create output dir
if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const wb = XLSX.readFile(INPUT_FILE);
let summary = [];

wb.SheetNames.forEach(sheetName => {
  const ws = wb.Sheets[sheetName];
  const rawData = XLSX.utils.sheet_to_json(ws, { defval: null });

  // Clean column names: remove "Column1." prefix if present
  const cleanedData = rawData.map(row => {
    const cleaned = {};
    Object.keys(row).forEach(key => {
      let cleanKey = key.replace(/^Column1\./i, '').trim();
      cleaned[cleanKey] = row[key];
    });
    return cleaned;
  });

  // Determine output filename
  let fileName;
  if (sheetName.toLowerCase().includes('raw') || sheetName.toLowerCase().includes('medibell')) {
    fileName = 'medibell_survey.json';
  } else if (sheetName.toLowerCase().includes('track') || sheetName.toLowerCase().includes('health')) {
    fileName = 'medibell_tracking.json';
  } else {
    fileName = `sheet_${sheetName.replace(/\s+/g, '_').toLowerCase()}.json`;
  }

  const outPath = path.join(OUTPUT_DIR, fileName);
  fs.writeFileSync(outPath, JSON.stringify(cleanedData, null, 2));

  summary.push({ sheet: sheetName, rows: cleanedData.length, file: fileName, columns: Object.keys(cleanedData[0] || {}) });
  console.log(`✅ Converted: ${sheetName} -> ${fileName} (${cleanedData.length} rows)`);
});

// Write summary
const summaryPath = path.join(OUTPUT_DIR, 'data_summary.json');
fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));

console.log('\n=== SUMMARY ===');
summary.forEach(s => {
  console.log(`\nSheet: ${s.sheet}`);
  console.log(`  File: ${s.file}`);
  console.log(`  Rows: ${s.rows}`);
  console.log(`  Columns (${s.columns.length}): ${s.columns.join(', ')}`);
});
console.log('\nAll files saved to: ' + OUTPUT_DIR);
