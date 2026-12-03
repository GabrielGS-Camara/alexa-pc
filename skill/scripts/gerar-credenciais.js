/** Gera lambda/credenciais.js com a chave do Firebase em base64, para colar no editor da Alexa sem o bloco PEM em texto puro. */
const fs = require('fs');
const path = require('path');

const origem = path.resolve(__dirname, '../lambda/serviceAccount.json');
const destino = path.resolve(__dirname, '../lambda/credenciais.js');
const chave = JSON.parse(fs.readFileSync(origem, 'utf8'));
if (!chave.private_key || !chave.client_email) throw new Error('serviceAccount.json não parece uma chave de conta de serviço.');
const base64 = Buffer.from(JSON.stringify(chave), 'utf8').toString('base64');
fs.writeFileSync(destino, `module.exports = '${base64}';\n`);
console.log(`Gerado ${destino} (${base64.length} caracteres).`);
