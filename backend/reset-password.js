
const crypto = require('node:crypto');
const { promisify } = require('node:util');

const scrypt = promisify(crypto.scrypt);

async function main() {
    const password = '12345678';
    const salt = crypto.randomBytes(16).toString('hex');

    const hash = await scrypt(password, salt, 64);

    const passwordHash = `scrypt$${salt}$${hash.toString('hex')}`;

    console.log('Password hash:');
    console.log(passwordHash);
}

main();
