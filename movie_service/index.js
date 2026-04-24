require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// ── MongoDB ──────────────────────────────────────────────────────
const movieSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: { type: String, default: '' },
    genre: { type: String, default: 'General' },
    duration: { type: Number, default: 120 }, // in minutes
    price: { type: Number, default: 75000 }, // VND
    image: { type: String, default: '' },
}, { timestamps: true });

const Movie = mongoose.model('Movie', movieSchema);

mongoose.connect(process.env.MONGO_URL + 'movie_db')
    .then(async () => {
        console.log('[Movie Service] MongoDB connected');
        await seedMovies();
    })
    .catch((err) => console.error('[Movie Service] MongoDB error:', err.message));

// Seed sample movies for demo
async function seedMovies() {
    const count = await Movie.countDocuments();
    if (count === 0) {
        await Movie.insertMany([
            {
                title: 'Avengers: Endgame',
                description: 'The Avengers assemble once more to reverse Thanos\'s devastation in an epic battle for the universe.',
                genre: 'Action',
                duration: 181,
                price: 95000,
                image: 'https://image.tmdb.org/t/p/w500/or06FN3Dka5tukK1e9sl16pB3iy.jpg',
            },
            {
                title: 'Interstellar',
                description: 'A team of explorers travel through a wormhole in space in an attempt to ensure humanity\'s survival.',
                genre: 'Sci-Fi',
                duration: 169,
                price: 85000,
                image: 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
            },
            {
                title: 'The Dark Knight',
                description: 'Batman faces the Joker, a criminal mastermind who wants to plunge Gotham City into anarchy.',
                genre: 'Drama',
                duration: 152,
                price: 80000,
                image: 'https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
            },
            {
                title: 'Dune: Part Two',
                description: 'Paul Atreides unites with the Fremen to wage war against House Harkonnen.',
                genre: 'Sci-Fi',
                duration: 167,
                price: 100000,
                image: 'https://image.tmdb.org/t/p/w500/8b8R8l88Qje9dn9OE8PY05Nxl1X.jpg',
            },
            {
                title: 'Oppenheimer',
                description: 'The story of J. Robert Oppenheimer\'s role in the development of the atomic bomb during WWII.',
                genre: 'Biography',
                duration: 180,
                price: 90000,
                image: 'https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg',
            },
        ]);
        console.log('[Movie Service] ✅ Seeded 5 sample movies');
    }
}

// ── Routes ───────────────────────────────────────────────────────

// GET /movies
app.get('/movies', async (req, res) => {
    try {
        const movies = await Movie.find().sort({ createdAt: -1 });
        res.json(movies);
    } catch (err) {
        console.error('[Movie Service] Get movies error:', err.message);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// GET /movies/:id
app.get('/movies/:id', async (req, res) => {
    try {
        const movie = await Movie.findById(req.params.id);
        if (!movie) return res.status(404).json({ message: 'Movie not found' });
        res.json(movie);
    } catch (err) {
        res.status(500).json({ message: 'Internal server error' });
    }
});

// POST /movies
app.post('/movies', async (req, res) => {
    try {
        const { title, description, genre, duration, price, image } = req.body;
        if (!title)
            return res.status(400).json({ message: 'Title is required' });

        const movie = await Movie.create({ title, description, genre, duration, price, image });
        console.log('[Movie Service] ✅ Created movie:', title);
        res.status(201).json(movie);
    } catch (err) {
        console.error('[Movie Service] Create movie error:', err.message);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'movie_service' }));

const PORT = process.env.PORT || 8082;
app.listen(PORT, () => console.log(`[Movie Service] 🚀 Running on port ${PORT}`));
