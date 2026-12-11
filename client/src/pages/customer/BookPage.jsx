import BookingWizard from '../../components/booking/BookingWizard'
import { Link } from 'react-router-dom'

const BookPage = () => (
  <div className="book-page">
    <div className="book-layout">
      
      {/* Left Column: Form */}
      <div className="book-form-col">
        <div className="book-header">
          <h1 className="book-title">Book a Service Appointment</h1>
          <p className="book-sub">Schedule your vehicle service in 3 simple steps.</p>
        </div>
        <BookingWizard />
      </div>

      {/* Right Column: Information / Promo Panel */}
      <div className="book-promo-col">
        <div className="promo-card">
          <div className="promo-icon">🛡️</div>
          <h3>Why Choose Us?</h3>
          <ul className="promo-list">
            <li>
              <strong>Expert Mechanics</strong>
              <p>Our team consists of certified professionals with years of experience.</p>
            </li>
            <li>
              <strong>Genuine Parts</strong>
              <p>We use only OEM and high-quality aftermarket parts for your vehicle.</p>
            </li>
            <li>
              <strong>Transparent Pricing</strong>
              <p>Digital approval for all parts and labor before we start the work.</p>
            </li>
            <li>
              <strong>Fast Turnaround</strong>
              <p>Real-time job tracking and timely updates directly to your dashboard.</p>
            </li>
          </ul>
          
          <div className="promo-footer">
            <p>Need urgent help? Call our hotline</p>
            <div className="hotline">📞 011 234 5678</div>
          </div>
        </div>
      </div>

    </div>

    <style>{`
      .book-page { padding: 0.5rem; max-width: 1500px; margin: 0 auto; width: 100%; }
      
      .book-layout {
        display: grid;
        grid-template-columns: 1fr 380px;
        gap: 2rem;
        align-items: start;
      }

      .book-form-col {
        background: #fff;
        border-radius: var(--radius-xl);
        padding: 2rem;
        box-shadow: var(--shadow-sm);
        border: 1px solid var(--color-border);
      }

      .book-header { margin-bottom: 2rem; }
      .book-title { font-size: 1.75rem; font-weight: 800; color: var(--color-text-primary); }
      .book-sub { font-size: 0.95rem; color: var(--color-text-secondary); margin-top: 0.25rem; }

      .book-promo-col {
        position: sticky;
        top: 2rem;
      }

      .promo-card {
        background: linear-gradient(145deg, #1e293b, #0f172a);
        border-radius: var(--radius-xl);
        padding: 2rem;
        color: #fff;
        box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04);
        position: relative;
        overflow: hidden;
      }
      .promo-card::before {
        content: ''; position: absolute; top: 0; right: 0; width: 150px; height: 150px;
        background: radial-gradient(circle, rgba(220,38,38,0.15) 0%, transparent 70%);
        border-radius: 50%; transform: translate(30%, -30%);
      }

      .promo-icon {
        font-size: 2.5rem;
        margin-bottom: 1rem;
      }

      .promo-card h3 {
        font-size: 1.25rem;
        font-weight: 800;
        margin-bottom: 1.5rem;
        color: #fff;
      }

      .promo-list {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 1.25rem;
      }
      .promo-list li {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }
      .promo-list strong {
        font-size: 0.95rem;
        color: #f8fafc;
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
      .promo-list strong::before {
        content: '✓';
        color: #10b981;
        font-weight: 900;
      }
      .promo-list p {
        font-size: 0.85rem;
        color: #94a3b8;
        margin: 0;
        padding-left: 1.25rem;
        line-height: 1.4;
      }

      .promo-footer {
        margin-top: 2rem;
        padding-top: 1.5rem;
        border-top: 1px solid rgba(255,255,255,0.1);
        text-align: center;
      }
      .promo-footer p {
        font-size: 0.85rem;
        color: #94a3b8;
        margin-bottom: 0.5rem;
      }
      .hotline {
        font-size: 1.25rem;
        font-weight: 800;
        color: #fff;
        background: rgba(255,255,255,0.1);
        padding: 0.5rem 1rem;
        border-radius: 8px;
        display: inline-block;
      }

      @media (max-width: 1100px) {
        .book-layout { grid-template-columns: 1fr; }
        .book-promo-col { position: relative; top: 0; }
      }
      @media (max-width: 600px) {
        .book-form-col { padding: 1.5rem; }
      }
    `}</style>
  </div>
)

export default BookPage
