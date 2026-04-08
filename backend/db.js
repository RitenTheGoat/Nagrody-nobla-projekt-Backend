const { MongoClient } = require('mongodb');
require('dotenv').config();

let db;

async function connectDB() {
    try {
        const client = new MongoClient(process.env.MONGO_URI);

        await client.connect();
        db = client.db('nobel');

        console.log('✅ Połączono z MongoDB Atlas');

        return db;
    } catch (error) {
        console.error('❌ Błąd połączenia z bazą:', error);
        process.exit(1);
    }
}

function getDB() {
    if (!db) {
        throw new Error('Najpierw połącz się z bazą danych!');
    }
    return db;
}

module.exports = { connectDB, getDB };