require('dotenv').config();
const express = require('express');
const Redis = require('ioredis');
const cors = require('cors');

// Prevent unhandled Redis rejections from crashing the process
process.on('unhandledRejection', (err) => {
    if (err?.message?.includes('Connection is closed') || err?.message?.includes('ECONNREFUSED')) {
        console.warn('[Payment Service] Redis not available:', err.message);
    } else {
        console.error('[Payment Service] Unhandled rejection:', err?.message);
    }
});

const app = express();
app.use(cors());
app.use(express.json());

// ── Redis ────────────────────────────────────────────────────────
const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const redisOptions = {
    maxRetriesPerRequest: null,
    enableOfflineQueue: false,
    retryStrategy: (times) => {
        return Math.min(times * 1000, 3000);
    },
};

let publisher = null;
let subscriber = null;
let redisReady = false;
let subscriberStarted = false;
let messageHandlerAttached = false;
let redisWarningShown = false;

async function ensureRedisSubscription() {
    if (!publisher || !subscriber || subscriberStarted) return;

    try {
        await Promise.all([publisher.ping(), subscriber.ping()]);

        if (!messageHandlerAttached) {
            subscriber.on('message', async (channel, message) => {
                if (channel !== 'BOOKING_CREATED') return;
                try {
                    const { data } = JSON.parse(message);
                    await processPayment(data);
                } catch (err) {
                    console.error('[Payment Service] Event handling error:', err.message);
                }
            });
            messageHandlerAttached = true;
        }

        await subscriber.subscribe('BOOKING_CREATED');
        subscriberStarted = true;
        redisReady = true;
        redisWarningShown = false;
        console.log('[Payment Service] Redis ready — listening for events');
        console.log('[Payment Service] 🎧 Subscribed to BOOKING_CREATED');
    } catch {
        redisReady = false;
        subscriberStarted = false;
        if (!redisWarningShown) {
            console.warn('[Payment Service] ⚠️  Redis unavailable. Event processing disabled.');
            console.warn('  Run Redis: docker run -d -p 6379:6379 redis');
            redisWarningShown = true;
        }
    }
}

function createRedisClient(label) {
    const client = new Redis(redisUrl, redisOptions);
    client.on('connect', () => {
        console.log(`[Payment Service] Redis ${label} connected ✅`);
        ensureRedisSubscription();
    });
    client.on('close', () => {
        redisReady = false;
        subscriberStarted = false;
    });
    client.on('error', (err) => { /* silently suppress */ });
    return client;
}

async function initRedis() {
    publisher = createRedisClient('pub');
    subscriber = createRedisClient('sub');
    await ensureRedisSubscription();

    // Keep trying in case Redis starts after this service.
    setInterval(ensureRedisSubscription, 3000);
}

// ── Payment Processing ────────────────────────────────────────────
async function processPayment(bookingData) {
    const { bookingId, userId, userName, movieTitle, seats, totalPrice } = bookingData;

    console.log(`[Payment Service] 💳 Processing payment for booking ${bookingId}...`);
    console.log(`  └─ User: ${userName} | Movie: ${movieTitle} | Seats: ${seats} | Total: ${totalPrice?.toLocaleString('vi-VN')} VND`);

    // Simulate processing delay (1-3 seconds)
    await new Promise((resolve) => setTimeout(resolve, 1000 + Math.random() * 2000));

    // 70% success, 30% failure
    const isSuccess = Math.random() < 0.7;

    try {
        if (isSuccess) {
            const event = {
                event: 'PAYMENT_COMPLETED',
                data: { bookingId, userId, userName, movieTitle, seats, totalPrice, transactionId: `TXN-${Date.now()}` },
                timestamp: new Date().toISOString(),
            };
            await publisher.publish('PAYMENT_COMPLETED', JSON.stringify(event));
            console.log(`[Payment Service] ✅ PAYMENT_COMPLETED — booking: ${bookingId}`);
            sendNotification('SUCCESS', { userName, movieTitle, seats, bookingId });
        } else {
            const event = {
                event: 'BOOKING_FAILED',
                data: { bookingId, userId, userName, movieTitle, seats, reason: 'Payment gateway declined' },
                timestamp: new Date().toISOString(),
            };
            await publisher.publish('BOOKING_FAILED', JSON.stringify(event));
            console.log(`[Payment Service] ❌ BOOKING_FAILED — booking: ${bookingId}`);
            sendNotification('FAILED', { userName, movieTitle, bookingId });
        }
    } catch (pubErr) {
        console.error('[Payment Service] Publish error:', pubErr.message);
    }
}

// ── Notification (simulated) ──────────────────────────────────────
function sendNotification(type, data) {
    const { userName, movieTitle, seats, bookingId } = data;
    if (type === 'SUCCESS') {
        console.log(`[Notification] 📧 Email sent to ${userName}:`);
        console.log(`  └─ "Your booking for "${movieTitle}" (${seats} seat(s)) is CONFIRMED! ID: ${bookingId}"`);
    } else {
        console.log(`[Notification] 📧 Email sent to ${userName}:`);
        console.log(`  └─ "Sorry, your booking for "${movieTitle}" failed. Please try again. ID: ${bookingId}"`);
    }
}

// Start
initRedis();

// ── Health Check ────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'payment_service', redis: redisReady }));

const PORT = process.env.PORT || 8084;
app.listen(PORT, () => console.log(`[Payment Service] 🚀 Running on port ${PORT}`));
