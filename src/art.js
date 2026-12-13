'use strict';
/* TIDELINE art: chunky procedural harbour shapes, no image assets.
   Everything is drawn fat and high-contrast so it reads at thumbnail size. */

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function label(g, text, x, y, size, colour, align, weight) {
  g.font = (weight || 800) + ' ' + size + 'px Verdana, Geneva, sans-serif';
  g.textAlign = align || 'left';
  g.textBaseline = 'middle';
  g.fillStyle = colour;
  g.fillText(text, x, y);
}

function outlined(g, text, x, y, size, fill, align) {
  g.font = '900 ' + size + 'px Verdana, Geneva, sans-serif';
  g.textAlign = align || 'center';
  g.textBaseline = 'middle';
  g.lineWidth = Math.max(4, size / 6);
  g.strokeStyle = 'rgba(4,26,34,0.9)';
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
}

/* One fat fish, facing +x when dir=1. Species colour, belly, stripes,
   a crown for abyssal fish and a lantern bulb for the angler. */
function drawFish(g, sp, x, y, dir, t, scale, ghost) {
  const s = (scale || 1) * sp.size / 60;
  const wob = Math.sin(t * 6 + x * 0.05) * 0.08;
  g.save();
  g.translate(x, y);
  g.scale(dir * s, s);
  g.rotate(wob * dir);
  if (ghost) g.globalAlpha = 0.35;
  // tail
  g.fillStyle = sp.body;
  g.beginPath();
  g.moveTo(-26, 0); g.lineTo(-44, -17); g.lineTo(-40, 0); g.lineTo(-44, 17);
  g.closePath(); g.fill();
  // body
  g.beginPath();
  g.ellipse(0, 0, 34, 19, 0, 0, Math.PI * 2);
  g.fillStyle = sp.body; g.fill();
  g.lineWidth = 3; g.strokeStyle = 'rgba(4,26,34,0.55)'; g.stroke();
  // belly
  g.beginPath();
  g.ellipse(4, 8, 26, 10, 0, 0, Math.PI);
  g.fillStyle = sp.belly; g.fill();
  // stripes
  g.save();
  g.beginPath(); g.ellipse(0, 0, 34, 19, 0, 0, Math.PI * 2); g.clip();
  g.fillStyle = 'rgba(4,26,34,0.28)';
  for (const sx of [-14, -2, 10]) g.fillRect(sx, -20, 6, 40);
  g.restore();
  // fin
  g.beginPath();
  g.moveTo(-6, -14); g.lineTo(6, -28); g.lineTo(14, -13);
  g.closePath();
  g.fillStyle = sp.belly; g.fill();
  // eye + mouth
  g.beginPath(); g.arc(20, -5, 6, 0, Math.PI * 2);
  g.fillStyle = '#ffffff'; g.fill();
  g.beginPath(); g.arc(22, -5, 3.2, 0, Math.PI * 2);
  g.fillStyle = '#10222b'; g.fill();
  g.beginPath(); g.arc(31, 5, 4, 0.4, 2.4);
  g.lineWidth = 2.5; g.strokeStyle = '#10222b'; g.stroke();
  if (sp.rarity === 'abyssal') {
    // gold crown: the abyss pays, and the screenshot must say so
    g.fillStyle = '#ffd94d';
    g.beginPath();
    g.moveTo(2, -22); g.lineTo(6, -34); g.lineTo(12, -24);
    g.lineTo(18, -36); g.lineTo(22, -22);
    g.closePath(); g.fill();
    g.lineWidth = 2; g.strokeStyle = '#8a6a00'; g.stroke();
  }
  if (sp.name.indexOf('Angler') >= 0) {
    g.strokeStyle = '#10222b'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(14, -16); g.quadraticCurveTo(30, -34, 40, -26); g.stroke();
    g.beginPath(); g.arc(41, -25, 6, 0, Math.PI * 2);
    g.fillStyle = '#ffe98c'; g.fill();
  }
  g.restore();
}

/* The angler on the dock: yellow sou'wester, teal coat, rod to the tip. */
function drawAngler(g, x, y, t, rodTip, straining) {
  const bob = Math.sin(t * 2.2) * 2;
  const lean = straining ? -8 : 0;
  g.save();
  g.translate(x + lean, y + bob);
  // legs + boots
  g.fillStyle = '#274b5e';
  g.fillRect(-13, -46, 11, 44); g.fillRect(4, -46, 11, 44);
  g.fillStyle = '#17262e';
  g.fillRect(-16, -6, 17, 7); g.fillRect(2, -6, 17, 7);
  // coat
  g.beginPath();
  g.moveTo(-20, -46); g.lineTo(-15, -104); g.quadraticCurveTo(0, -114, 15, -104);
  g.lineTo(21, -46); g.closePath();
  g.fillStyle = '#0e7c86'; g.fill();
  g.lineWidth = 3; g.strokeStyle = 'rgba(4,26,34,0.6)'; g.stroke();
  g.fillStyle = '#ffd94d'; g.fillRect(-3, -102, 6, 52);
  // head + sou'wester
  g.beginPath(); g.arc(2, -122, 16, 0, Math.PI * 2);
  g.fillStyle = '#f2c49b'; g.fill();
  g.beginPath(); g.ellipse(0, -134, 26, 8, -0.12, 0, Math.PI * 2);
  g.fillStyle = '#ffd94d'; g.fill();
  g.beginPath(); g.arc(0, -136, 16, Math.PI, 0);
  g.fillStyle = '#ffd94d'; g.fill();
  g.beginPath(); g.arc(9, -122, 2.6, 0, Math.PI * 2);
  g.fillStyle = '#10222b'; g.fill();
  // beard
  g.beginPath(); g.ellipse(8, -108, 9, 11, 0.2, 0, Math.PI * 2);
  g.fillStyle = '#e8e2d5'; g.fill();
  // arms to the rod grip
  g.strokeStyle = '#0b5f68'; g.lineWidth = 11; g.lineCap = 'round';
  g.beginPath(); g.moveTo(10, -96); g.lineTo(38, -78); g.stroke();
  g.beginPath(); g.moveTo(6, -84); g.lineTo(30, -66); g.stroke();
  g.restore();
  // rod: grip at hands, bent toward the tip
  const gripX = x + lean + 36, gripY = y + bob - 76;
  g.strokeStyle = '#5e3d1e'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(gripX - 16, gripY + 12);
  g.quadraticCurveTo((gripX + rodTip.x) / 2, Math.min(gripY, rodTip.y) - 46,
                     rodTip.x, rodTip.y);
  g.stroke();
  g.beginPath(); g.arc(gripX, gripY + 4, 8, 0, Math.PI * 2);
  g.fillStyle = '#c94f4f'; g.fill();
  g.lineWidth = 2.5; g.strokeStyle = '#10222b'; g.stroke();
  return { gripX, gripY };
}

function drawDock(g, x, y, w, t) {
  // posts
  g.fillStyle = '#4a3220';
  for (let px = x + 8; px < x + w; px += 46) g.fillRect(px, y, 13, 720 - y);
  // planks
  for (let px = x; px < x + w; px += 34) {
    g.fillStyle = (px / 34) % 2 ? '#7a5636' : '#8a643f';
    g.fillRect(px, y - 14, 32, 16);
  }
  g.fillStyle = '#5e4228'; g.fillRect(x, y + 2, w, 8);
  // lantern post with amber glow
  const lx = x + 26, ly = y - 150;
  g.fillStyle = '#3a2a1a'; g.fillRect(lx - 4, ly, 8, 140);
  const glow = g.createRadialGradient(lx, ly - 8, 4, lx, ly - 8, 95);
  glow.addColorStop(0, 'rgba(255,201,77,0.55)');
  glow.addColorStop(1, 'rgba(255,201,77,0)');
  g.fillStyle = glow;
  g.beginPath(); g.arc(lx, ly - 8, 95, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#17262e'; rr(g, lx - 13, ly - 26, 26, 34, 5); g.fill();
  g.fillStyle = '#ffd94d'; rr(g, lx - 8, ly - 21, 16, 24, 4); g.fill();
  // crate + bucket of the day's catch
  g.fillStyle = '#8a643f'; g.fillRect(x + w - 74, y - 52, 52, 38);
  g.strokeStyle = '#5e4228'; g.lineWidth = 3;
  g.strokeRect(x + w - 74, y - 52, 52, 38);
  g.beginPath();
  g.moveTo(x + w - 74, y - 52); g.lineTo(x + w - 22, y - 14);
  g.moveTo(x + w - 22, y - 52); g.lineTo(x + w - 74, y - 14);
  g.stroke();
  g.fillStyle = '#9fb6c3';
  g.beginPath();
  g.moveTo(x + 52, y - 40); g.lineTo(x + 88, y - 40);
  g.lineTo(x + 83, y - 14); g.lineTo(x + 57, y - 14);
  g.closePath(); g.fill();
  g.fillStyle = '#3fa7a0'; g.fillRect(x + 55, y - 44, 30, 6);
}

function drawSplash(g, x, y, r, alpha) {
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = '#eafffa'; g.lineWidth = 4;
  g.beginPath(); g.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.ellipse(x, y, r * 0.6, r * 0.2, 0, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#eafffa';
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * (0.15 + i * 0.12);
    g.beginPath();
    g.arc(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.55, 3.4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
