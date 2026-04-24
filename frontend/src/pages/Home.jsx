import { useState, useEffect } from 'react';
import { movieAPI } from '../services/api';
import MovieCard from '../components/MovieCard';

export default function Home() {
    const [movies, setMovies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        movieAPI.get('/movies')
            .then((res) => setMovies(res.data))
            .catch(() => setError('Không thể tải danh sách phim. Vui lòng thử lại.'))
            .finally(() => setLoading(false));
    }, []);

    return (
        <div className="page">
            <div className="page-header">
                <h1>🎬 Phim Đang Chiếu</h1>
                <p>Chọn phim yêu thích và đặt vé ngay hôm nay</p>
            </div>

            {loading && (
                <div className="loading-container">
                    <div className="spinner"></div>
                    <p>Đang tải phim...</p>
                </div>
            )}

            {error && <div className="alert alert-error">{error}</div>}

            {!loading && !error && movies.length === 0 && (
                <div className="empty-state">
                    <span>🎭</span>
                    <p>Chưa có phim nào.</p>
                </div>
            )}

            <div className="movies-grid">
                {movies.map((movie) => (
                    <MovieCard key={movie._id} movie={movie} />
                ))}
            </div>
        </div>
    );
}
