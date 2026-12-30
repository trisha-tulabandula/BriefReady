import Navbar from '../components/Navbar.jsx';
import HeroSection from '../components/HeroSection.jsx';
import BenefitsStrip from '../components/BenefitsStrip.jsx';
import HowItWorksSection from '../components/HowItWorksSection.jsx';
import FeaturesSection from '../components/FeaturesSection.jsx';
import BeforeAfterSection from '../components/BeforeAfterSection.jsx';
import BenefitsSection from '../components/BenefitsSection.jsx';
import Footer from '../components/Footer.jsx';

// Redesigned BriefReady landing page using warm ivory, deep violet, rich purple,
// soft lavender, and subtle gold accents. All CTAs remain connected to onStartAnalyse.
export default function HomePage({ onStartAnalyse }) {
  return (
    <div className="min-h-screen flex flex-col bg-ivory-50 text-plum-950">
      <Navbar onAnalyseClick={onStartAnalyse} />

      <main className="flex-1">
        <HeroSection onAnalyseClick={onStartAnalyse} />
        <BenefitsStrip />
        <HowItWorksSection />
        <FeaturesSection />
        <BeforeAfterSection />
        <BenefitsSection onAnalyseClick={onStartAnalyse} />
      </main>

      <Footer />
    </div>
  );
}
