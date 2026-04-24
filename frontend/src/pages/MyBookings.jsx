import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { bookingAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';

const STATUS_CONFIG = {
    PENDING: { label: 'Chờ thanh toán', icon: '⏳', className: 'status-pending' },
    SUCCESS: { label: 'Thanh toán OK', icon: '✅', className: 'status-success' },
    FAILED: { label: 'Thất bại', icon: '❌', className: 'status-failed' },
};

const POLLING_INTERVAL_MS = 1200;

export default function MyBookings() {
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [retryingId, setRetryingId] = useState('');
    const { isLoggedIn } = useAuth();
    const navigate = useNavigate();
    const intervalRef = useRef(null);
    const prevStatusRef = useRef({});

    const fetchBookings = useCallback(async () => {
        try {
            const res = await bookingAPI.get('/bookings');
            const newBookings = res.data;

            // Check for status changes to show toast
            newBookings.forEach((b) => {
                const prev = prevStatusRef.current[b._id];
                if (prev && prev !== b.status) {
                    if (b.status === 'SUCCESS') {
                        toast.success(`🎉 "${b.movieTitle}" — Thanh toán thành công!`);
                    } else if (b.status === 'FAILED') {
                        toast.error(`❌ "${b.movieTitle}" — Thanh toán thất bại!`);
                    }
                }
                prevStatusRef.current[b._id] = b.status;
            });

            setBookings(newBookings);
        } catch (err) {
            if (err.response?.status === 401) {
                navigate('/login');
            }
        } finally {
            setLoading(false);
        }
    }, [navigate]);

    const handleRetryPayment = async (bookingId) => {
        setRetryingId(bookingId);
        try {
            await bookingAPI.post(`/bookings/${bookingId}/pay`);
            toast.info('💳 Đã gửi yêu cầu thanh toán, đang xử lý...');
            await fetchBookings();
        } catch (err) {
            const msg = err.response?.data?.message || 'Không thể thử lại thanh toán';
            toast.error(msg);
        } finally {
            setRetryingId('');
        }
    };

    useEffect(() => {
        if (!isLoggedIn) { navigate('/login'); return; }
        const initialTimer = setTimeout(() => {
            fetchBookings();
        }, 0);

        // Faster polling keeps payment status updates feeling near real-time.
        intervalRef.current = setInterval(fetchBookings, POLLING_INTERVAL_MS);
        return () => {
            clearTimeout(initialTimer);
            clearInterval(intervalRef.current);
        };
    }, [isLoggedIn, navigate, fetchBookings]);

    // Stop polling when no PENDING bookings remain
    useEffect(() => {
        const hasPending = bookings.some((b) => b.status === 'PENDING');
        if (hasPending && !intervalRef.current) {
            intervalRef.current = setInterval(fetchBookings, POLLING_INTERVAL_MS);
        }

        if (!hasPending && intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
    }, [bookings, fetchBookings]);

    if (loading) return (
        <div className="loading-container">
            <div className="spinner"></div>
            <p>Đang tải vé...</p>
        </div>
    );

    return (
        <div className="page">
            <div className="page-header">
                <h1>🎟 Vé Của Tôi</h1>
                <p>Danh sách tất cả booking của bạn</p>
            </div>

            {bookings.length === 0 ? (
                <div className="empty-state">
                    <span>🎭</span>
                    <p>Bạn chưa đặt vé nào.</p>
                    <button className="btn btn-primary" onClick={() => navigate('/')}>
                        Xem phim ngay
                    </button>
                </div>
            ) : (
                <div className="bookings-list">
                    {bookings.map((booking) => {
                        const status = STATUS_CONFIG[booking.status] || STATUS_CONFIG.PENDING;
                        return (
                            <div key={booking._id} className={`booking-card ${booking.status === 'PENDING' ? 'booking-pending' : ''}`}>
                                <div className="booking-info">
                                    <h3 className="booking-movie">{booking.movieTitle}</h3>
                                    <div className="booking-meta">
                                        <span>💺 {booking.seats} ghế</span>
                                        <span>💰 {booking.totalPrice?.toLocaleString('vi-VN')}đ</span>
                                        <span>🕐 {new Date(booking.createdAt).toLocaleString('vi-VN')}</span>
                                    </div>
                                    <span className="booking-id">ID: {booking._id}</span>
                                </div>
                                <div className={`booking-status ${status.className}`}>
                                    <span className="status-icon">{status.icon}</span>
                                    <span className="status-label">{status.label}</span>
                                    {booking.status === 'PENDING' && (
                                        <span className="status-pulse"></span>
                                    )}
                                </div>
                                {(booking.status === 'FAILED' || booking.status === 'PENDING') && (
                                    <button
                                        className="btn btn-outline btn-retry"
                                        onClick={() => handleRetryPayment(booking._id)}
                                        disabled={retryingId === booking._id}
                                    >
                                        {retryingId === booking._id
                                            ? 'Đang gửi...'
                                            : booking.status === 'PENDING'
                                                ? '💳 Thanh toán ngay'
                                                : '🔁 Thanh toán lại'}
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
