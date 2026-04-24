require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Redis = require('ioredis');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// ── Redis ────────────────────────────────────────────────────────
const redisOptions = {
    maxRetriesPerRequest: null,
    retryStrategy: (times) => {
        if (times > 5) { console.error('[Booking] Redis: max retries reached'); return null; }
        return Math.min(times * 500, 3000);
    },
    lazyConnect: true,
};
const publisher = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', redisOptions);
const subscriber = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', redisOptions);

publisher.on('error', (err) => console.error('[Booking] Redis pub error:', err.message));
subscriber.on('error', (err) => console.error('[Booking] Redis sub error:', err.message));

publisher.connect().catch((e) => console.error('[Booking] Redis pub connect failed:', e.message));
subscriber.connect().catch((e) => console.error('[Booking] Redis sub connect failed:', e.message));

// ── MongoDB ──────────────────────────────────────────────────────
const bookingSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    userName: { type: String },
    movieId: { type: String, required: true },
    movieTitle: { type: String },
    seats: { type: Number, required: true, min: 1 },
    totalPrice: { type: Number, default: 0 },
    status: { type: String, enum: ['PENDING', 'SUCCESS', 'FAILED'], default: 'PENDING' },
}, { timestamps: true });

const Booking = mongoose.model('Booking', bookingSchema);

mongoose.connect(process.env.MONGO_URL + 'booking_db')
    .then(() => console.log('[Booking Service] MongoDB connected'))
    .catch((err) => console.error('[Booking Service] MongoDB error:', err.message));

// ── JWT Middleware ────────────────────────────────────────────────
function authMiddleware(req, res, next) {
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer '))
        return res.status(401).json({ message: 'No token provided' });

    const token = authHeader.split(' ')[1];
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'movie_secret_key');
        req.user = decoded;
        next();
    } catch {
        return res.status(401).json({ message: 'Invalid or expired token' });
    }
}

async function publishBookingCreated(booking) {
    const event = {
        event: 'BOOKING_CREATED',
        data: {
            bookingId: booking._id,
            userId: booking.userId,
            userName: booking.userName,
            movieId: booking.movieId,
            movieTitle: booking.movieTitle || 'Unknown Movie',
            seats: booking.seats,
            totalPrice: booking.totalPrice || 0,
        },
        timestamp: new Date().toISOString(),
    };

    await publisher.publish('BOOKING_CREATED', JSON.stringify(event));
    console.log(`[Booking Service] ✅ Published BOOKING_CREATED — bookingId: ${booking._id}`);
}

async function startPaymentForBooking(booking) {
    if (booking.status === 'SUCCESS') {
        return { ok: false, code: 400, message: 'Booking already paid successfully' };
    }

    booking.status = 'PENDING';
    await booking.save();
    await publishBookingCreated(booking);

    return { ok: true, message: 'Payment processing started', booking };
}

// ── Routes ───────────────────────────────────────────────────────

// POST /bookings
app.post('/bookings', authMiddleware, async (req, res) => {
    try {
        const { movieId, movieTitle, seats, totalPrice } = req.body;
        if (!movieId || !seats)
            return res.status(400).json({ message: 'movieId and seats are required' });

        const booking = await Booking.create({
            userId: req.user.userId,
            userName: req.user.name,
            movieId,
            movieTitle: movieTitle || 'Unknown Movie',
            seats,
            totalPrice: totalPrice || 0,
            status: 'PENDING',
        });

        res.status(201).json({ message: 'Booking created. Please pay in My Bookings.', booking });
    } catch (err) {
        console.error('[Booking Service] Create booking error:', err.message);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// GET /bookings
app.get('/bookings', authMiddleware, async (req, res) => {
    try {
        const bookings = await Booking.find({ userId: req.user.userId }).sort({ createdAt: -1 });
        res.json(bookings);
    } catch (err) {
        console.error('[Booking Service] Get bookings error:', err.message);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// GET /bookings/:id
app.get('/bookings/:id', authMiddleware, async (req, res) => {
    try {
        const booking = await Booking.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!booking) return res.status(404).json({ message: 'Booking not found' });
        res.json(booking);
    } catch (err) {
        console.error('[Booking Service] Get booking detail error:', err.message);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// POST /bookings/:id/pay
app.post('/bookings/:id/pay', authMiddleware, async (req, res) => {
    try {
        const booking = await Booking.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!booking) return res.status(404).json({ message: 'Booking not found' });

        const result = await startPaymentForBooking(booking);
        if (!result.ok) {
            return res.status(result.code).json({ message: result.message });
        }

        res.json({ message: result.message, booking: result.booking });
    } catch (err) {
        console.error('[Booking Service] Pay booking error:', err.message);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// POST /bookings/:id/retry-payment (backward compatible alias)
app.post('/bookings/:id/retry-payment', authMiddleware, async (req, res) => {
    try {
        const booking = await Booking.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!booking) return res.status(404).json({ message: 'Booking not found' });

        const result = await startPaymentForBooking(booking);
        if (!result.ok) {
            return res.status(result.code).json({ message: result.message });
        }

        res.json({ message: 'Payment re-processing started', booking: result.booking });
    } catch (err) {
        console.error('[Booking Service] Retry payment error:', err.message);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'booking_service' }));

// ── Subscribe to Payment Events ──────────────────────────────────
async function startSubscriber() {
    await subscriber.subscribe('PAYMENT_COMPLETED', 'BOOKING_FAILED');
    console.log('[Booking Service] 🎧 Subscribed to PAYMENT_COMPLETED, BOOKING_FAILED');

    subscriber.on('message', async (channel, message) => {
        try {
            const { data } = JSON.parse(message);
            const { bookingId } = data;

            if (channel === 'PAYMENT_COMPLETED') {
                await Booking.findByIdAndUpdate(bookingId, { status: 'SUCCESS' });
                console.log(`[Booking Service] ✅ Booking ${bookingId} → SUCCESS`);
            } else if (channel === 'BOOKING_FAILED') {
                await Booking.findByIdAndUpdate(bookingId, { status: 'FAILED' });
                console.log(`[Booking Service] ❌ Booking ${bookingId} → FAILED`);
            }
        } catch (err) {
            console.error('[Booking Service] Event handling error:', err.message);
        }
    });
}

startSubscriber();

const PORT = process.env.PORT || 8083;
app.listen(PORT, () => console.log(`[Booking Service] 🚀 Running on port ${PORT}`));
