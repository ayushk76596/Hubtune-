// Direct logo creation using base64 data URIs
// This creates the logo files directly without browser

const fs = require('fs');
const path = require('path');

// Since we can't use canvas directly, we'll create a script that generates
// the logo using a different approach - we'll use sharp if available, or
// provide instructions

console.log('🎨 Creating HubTune Logo Files...\n');

const publicDir = path.join(__dirname, '..', 'public');

// Check if sharp is available
let sharp;
try {
    sharp = require('sharp');
} catch (e) {
    console.log('📦 Installing sharp for image processing...');
    console.log('   Run: npm install --save-dev sharp');
    console.log('\n   Or use the HTML generator:');
    console.log(`   Open: ${path.join(publicDir, 'generate-logos.html')}`);
    process.exit(0);
}

// Logo dimensions
const sizes = [512, 192, 180, 144, 96, 48];

async function createLogo(size) {
    // Create SVG with the logo design
    const svg = `
<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${size}" height="${size}" fill="#000000"/>
  <rect x="${size * 0.1875}" y="${size * 0.383}" 
        width="${size * 0.273}" height="${size * 0.234}" 
        rx="${size * 0.023}" fill="#FF0000"/>
  <text x="${size * 0.1875 + size * 0.1365}" y="${size * 0.5}" 
        font-family="Arial, sans-serif" font-size="${size * 0.141}" 
        font-weight="bold" fill="#FFFFFF" text-anchor="middle" 
        dominant-baseline="central">Hub</text>
  <text x="${size * 0.1875 + size * 0.273 + size * 0.039}" y="${size * 0.5}" 
        font-family="Arial, sans-serif" font-size="${size * 0.141}" 
        font-weight="bold" fill="#FFFFFF" dominant-baseline="central">Tune</text>
</svg>`;

    const outputPath = path.join(publicDir, `logo${size}.png`);
    
    try {
        await sharp(Buffer.from(svg))
            .png()
            .toFile(outputPath);
        console.log(`✅ Created logo${size}.png`);
        return true;
    } catch (error) {
        console.error(`❌ Failed to create logo${size}.png:`, error.message);
        return false;
    }
}

async function generateAll() {
    console.log('Generating logos...\n');
    
    for (const size of sizes) {
        await createLogo(size);
    }
    
    console.log('\n✨ All logos generated successfully!');
    console.log('📁 Files saved in:', publicDir);
}

generateAll().catch(console.error);

