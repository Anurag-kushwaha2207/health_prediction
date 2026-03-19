const path = require('path');
const fs = require('fs');

const filePath = path.join('C:\\Users\\Anurag kushwaha\\Downloads\\FINAL_DATABASE_MEDIBELL.xlsx');
const outFile = path.join(__dirname, 'data_analysis_output.txt');

let output = '';
const log = (msg) => { output += msg + '\n'; };

if (!fs.existsSync(filePath)) {
    log('FILE NOT FOUND at: ' + filePath);
    fs.writeFileSync(outFile, output);
    process.exit(1);
}

const stats = fs.statSync(filePath);
log('File found! Size: ' + (stats.size / 1024).toFixed(1) + ' KB');

let XLSX;
try {
    XLSX = require('xlsx');
} catch (e) {
    const { execSync } = require('child_process');
    execSync('npm install xlsx --save', { cwd: __dirname, stdio: 'inherit' });
    XLSX = require('xlsx');
}

const workbook = XLSX.readFile(filePath);
log('Sheets: ' + workbook.SheetNames.join(', '));

workbook.SheetNames.forEach(sheetName => {
    log('\n========================================');
    log('SHEET: ' + sheetName);
    log('========================================');
    
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });
    
    log('Total rows: ' + data.length);
    if (data.length === 0) { log('EMPTY SHEET'); return; }
    
    const headers = data[0] || [];
    log('Total columns: ' + headers.length);
    
    log('\n--- COLUMN HEADERS ---');
    headers.forEach((h, i) => log('  Col ' + (i+1) + ': ' + h));
    
    log('\n--- FIRST 5 DATA ROWS ---');
    for (let r = 1; r <= Math.min(5, data.length - 1); r++) {
        log('\nRow ' + r + ':');
        headers.forEach((h, i) => log('  ' + h + ': ' + (data[r] ? data[r][i] : 'N/A')));
    }
    
    log('\n--- LAST 2 ROWS ---');
    for (let r = Math.max(1, data.length - 2); r < data.length; r++) {
        log('\nRow ' + r + ':');
        headers.forEach((h, i) => log('  ' + h + ': ' + (data[r] ? data[r][i] : 'N/A')));
    }
    
    log('\n--- DATA STATS PER COLUMN ---');
    headers.forEach((h, colIdx) => {
        const vals = [];
        for (let r = 1; r < data.length; r++) {
            const v = data[r] ? data[r][colIdx] : undefined;
            if (v !== undefined && v !== null && v !== '') {
                vals.push(String(v));
            }
        }
        const unique = [...new Set(vals)];
        log('\n' + h + ':');
        log('  Non-null: ' + vals.length + '/' + (data.length - 1));
        log('  Unique values: ' + unique.length);
        if (unique.length <= 25) {
            log('  All values: ' + unique.sort().join(', '));
        } else {
            log('  Sample (first 8): ' + unique.slice(0, 8).join(', '));
            const nums = vals.filter(v => !isNaN(Number(v))).map(Number);
            if (nums.length > vals.length * 0.5) {
                log('  Min: ' + Math.min(...nums) + ', Max: ' + Math.max(...nums) + ', Avg: ' + (nums.reduce((a,b) => a+b, 0) / nums.length).toFixed(1));
            }
        }
    });
});

fs.writeFileSync(outFile, output);
log('Analysis saved to: ' + outFile);
