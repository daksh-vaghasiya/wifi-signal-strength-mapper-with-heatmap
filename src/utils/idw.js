// util math for inverse distance weighting

export function generateHeatmapData(width, height, points, power = 2) {
  // points: [{x, y, value}]
  if (points.length === 0) return new Uint8ClampedArray(width * height * 4);
  
  const data = new Uint8ClampedArray(width * height * 4);
  
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      let num = 0;
      let den = 0;
      let exact = false;
      let exactVal = 0;
      
      for (const pt of points) {
        const d2 = (px - pt.x) ** 2 + (py - pt.y) ** 2;
        if (d2 === 0) {
          exact = true;
          exactVal = pt.value;
          break;
        }
        
        let w = 1.0;
        if (power === 2) {
           w = 1.0 / d2;
        } else {
           w = 1.0 / Math.pow(Math.sqrt(d2), power);
        }
        
        num += w * pt.value;
        den += w;
      }
      const val = exact ? exactVal : num / den;
      
      // Map percentage to color: 0% (Red, weak) to 100% (Green, strong)
      const normalized = Math.max(0, Math.min(1, val / 100));
      
      // HSL color, from red (0) to green (120)
      const hue = normalized * 120;
      const [r, g, b] = hslToRgb(hue / 360, 1, 0.5);
      
      const idx = (py * width + px) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      
      // Calculate alpha based on distance to nearest point
      let minDist2 = Infinity;
      for (const pt of points) {
        const d2 = (px - pt.x) ** 2 + (py - pt.y) ** 2;
        if (d2 < minDist2) minDist2 = d2;
      }
      const dist = Math.sqrt(minDist2);
      
      // Keep solid alpha within 200px, fade out up to 800px to merge the map area
      let alpha = 200; // max opacity
      const maxDist = 800;
      const solidDist = 200;
      
      if (dist > maxDist) {
        alpha = 0;
      } else if (dist > solidDist) {
        alpha = 200 * (1 - (dist - solidDist) / (maxDist - solidDist));
      }
      
      data[idx + 3] = alpha;
    }
  }
  
  return data;
}

function hslToRgb(h, s, l) {
  let r, g, b;

  if (s === 0) {
    r = g = b = l; // achromatic
  } else {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }

  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}
