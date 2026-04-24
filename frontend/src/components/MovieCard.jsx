import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';

const GENRE_COLORS = {
    'Action': '#e74c3c',
    'Sci-Fi': '#3498db',
    'Drama': '#9b59b6',
    'Biography': '#e67e22',
    'General': '#2ecc71',
};

export default function MovieCard({ movie }) {
    const navigate = useNavigate();
    const { isLoggedIn } = useAuth();

    const handleBook = () => {
        if (!isLoggedIn) {
            toast.warning('Vui lòng đăng nhập để đặt vé!');
            navigate('/login');
            return;
        }
        navigate(`/book/${movie._id}`, { state: { movie } });
    };

    const genreColor = GENRE_COLORS[movie.genre] || GENRE_COLORS['General'];

    return (
        <div className="movie-card">
            <div className="movie-poster">
                {movie.image ? (
                    <img src={movie.image} alt={movie.title} />
                ) : (
                    <div className="poster-placeholder">🎬</div>
                )}
                <span className="genre-badge" style={{ backgroundColor: genreColor }}>
                    {movie.genre}
                </span>
            </div>

            <div className="movie-info">
                <h3 className="movie-title">{movie.title}</h3>
                <p className="movie-desc">{movie.description}</p>

                <div className="movie-meta">
                    <span>⏱ {movie.duration} phút</span>
                    <span className="movie-price">{movie.price?.toLocaleString('vi-VN')}đ</span>
                </div>

                <button className="btn btn-primary btn-block" onClick={handleBook}>
                    🎟 Đặt vé ngay
                </button>
            </div>
        </div>
    );
}
