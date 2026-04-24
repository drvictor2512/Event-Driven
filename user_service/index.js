require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Redis = require('ioredis');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// ── Redis Publisher ──────────────────────────────────────────────
const redisOptions = {
  maxRetriesPerRequest: null,
  retryStrategy: (times) => {
    if (times > 5) { console.error('[User] Redis: max retries reached, giving up reconnect'); return null; }
    return Math.min(times * 500, 3000);
  },
  lazyConnect: true,
};
const publisher = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', redisOptions);
publisher.on('error', (err) => console.error('[User] Redis error:', err.message));
publisher.connect().catch((err) => console.error('[User] Redis connect failed:', err.message));

// ── MongoDB ──────────────────────────────────────────────────────
const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

mongoose.connect(process.env.MONGO_URL + 'user_db')
  .then(() => console.log('[User Service] MongoDB connected'))
  .catch((err) => console.error('[User Service] MongoDB error:', err.message));

// ── Routes ───────────────────────────────────────────────────────

// POST /register
app.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ message: 'All fields are required' });

    const existing = await User.findOne({ email });
    if (existing)
      return res.status(409).json({ message: 'Email already registered' });

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashed });

    // Publish event
    const event = { event: 'USER_REGISTERED', data: { userId: user._id, name, email }, timestamp: new Date().toISOString() };
    await publisher.publish('USER_REGISTERED', JSON.stringify(event));
    console.log('[User Service] ✅ Published USER_REGISTERED:', email);

    res.status(201).json({ message: 'User registered successfully', userId: user._id });
  } catch (err) {
    console.error('[User Service] Register error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// POST /login
app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ message: 'Email and password required' });

    const user = await User.findOne({ email });
    if (!user)
      return res.status(401).json({ message: 'Invalid credentials' });

    const match = await bcrypt.compare(password, user.password);
    if (!match)
      return res.status(401).json({ message: 'Invalid credentials' });

    const token = jwt.sign(
      { userId: user._id, name: user.name, email: user.email },
      process.env.JWT_SECRET || 'movie_secret_key',
      { expiresIn: '24h' }
    );

    console.log('[User Service] ✅ Login successful:', email);
    res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    console.error('[User Service] Login error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'user_service' }));

const PORT = process.env.PORT || 8081;
app.listen(PORT, () => console.log(`[User Service] 🚀 Running on port ${PORT}`));
