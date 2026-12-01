// src/components/Landing/HeroSection/HeroSection.tsx
import { Users, Clock, Award } from "lucide-react";
import cesa from "@/assets/CESA.svg";
import CountdownTimer from "./CountdownTimer";
import CTAButtons from "./CTAButtons";
import HeroSlingshot from "./HeroSlingshot";

interface HeroSectionProps {
  countdown: {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  };
  isLoggedIn: boolean;
  onLogin: () => void;
  onRegister: () => void;
  onDashboard: () => void;
}

const HeroSection = ({
  countdown,
  isLoggedIn,
  onLogin,
  onRegister,
  onDashboard,
}: HeroSectionProps) => {
  return (
    <section className="hero" id="home">
      <div className="container hero-inner">
        <img className="hero-logo" src={cesa} alt="انجمن علمی مهندسی کامپیوتر" />

        <p className="wordmark wordmark-hero">
          <span className="wm-elmo">ELMO</span>
          <span className="wm-c1">C</span>
          <span className="wm-p">P</span>
          <span className="wm-c2">C</span>
          <span className="wm-year"> 2026</span>
        </p>

        <h1 className="hero-title">
          ششمین دوره مسابقات برنامه‌نویسی دانشجویی دانشگاه علم و صنعت
        </h1>
        <div className="hero-intro">
          <p className="hero-highlight">
            🏆 دومین دوره حضوری - فرصت استثنایی برای رقابت و یادگیری
          </p>
          <p className="hero-partner">
            با همراهی <strong>داتین</strong>
          </p>
        </div>

        <CountdownTimer countdown={countdown} />

        <CTAButtons
          isLoggedIn={isLoggedIn}
          onLogin={onLogin}
          onRegister={onRegister}
          onDashboard={onDashboard}
          variant="hero"
          size="lg"
        />

        <ul className="chips">
          <li className="chip">
            <Users className="icon icon-sm icon-cyan" aria-hidden="true" />
            تیم‌های حداکثر ۳ نفره
          </li>
          <li className="chip">
            <Clock className="icon icon-sm icon-yellow" aria-hidden="true" />
            ۵ ساعت رقابت فشرده
          </li>
          <li className="chip">
            <Award className="icon icon-sm icon-red" aria-hidden="true" />
            جوایز نقدی و هدیه های دیگر
          </li>
        </ul>

        <div className="hero-touch-launch-zone">
          دو انگشت بگذارید و به سمت عقب بکشید
        </div>
      </div>
      <HeroSlingshot />
    </section>
  );
};

export default HeroSection;
