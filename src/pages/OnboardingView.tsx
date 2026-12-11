import React, { useState } from 'react';
import { Building2, Briefcase, Wrench, Compass, ArrowRight } from 'lucide-react';
import { useAuth, UserRole } from '../firebase/authContext';
import { completeUserOnboarding } from '../firebase/kaptService';
import { Button, SurfaceCard } from '../design-system/components/Primitives';

type SelectableRole = Exclude<UserRole, 'super_admin'>;

export function OnboardingView({
  onComplete,
  onBrowseVisitor,
}: {
  onComplete: () => void;
  onBrowseVisitor: () => void;
}) {
  const { user, refreshProfile } = useAuth();
  const [selectedRole, setSelectedRole] = useState<SelectableRole | null>(null);
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [organisationName, setOrganisationName] = useState('');
  const [country, setCountry] = useState('Kenya');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [serviceLocations, setServiceLocations] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const roles: {
    id: SelectableRole;
    title: string;
    subtitle: string;
    commercial: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'organiser',
      title: "I'm an exhibition organiser",
      subtitle: 'Manage your exhibitions, invite exhibitors, and track engagement.',
      commercial: 'Free organiser workspace · 20% licence share',
      icon: <Building2 className="w-5 h-5 text-[#111315]" />,
    },
    {
      id: 'exhibitor',
      title: "I'm an exhibitor",
      subtitle: 'Prepare your stand, manage budgets, rentals, leads, and appointments.',
      commercial: '$100 per exhibition workspace',
      icon: <Briefcase className="w-5 h-5 text-[#111315]" />,
    },
    {
      id: 'partner',
      title: "I'm a service provider",
      subtitle: 'Receive and respond to quote requests for exhibition services.',
      commercial: 'Free listing · 10% commission on confirmed stand contracts',
      icon: <Wrench className="w-5 h-5 text-[#111315]" />,
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedRole) return;
    if (!organisationName.trim() || !country.trim()) {
      setErrorMsg('Please enter your organisation name and country.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await completeUserOnboarding({
        uid: user.uid,
        displayName: displayName.trim() || user.displayName || 'KAPT User',
        email: user.email || '',
        role: selectedRole,
        organisationName: organisationName.trim(),
        country: country.trim(),
        phone: phone.trim(),
        website: website.trim(),
        serviceLocations: serviceLocations.trim(),
        isSuperAdminEmail: user.email?.toLowerCase() === 'bensonporice@gmail.com',
      });
      await refreshProfile();
      onComplete();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not complete onboarding.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <p className="text-[13px] font-medium text-[#525866]">
          Welcome to KAPT · Guided Role Onboarding
        </p>
        <h1 className="font-display text-[32px] font-semibold tracking-[-0.025em] text-[#111315] mt-1">
          How are you participating?
        </h1>
        <p className="text-[15px] text-[#525866] mt-2">
          Select your primary role to configure your multi-tenant workspace. Visitors can browse without an account.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {roles.map((r) => {
          const active = selectedRole === r.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRole(r.id)}
              className={`text-left p-6 rounded-[20px] border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] ${
                active
                  ? 'bg-white border-[#111315] shadow-[0_4px_16px_rgba(17,19,21,0.06)]'
                  : 'bg-white border-[#E5E7EB]/85 hover:border-[#111315]/30'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="p-2.5 rounded-[10px] bg-[#F6F7F9] border border-[#E5E7EB]/70">
                  {r.icon}
                </span>
                <span className="text-[12px] text-[#525866]">{r.commercial}</span>
              </div>
              <div className="font-display text-[17px] font-semibold text-[#111315]">
                {r.title}
              </div>
              <p className="text-[13px] text-[#525866] mt-1.5 leading-relaxed">
                {r.subtitle}
              </p>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onBrowseVisitor}
          className="text-left p-6 rounded-[20px] border border-[#E5E7EB]/85 bg-white hover:border-[#111315]/30 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="p-2.5 rounded-[10px] bg-[#F6F7F9] border border-[#E5E7EB]/70">
              <Compass className="w-5 h-5 text-[#111315]" />
            </span>
            <span className="text-[12px] text-[#525866]">No registration required</span>
          </div>
          <div className="font-display text-[17px] font-semibold text-[#111315]">
            I'm a visitor
          </div>
          <p className="text-[13px] text-[#525866] mt-1.5 leading-relaxed">
            Discover upcoming exhibitions and connect with stands directly in your browser.
          </p>
        </button>
      </div>

      {selectedRole && (
        <SurfaceCard>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <h2 className="font-display text-[18px] font-semibold text-[#111315]">
                Complete your {selectedRole} details
              </h2>
              <p className="text-[13px] text-[#525866] mt-0.5">
                Contact details are stored in a private, owner-only subcollection.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#DC2626]">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1.5" htmlFor="onb-name">
                  Contact person
                </label>
                <input
                  id="onb-name"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1.5" htmlFor="onb-org">
                  Organisation / company name
                </label>
                <input
                  id="onb-org"
                  required
                  value={organisationName}
                  onChange={(e) => setOrganisationName(e.target.value)}
                  placeholder="e.g. East Africa Aviation Forum"
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1.5" htmlFor="onb-country">
                  Country
                </label>
                <input
                  id="onb-country"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1.5" htmlFor="onb-phone">
                  Telephone number (optional)
                </label>
                <input
                  id="onb-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 700 000 000"
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>

              <div className={selectedRole === 'partner' ? '' : 'sm:col-span-2'}>
                <label className="block text-[12px] font-medium text-[#525866] mb-1.5" htmlFor="onb-web">
                  Official website (optional)
                </label>
                <input
                  id="onb-web"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://company.com"
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>

              {selectedRole === 'partner' && (
                <div>
                  <label className="block text-[12px] font-medium text-[#525866] mb-1.5" htmlFor="onb-loc">
                    Service locations
                  </label>
                  <input
                    id="onb-loc"
                    value={serviceLocations}
                    onChange={(e) => setServiceLocations(e.target.value)}
                    placeholder="Nairobi, Dubai, Johannesburg"
                    className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Creating account...' : selectedRole === 'exhibitor' ? 'Create exhibitor account' : 'Submit for verification'}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </form>
        </SurfaceCard>
      )}
    </div>
  );
}
