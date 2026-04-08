const express = require('express');
const cors = require('cors');
const { ObjectId } = require('mongodb');

const { connectDB } = require('./db');

const app = express();

app.use(cors());
app.use(express.json());

const PORT = 5000;

/* ==================== HISTORICAL COUNTRY MAPPING ==================== */
// Simple filtering - just search for the country name anywhere in the string

function getCountryVariations(country) {
  // Just return the country itself - we'll do simple regex matching
  return [country];
}

// For display, just use bornCountry as-is from database
function getPrimaryHistoricalCountry(bornCountry) {
  return bornCountry;
}


// testowy endpoint
app.get('/api/test', (req, res) => {
  res.json({ message: "API działa!" });
});
const { getDB } = require('./db');

app.get('/api/laureates', async (req, res) => {
  try {
    const db = getDB();
    const collection = db.collection('laureates');

    // Parsowanie query params
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
const { category, year, yearFrom, yearTo, country, search, motivation } = req.query;
    const filter = {};

    // Filtr na podstawie prizes (category, year, motivation)
    const prizeFilter = {};

    if (category) {
      prizeFilter.category = category;
    }

    if (year) {
      prizeFilter.year = year;
    }

    // 🔥 THIS FIXES THE SLIDER
    if (yearFrom || yearTo) {
      prizeFilter.year = {};
      if (yearFrom) prizeFilter.year.$gte = yearFrom;
      if (yearTo) prizeFilter.year.$lte = yearTo;
    }

    // Filtr po motywacji nagrody
    if (motivation) {
      const motivationTerm = motivation.trim();
      if (motivationTerm) {
        prizeFilter.motivation = new RegExp(motivationTerm, 'i');
      }
    }

    // Apply prize filter if any prize condition exists
    if (Object.keys(prizeFilter).length > 0) {
      filter.prizes = { $elemMatch: prizeFilter };
    }

    // Filtr po kraju - z uwzględnieniem historycznych granic
    if (country) {
      const countryVariations = getCountryVariations(country);
      if (countryVariations.length === 1) {
        filter['bornCountry'] = new RegExp(countryVariations[0], 'i');
      } else {
        filter['$or'] = countryVariations.map(c => ({
          'bornCountry': new RegExp(c, 'i')
        }));
      }
    }

    // Filtr po imieniu + nazwisku
    if (search) {
      const searchTerm = search.trim();
      if (searchTerm) {
        filter['$expr'] = {
          $regexMatch: {
            input: { $concat: ['$firstname', ' ', '$surname'] },
            regex: new RegExp(searchTerm.replace(/\s+/g, '\\s+'), 'i')
          }
        };
      }
    }

    // Paginacja
    const laureates = await collection
      .find(filter)
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();

    // Add displayCountry field for UI (handles historical country assignments)
    const laureatesWithDisplay = laureates.map(l => ({
      ...l,
      displayCountry: getPrimaryHistoricalCountry(l.bornCountry)
    }));

    const total = await collection.countDocuments(filter);

    res.json({ laureates: laureatesWithDisplay, total });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Błąd pobierania danych" });
  }
});
app.get('/api/laureates/:id', async (req, res) => {
  try {

    const db = getDB();
    const collection = db.collection('laureates');

    const id = req.params.id;

    const laureate = await collection.findOne({
      _id: new ObjectId(id)
    });

    if (laureate) {
      laureate.displayCountry = getPrimaryHistoricalCountry(laureate.bornCountry);
    }

    res.json(laureate);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Nie znaleziono laureata" });
  }
});

app.get('/api/stats/categories', async (req, res) => {
  try {

    const db = getDB();
    const collection = db.collection('laureates');

    const stats = await collection.aggregate([
      { $unwind: "$prizes" },
      {
        $group: {
          _id: "$prizes.category",
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]).toArray();

    res.json(stats);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Błąd statystyk kategorii" });
  }
});

app.get('/api/stats/countries', async (req, res) => {
  try {

    const db = getDB();
    const collection = db.collection('laureates');

    const stats = await collection.aggregate([
      {
        $group: {
          _id: "$bornCountry",
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]).toArray();

    res.json(stats);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Błąd statystyk krajów" });
  }
});



app.get('/api/stats/years', async (req, res) => {
  try {

    const db = getDB();
    const collection = db.collection('laureates');

    const stats = await collection.aggregate([
      { $unwind: "$prizes" },
      {
        $group: {
          _id: "$prizes.year",
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]).toArray();

    res.json(stats);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Błąd statystyk lat" });
  }
});





async function startServer() {

  await connectDB();

  app.listen(PORT, () => {
    console.log(`🚀 Server działa na http://localhost:${PORT}`);
  });

}

startServer();