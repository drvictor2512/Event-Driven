import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';

export default function Navbar() {
    const { user, isLoggedIn, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        toast.info('Đã đăng xuất');
        navigate('/login');
    };

    return (
        <nav className="navbar">
            <div className="navbar-brand">
                <Link to="/">
                    <span className="brand-icon">🎬</span>
                    <span className="brand-name">CinéBook</span>
                </Link>
            </div>

            <div className="navbar-links">
                <Link to="/" className="nav-link">Phim</Link>
                {isLoggedIn && (
                    <Link to="/bookings" className="nav-link">Vé của tôi</Link>
                )}
            </div>

            <div className="navbar-auth">
                {isLoggedIn ? (
                    <div className="user-section">
                        <span className="user-greeting">👋 {user?.name}</span>
                        <button className="btn btn-outline" onClick={handleLogout}>Đăng xuất</button>
                    </div>
                ) : (
                    <div className="auth-buttons">
                        <Link to="/login" className="btn btn-outline">Đăng nhập</Link>
                        <Link to="/register" className="btn btn-primary">Đăng ký</Link>
                    </div>
                )}
            </div>
        </nav>
    );
}
