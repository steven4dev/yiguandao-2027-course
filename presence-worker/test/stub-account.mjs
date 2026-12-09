// 假的帳號伺服器（只給本機測試用）：憑證以 tok-good- 開頭就算有效
import http from 'http';
http.createServer((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => { let t = ''; try { t = JSON.parse(b).t; } catch (e) {} if (/^tok-good-/.test(t)) { r.writeHead(200, { 'Content-Type': 'application/json' }); r.end(JSON.stringify({ who: 'W' + t })); } else { r.writeHead(401); r.end('{}'); } }); }).listen(8799, () => console.log('stub on 8799'));
