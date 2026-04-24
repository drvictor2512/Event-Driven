import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { userAPI } from '../services/api';
import { toast } from 'react-toastify';

export default function Register() {
    const [form, setForm] = useState({ name: '', email: '', password: '' });
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.name || !form.email || !form.password) {
            toast.error('Vui lòng điền đầy đủ thông tin!');
            return;
        }
        if (form.password.length < 6) {
            toast.error('Mật khẩu phải ít nhất 6 ký tự!');
            return;
        }
        setLoading(true);
        try {
            await userAPI.post('/register', form);
            toast.success('Đăng ký thành công! Vui lòng đăng nhập. ✅');
            navigate('/login');
        } catch (err) {
            const msg = err.response?.data?.message || 'Đăng ký thất bại';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card">
                <div className="auth-header">
                    <span className="auth-icon">🎭</span>
                    <h2>Đăng Ký</h2>
                    <p>Tạo tài khoản để bắt đầu đặt vé</p>
                </div>

                <form onSubmit={handleSubmit} className="auth-form">
                    <div className="form-group">
                        <label htmlFor="name">Họ tên</label>
                        <input
                            id="name"
                            type="text"
                            name="name"
                            placeholder="Nguyễn Văn A"
                            value={form.name}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="email">Email</label>
                        <input
                            id="email"
                            type="email"
                            name="email"
                            placeholder="example@email.com"
                            value={form.email}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="password">Mật khẩu</label>
                        <input
                            id="password"
                            type="password"
                            name="password"
                            placeholder="Tối thiểu 6 ký tự"
                            value={form.password}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                        {loading ? <span className="btn-spinner"></span> : '✨ Tạo Tài Khoản'}
                    </button>
                </form>

                <p className="auth-footer">
                    Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
                </p>
            </div>
        </div>
    );
}
