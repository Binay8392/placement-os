import type { ReactNode } from 'react';
import { Code2, Database, Target } from 'lucide-react';
import hero from '@/assets/login-hero.webp';
import logo from '@/assets/preptrack-logo.png';
import './auth.css';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="pt-auth">
      <section className="pt-auth-visual" aria-label="PrepTrack OS">
        <img className="pt-auth-art" src={hero} alt="" fetchPriority="high" decoding="async" />
        <div className="pt-auth-visual-shade" aria-hidden="true" />
        <div className="pt-auth-brand">
          <img src={logo} alt="PrepTrack OS" />
        </div>
        <div className="pt-auth-visual-content">
          <p className="pt-auth-kicker">Your placement operating system</p>
          <h2>Prepare today.<br /><span>Rise tomorrow.</span></h2>
          <p className="pt-auth-visual-description">Build the skills, confidence and consistency to land your next opportunity.</p>
          <div className="pt-auth-features">
            <span><Code2 size={16} aria-hidden="true" /> Coding Lab</span>
            <span><Database size={16} aria-hidden="true" /> SQL Academy</span>
            <span><Target size={16} aria-hidden="true" /> Interview prep</span>
          </div>
        </div>
      </section>
      <section className="pt-auth-main" aria-label="Account access">
        <div className="pt-auth-panel">{children}</div>
        <footer className="pt-auth-footer">© {new Date().getFullYear()} PrepTrack OS</footer>
      </section>
    </main>
  );
}
