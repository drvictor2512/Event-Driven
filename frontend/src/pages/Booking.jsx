import { useState, useEffect } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { movieAPI, bookingAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';

export default function Booking() {
    const { movieId } = useParams();
    const { state } = useLocation();
    const navigate = useNavigate();
    const { isLoggedIn } = useAuth();

    const [movie, setMovie] = useState(state?.movie || null);
    const [seats, setSeats] = useState(1);
    const [loading, setLoading] = useState(false);
    const [booked, setBooked] = useState(false);

    useEffect(() => {
        if (!isLoggedIn) { navigate('/login'); return; }
        if (!movie) {
            movieAPI.get(`/movies/${movieId}`)
                .then((res) => setMovie(res.data))
                .catch(() => toast.error('Không tìm thấy phim'));
        }
    }, [movieId, isLoggedIn, navigate, movie]);

    const totalPrice = movie ? movie.price * seats : 0;

    const handleBooking = async () => {
        if (seats < 1) { toast.error('Số ghế phải lớn hơn 0'); return; }
        setLoading(true);
        try {
            await bookingAPI.post('/bookings', {
                movieId: movie._id,
                movieTitle: movie.title,
                seats,
                totalPrice,
            });

            setBooked(true);
            toast.success('🎟 Đặt vé thành công! Vào "Vé của tôi" để thanh toán.');
        } catch (err) {
            const msg = err.response?.data?.message || 'Đặt vé thất bại';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    if (!movie) return (
        <div className="loading-container">
            <div className="spinner"></div>
            <p>Đang tải thông tin phim...</p>
        </div>
    );

    return (
        <div className="page">
            <div className="booking-container">
                <div className="booking-movie-info">
                    {movie.image && <img src={movie.image} alt={movie.title} className="booking-poster" />}
                    <div>
                        <h2>{movie.title}</h2>
                        <p className="movie-desc">{movie.description}</p>
                        <div className="movie-meta">
                            <span>🎭 {movie.genre}</span>
                            <span>⏱ {movie.duration} phút</span>
                            <span className="movie-price">{movie.price?.toLocaleString('vi-VN')}đ / ghế</span>
                        </div>
                    </div>
                </div>

                <div className="booking-form-card">
                    <h3>🎟 Chọn Ghế</h3>

                    <div className="seat-selector">
                        <label>Số ghế</label>
                        <div className="seat-control">
                            <button
                                className="seat-btn"
                                onClick={() => setSeats((s) => Math.max(1, s - 1))}
                                disabled={seats <= 1}
                            >−</button>
                            <span className="seat-count">{seats}</span>
                            <button
                                className="seat-btn"
                                onClick={() => setSeats((s) => Math.min(10, s + 1))}
                                disabled={seats >= 10}
                            >+</button>
                        </div>
                    </div>

                    <div className="price-summary">
                        <div className="price-row">
                            <span>Giá vé</span>
                            <span>{movie.price?.toLocaleString('vi-VN')}đ × {seats}</span>
                        </div>
                        <div className="price-row price-total">
                            <span>Tổng tiền</span>
                            <span className="total-amount">{totalPrice.toLocaleString('vi-VN')}đ</span>
                        </div>
                    </div>

                    {booked ? (
                        <div className="alert alert-success">
                            ✅ Đã tạo booking. Bạn cần thanh toán ở trang "Vé của tôi".
                        </div>
                    ) : (
                        <button
                            className="btn btn-primary btn-block"
                            onClick={handleBooking}
                            disabled={loading}
                        >
                            {loading
                                ? <><span className="btn-spinner"></span> Đang xử lý...</>
                                : '🎟 Đặt Vé'
                            }
                        </button>
                    )}

                    {booked && (
                        <button
                            className="btn btn-primary btn-block"
                            onClick={() => navigate('/bookings')}
                        >
                            🎟 Xem Vé Của Tôi
                        </button>
                    )}

                    <button
                        className="btn btn-outline btn-block mt-sm"
                        onClick={() => navigate(-1)}
                        disabled={loading}
                    >
                        ← Quay lại
                    </button>
                </div>
            </div>
        </div>
    );
}
