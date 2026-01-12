// Script to generate HubTune logo PNG files
// Run with: node scripts/generate-logos.js

const fs = require('fs');
const path = require('path');

// Create a simple HTML file that will generate the logos
const htmlContent = `<!DOCTYPE html>
<html>
<head>
    <title>HubTune Logo Generator</title>
    <style>
        body { background: #000; color: #fff; font-family: Arial; padding: 20px; }
        canvas { border: 2px solid #333; margin: 10px; }
        button { background: #ff0000; color: white; border: none; padding: 10px 20px; margin: 5px; cursor: pointer; }
    </style>
</head>
<body>
    <h1>HubTune Logo Generator</h1>
    <p>Open this file in a browser and click buttons to download logos.</p>
    <canvas id="canvas" width="512" height="512"></canvas>
    <div>
        <button onclick="generate(512)">512x512</button>
        <button onclick="generate(192)">192x192</button>
        <button onclick="generate(180)">180x180</button>
        <button onclick="generate(144)">144x144</button>
        <button onclick="generate(96)">96x96</button>
        <button onclick="generate(48)">48x48</button>
    </div>
    <script>
        function generate(size) {
            const canvas = document.getElementById('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = size;
            canvas.height = size;
            
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, size, size);
            
            const boxW = size * 0.273;
            const boxH = size * 0.234;
            const boxX = size * 0.1875;
            const boxY = size * 0.383;
            const radius = size * 0.023;
            
            ctx.fillStyle = '#FF0000';
            ctx.beginPath();
            ctx.moveTo(boxX + radius, boxY);
            ctx.lineTo(boxX + boxW - radius, boxY);
            ctx.quadraticCurveTo(boxX + boxW, boxY, boxX + boxW, boxY + radius);
            ctx.lineTo(boxX + boxW, boxY + boxH - radius);
            ctx.quadraticCurveTo(boxX + boxW, boxY + boxH, boxX + boxW - radius, boxY + boxH);
            ctx.lineTo(boxX + radius, boxY + boxH);
            ctx.quadraticCurveTo(boxX, boxY + boxH, boxX, boxY + boxH - radius);
            ctx.lineTo(boxX, boxY + radius);
            ctx.quadraticCurveTo(boxX, boxY, boxX + radius, boxY);
            ctx.closePath();
            ctx.fill();
            
            const fontSize = size * 0.141;
            ctx.font = 'bold ' + fontSize + 'px Arial, sans-serif';
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('Hub', boxX + boxW / 2, boxY + boxH / 2);
            
            ctx.textAlign = 'left';
            ctx.fillText('Tune', boxX + boxW + size * 0.039, boxY + boxH / 2);
            
            canvas.toBlob(function(blob) {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'logo' + size + '.png';
                a.click();
                URL.revokeObjectURL(url);
            });
        }
        window.onload = () => generate(512);
    </script>
</body>
</html>`;

const publicDir = path.join(__dirname, '..', 'public');
if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
}

fs.writeFileSync(path.join(publicDir, 'generate-logos.html'), htmlContent);
console.log('✅ Logo generator HTML created at public/generate-logos.html');
console.log('📝 Open this file in a browser to generate PNG logos');

