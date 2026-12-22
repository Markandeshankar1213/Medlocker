import { Link } from 'react-router-dom';
import {
  Stethoscope,
  Shield,
  Sparkles,
  QrCode,
  Brain,
  FileCheck2,
  LogIn,
  UserPlus,
  Lock,
  CheckCircle2
} from 'lucide-react';
import InstallAppButton from '../components/InstallAppButton';

const Landing = () => {
  const ICON_CONTAINER_CLASS = {
    blue: 'icon-container-blue',
    purple: 'icon-container-purple',
    pink: 'icon-container-pink',
    green: 'icon-container-green'
  };

  const features = [
    {
      icon: Shield,
      color: 'blue',
      title: 'Tamper-Evident Records',
      description:
        'Every prescription is protected internally with integrity checks so unauthorized edits are immediately detected.'
    },
    {
      icon: FileCheck2,
      color: 'purple',
      title: 'Verified Prescriptions',
      description:
        'All issued and dispensed prescriptions remain linked and auditable behind the scenes with zero technical clutter.'
    },
    {
      icon: Brain,
      color: 'pink',
      title: 'AI Health Summaries',
      description:
        'Generate concise patient history summaries and public health insights automatically.'
    },
    {
      icon: QrCode,
      color: 'green',
      title: 'Instant QR Lookup',
      description:
        'Patients share a unique QR identifier so doctors and pharmacies can quickly locate and verify active prescriptions.'
    }
  ];

  const steps = [
    {
      number: '01',
      title: 'Patient Profile & QR',
      description: 'Patients register, manage allergies and emergency details, and receive a unique QR code.'
    },
    {
      number: '02',
      title: 'Doctor Prescribes',
      description: 'Doctors look up the patient via QR, review AI history summaries, and issue verified prescriptions.'
    },
    {
      number: '03',
      title: 'Pharmacy Verifies & Dispenses',
      description: 'Pharmacies confirm active prescriptions, view allergy alerts, and record dispensing securely.'
    }
  ];

  return (
    <div className="min-h-screen relative z-10 flex flex-col">
      {/* Top Navbar */}
      <nav className="navbar-glass">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="icon-container-blue animate-pulse-glow p-2.5 sm:p-3">
              <Stethoscope className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-none">MedLocker</h1>
              <p className="text-[10px] text-blue-600 uppercase tracking-widest mt-0.5">Healthcare</p>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-8 text-sm text-slate-600">
            <a href="#features" className="hover:text-slate-900 transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-slate-900 transition-colors">How It Works</a>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <InstallAppButton className="btn-glass py-2 px-3 text-xs sm:text-sm hidden sm:inline-flex" />
            <Link to="/login" className="btn-glass py-2 px-3.5 sm:px-4 text-xs sm:text-sm">
              <LogIn className="w-4 h-4" />
              Login
            </Link>
            <Link to="/register" className="btn-glass-primary py-2 px-4 text-sm hidden md:inline-flex">
              <UserPlus className="w-4 h-4" />
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-12 sm:pt-20 sm:pb-16 lg:pt-28 lg:pb-24 w-full">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-full bg-slate-100 border border-slate-200 mb-6 sm:mb-8">
            <Sparkles className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span className="text-xs sm:text-sm text-slate-900 font-medium">
              Verified Digital Prescriptions &amp; AI Summaries
            </span>
          </div>

          <h2 className="text-3xl sm:text-6xl font-extrabold text-slate-900 leading-tight tracking-tight mb-5 sm:mb-6">
            Digital Health Records,{' '}
            <span className="text-gradient">Secured &amp; Verified</span>
          </h2>

          <p className="text-sm sm:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
            MedLocker connects patients, doctors, pharmacies, and administrators on one
            tamper-evident platform with verified prescriptions, QR lookup, and AI insights.
          </p>

          {/* Mobile-only Install App CTA */}
          <div className="mt-8 sm:hidden flex justify-center">
            <InstallAppButton className="btn-glass-primary py-3 px-6 text-sm w-full max-w-xs" />
          </div>

          {/* Highlight Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-10 sm:mt-16">
            {[
              { value: 'Verified', label: 'Tamper-Evident' },
              { value: 'Roles', label: 'Access Control' },
              { value: 'QR', label: 'Patient Lookup' },
              { value: 'AI', label: 'Health Insights' }
            ].map((item) => (
              <div key={item.label} className="glass p-4 text-center">
                <p className="text-xl sm:text-2xl font-bold text-slate-900">{item.value}</p>
                <p className="text-xs text-slate-500 mt-1">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-7xl mx-auto px-6 py-16 w-full scroll-mt-20">
        <div className="text-center mb-12">
          <h3 className="text-3xl font-bold text-slate-900 mb-3">Built for Trusted Care</h3>
          <p className="text-slate-500 max-w-xl mx-auto">
            Everything needed to issue, share, verify, and audit digital prescriptions cleanly.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature) => (
            <div key={feature.title} className="glass-gradient-border p-6 hover:border-slate-300 transition-colors">
              <div className={`${ICON_CONTAINER_CLASS[feature.color] || 'icon-container-blue'} w-fit mb-5`}>
                <feature.icon className="w-5 h-5" />
              </div>
              <h4 className="text-lg font-bold text-slate-900 mb-2">{feature.title}</h4>
              <p className="text-sm text-slate-500 leading-relaxed">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-6 py-16 w-full scroll-mt-20">
        <div className="glass-strong p-8 sm:p-12">
          <div className="text-center mb-12">
            <h3 className="text-3xl font-bold text-slate-900 mb-3">How It Works</h3>
            <p className="text-slate-500">Three simple steps from consultation to dispensing.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {steps.map((step) => (
              <div key={step.number} className="relative">
                <div className="text-4xl font-extrabold text-gradient-blue mb-4">{step.number}</div>
                <h4 className="text-xl font-bold text-slate-900 mb-2">{step.title}</h4>
                <p className="text-sm text-slate-600 leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5" />
            <span>MedLocker • Role-Based Digital Prescriptions</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Tamper-Evident Protection
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
