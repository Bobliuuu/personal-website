// Before the instrument is built, the cable is already being laid.
import { JERRY, ZHU } from './script.js';
const svg = (P, ox, col) => { let d = ''; for (let i = 0; i < P.length - 1; i++) { const g = k => P[Math.max(0, Math.min(P.length - 1, k))], [a, b, c, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)], f = p => `${(p[0] + ox).toFixed(3)} ${(-p[1]).toFixed(3)}`; if (!i) d = 'M' + f(b); d += `C${f([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6])} ${f([c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6])} ${f(c)}`; } return `<path d="${d}" pathLength="1" stroke="${col}"/>`; };
document.getElementById('open').innerHTML = `<svg viewBox="-1.6 -2.6 12.4 4.4" aria-hidden="true">${svg(JERRY, 0, '#d8472b')}${svg(ZHU, 6.2, '#2850a8')}</svg><span>finding a longer cable</span>`;
