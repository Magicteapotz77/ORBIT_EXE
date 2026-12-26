import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Brand } from '../components/ui';
import '../assets/home.css';

const features = [
  { icon: '▦', title: 'Quản lý sản phẩm', text: 'Theo dõi danh mục, giá bán, thuộc tính sản phẩm và tình trạng kinh doanh.' },
  { icon: '▣', title: 'Bán hàng tại quầy', text: 'Hỗ trợ quy trình bán hàng, ghi nhận giao dịch và tra cứu lịch sử bán.' },
  { icon: '◷', title: 'Theo dõi tồn kho', text: 'Quản lý nhập hàng, số lượng tồn và các lần điều chỉnh kho.' },
  { icon: '↗', title: 'Quản lý tài chính', text: 'Theo dõi doanh thu, chi phí và lợi nhuận ước tính của cửa hàng.' },
];

export default function HomePage({ mainRef }) {
  useEffect(() => { document.title = 'ORBIT | Quản lý bán lẻ thông minh'; }, []);

  return <main id="main" ref={mainRef} tabIndex={-1} className="public-home">
    <header className="home-header">
      <div className="home-header-inner">
        <Link to="/" className="home-brand" aria-label="ORBIT - Trang chủ"><Brand /></Link>
        <nav className="home-nav" aria-label="Điều hướng chính">
          <a href="#home-features">Tính năng</a>
          <a href="#home-benefits">Lợi ích</a>
          <a href="#home-about">Giới thiệu</a>
        </nav>
        <div className="home-actions">
          <Link className="home-login" to="/login">Đăng nhập</Link>
          <Link className="home-register" to="/register">Dùng ORBIT <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </header>

    <section className="home-hero" id="home-about">
      <div className="home-hero-inner">
        <div className="home-hero-copy">
          <span className="home-eyebrow"><i/> ORBIT RETAIL MANAGEMENT</span>
          <h1>Quản lý cửa hàng <em>đơn giản hơn</em>, kinh doanh chủ động hơn.</h1>
          <p>ORBIT giúp cửa hàng bán lẻ quản lý sản phẩm, bán hàng, tồn kho và tài chính trên cùng một nền tảng.</p>
          <div className="home-hero-actions">
            <Link className="home-primary" to="/register">Bắt đầu với ORBIT <span aria-hidden="true">→</span></Link>
            <a className="home-secondary" href="#home-features">Khám phá tính năng</a>
          </div>
          <div className="home-trust"><span>✓</span> Một không gian quản lý tập trung cho cửa hàng của bạn</div>
        </div>
        <div className="home-preview" aria-label="Minh họa bảng quản lý cửa hàng ORBIT">
          <div className="preview-window">
            <div className="preview-top"><span className="preview-logo">◈ ORBIT</span><span className="preview-status"><i/> Tổng quan cửa hàng</span><span className="preview-avatar">O</span></div>
            <div className="preview-content"><div className="preview-heading"><div><small>TỔNG QUAN</small><strong>Hoạt động cửa hàng</strong></div><span>Hôm nay⌄</span></div>
              <div className="preview-stats"><div><small>Doanh thu</small><b>12.850.000đ</b><i>↗ Theo dõi bán hàng</i></div><div><small>Đơn hàng</small><b>48</b><i>Giao dịch đã ghi nhận</i></div></div>
              <div className="preview-chart"><div className="preview-chart-title"><b>Hiệu quả kinh doanh</b><small>Minh họa giao diện</small></div><div className="preview-bars">{[36,54,43,72,58,88,66,96,73,84,61,100].map((height, index) => <i key={index} style={{ height: `${height}%` }}/>)}</div><div className="preview-axis"><span>T2</span><span>T4</span><span>T6</span><span>T8</span><span>T10</span><span>T12</span></div></div>
              <div className="preview-bottom"><span>▦ Sản phẩm</span><span>▣ Bán hàng</span><span>◷ Tồn kho</span></div>
            </div>
          </div>
          <div className="preview-float"><span>✓</span><div><b>Quản lý tập trung</b><small>Thông tin cửa hàng trong một nơi</small></div></div>
        </div>
      </div>
    </section>

    <section className="home-features" id="home-features">
      <div className="home-section-heading"><span className="home-eyebrow">CÔNG CỤ QUẢN LÝ</span><h2>Mọi hoạt động cửa hàng, <em>trong tầm kiểm soát</em></h2><p>Tập hợp những chức năng thiết yếu để bạn theo dõi và vận hành cửa hàng thuận tiện hơn.</p></div>
      <div className="home-feature-grid">{features.map(feature => <article className="home-feature-card" key={feature.title}><span className="feature-icon">{feature.icon}</span><h3>{feature.title}</h3><p>{feature.text}</p></article>)}</div>
    </section>

    <section className="home-benefits" id="home-benefits"><div className="home-benefits-inner"><div><span className="home-eyebrow">VẬN HÀNH CHỦ ĐỘNG</span><h2>Dành thời gian cho việc phát triển cửa hàng.</h2><p>Thay vì theo dõi dữ liệu rời rạc, bạn có thể quản lý các hoạt động quan trọng tại một nơi và nắm bắt tình hình kinh doanh dễ dàng hơn.</p></div><div className="home-benefit-list"><div><b>01</b><span><strong>Dễ theo dõi</strong><small>Thông tin sản phẩm, bán hàng và tồn kho được tổ chức rõ ràng.</small></span></div><div><b>02</b><span><strong>Quản lý tập trung</strong><small>Các nghiệp vụ cửa hàng được kết nối trong cùng hệ thống.</small></span></div><div><b>03</b><span><strong>Linh hoạt theo cửa hàng</strong><small>Thiết lập mô hình kinh doanh và tùy chỉnh thông tin sản phẩm.</small></span></div></div></div></section>

    <section className="home-cta"><span className="home-eyebrow">SẴN SÀNG BẮT ĐẦU?</span><h2>Đưa hoạt động cửa hàng lên một tầm quản lý mới.</h2><p>Tạo không gian quản lý ORBIT và bắt đầu thiết lập cửa hàng của bạn.</p><Link className="home-primary" to="/register">Đăng ký ORBIT ngay <span aria-hidden="true">→</span></Link></section>

    <footer className="home-footer"><div className="home-footer-inner"><div><Brand/><p>ORBIT Retail Management System</p></div><div className="home-footer-links"><Link to="/login">Đăng nhập</Link><Link to="/register">Đăng ký</Link><a href="#home-features">Tính năng</a></div><small>© {new Date().getFullYear()} ORBIT Retail. All rights reserved.</small></div></footer>
  </main>;
}
