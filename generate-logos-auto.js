// Auto-generate HubTune logo PNG files
// This script uses the HTML generator to create logos

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🎨 HubTune Logo Generator');
console.log('========================\n');

const publicDir = path.join(__dirname, '..', 'public');
const htmlFile = path.join(publicDir, 'generate-logos.html');

if (!fs.existsSync(htmlFile)) {
    console.error('❌ generate-logos.html not found!');
    process.exit(1);
}

console.log('📝 Instructions:');
console.log('1. Open this file in your browser:');
console.log(`   file:///${htmlFile.replace(/\\/g, '/')}`);
console.log('\n2. Click "Generate All Sizes" button');
console.log('3. All logo files will be downloaded automatically');
console.log('4. Move the downloaded files to the public folder:');
console.log('   - logo512.png → public/logo512.png');
console.log('   - logo192.png → public/logo192.png');
console.log('\n✨ Alternative: Open the HTML file and it will auto-generate!');
console.log('\n💡 Tip: The HTML file can be opened directly in any browser.');

// Try to open the file automatically
const platform = process.platform;
let command;

if (platform === 'win32') {
    command = `start "" "${htmlFile}"`;
} else if (platform === 'darwin') {
    command = `open "${htmlFile}"`;
} else {
    command = `xdg-open "${htmlFile}"`;
}

try {
    console.log('\n🚀 Opening logo generator in browser...');
    execSync(command, { stdio: 'ignore' });
    console.log('✅ Browser opened! Generate logos and move them to public folder.');
} catch (error) {
    console.log('\n⚠️  Could not open browser automatically.');
    console.log(`   Please manually open: ${htmlFile}`);
}

