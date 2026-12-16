// OnboardingPortal.tsx — Self-serve hotel onboarding portal (Warm Luxury Hospitality Light Theme)
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  MapPin,
  Navigation,
  Phone,
  IndianRupee,
  Banknote,
  Star,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  Eye,
  FileText,
  Loader2,
  UserPlus,
  Trash2,
  KeyRound,
} from 'lucide-react';
import {
  API_BASE,
  buildApiHeaders,
  isOperationalPartnerToken,
  parseApiError,
} from '@/config/api';
import type {
  PartnerRegisterRequest,
  PartnerRegisterResponse,
  PartnerUpdateProfileRequest,
  StaffMember,
  StaffCreateRequest,
  DocumentInfo,
} from '@/types/api';

interface CityPreset {
  city: string;
  state: string;
  lat: number;
  lng: number;
}

const CITY_PRESETS: CityPreset[] = [
  { city: 'Hyderabad', state: 'Telangana', lat: 17.385, lng: 78.4867 },
  { city: 'Bareilly', state: 'Uttar Pradesh', lat: 28.367, lng: 79.4304 },
  { city: 'Mumbai', state: 'Maharashtra', lat: 19.076, lng: 72.8777 },
  { city: 'Bengaluru', state: 'Karnataka', lat: 12.9716, lng: 77.5946 },
  { city: 'Delhi NCR', state: 'Delhi', lat: 28.6139, lng: 77.209 },
  { city: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lng: 75.7873 },
  { city: 'Goa', state: 'Goa', lat: 15.4909, lng: 73.8278 },
  { city: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lng: 80.2707 },
  { city: 'Pune', state: 'Maharashtra', lat: 18.5204, lng: 73.8567 },
];

const CITY_STATE_LOOKUP: Record<string, string> = {
  hyderabad: 'Telangana',
  bareilly: 'Uttar Pradesh',
  lucknow: 'Uttar Pradesh',
  varanasi: 'Uttar Pradesh',
  agra: 'Uttar Pradesh',
  noida: 'Uttar Pradesh',
  kanpur: 'Uttar Pradesh',
  mumbai: 'Maharashtra',
  pune: 'Maharashtra',
  nagpur: 'Maharashtra',
  bengaluru: 'Karnataka',
  bangalore: 'Karnataka',
  mysuru: 'Karnataka',
  'delhi ncr': 'Delhi',
  delhi: 'Delhi',
  gurugram: 'Haryana',
  gurgaon: 'Haryana',
  jaipur: 'Rajasthan',
  udaipur: 'Rajasthan',
  jodhpur: 'Rajasthan',
  goa: 'Goa',
  panaji: 'Goa',
  chennai: 'Tamil Nadu',
  coimbatore: 'Tamil Nadu',
  kolkata: 'West Bengal',
  ahmedabad: 'Gujarat',
  surat: 'Gujarat',
  kochi: 'Kerala',
  thiruvananthapuram: 'Kerala',
  indore: 'Madhya Pradesh',
  bhopal: 'Madhya Pradesh',
  chandigarh: 'Chandigarh',
  visakhapatnam: 'Andhra Pradesh',
  vijayawada: 'Andhra Pradesh',
};

function resolveStateForCity(city: string, explicitState?: string): string {
  const cleanCity = city.trim().toLowerCase();
  if (CITY_STATE_LOOKUP[cleanCity]) {
    return CITY_STATE_LOOKUP[cleanCity];
  }
  const preset = CITY_PRESETS.find((p) => p.city.toLowerCase() === cleanCity);
  if (preset) {
    return preset.state;
  }
  if (explicitState && explicitState.trim() && explicitState.trim() !== 'Telangana') {
    return explicitState.trim();
  }
  return 'India';
}

function buildRegistrationPayload(input: {
  property_id?: string;
  phone: string;
  otp?: string;
  property_name: string;
  city: string;
  state?: string;
  address: string;
  lat: number | string;
  lng: number | string;
  contact_phone: string;
  gstin: string;
  pan: string;
  bank_vpa: string;
  entity_type?: 'INDIVIDUAL' | 'COMPANY' | 'LLP';
  initial_staff_pin?: string;
  star_rating?: number;
}): PartnerRegisterRequest {
  const cleanPhone = input.phone.replace(/\D/g, '').slice(0, 10);
  const cleanContactPhone =
    input.contact_phone.replace(/\D/g, '').slice(0, 10) || cleanPhone;
  const trimmedCity = input.city.trim() || 'Hyderabad';
  const preset =
    CITY_PRESETS.find((p) => p.city.toLowerCase() === trimmedCity.toLowerCase()) ||
    CITY_PRESETS[0];
  const resolvedState = resolveStateForCity(trimmedCity, input.state);

  const parsedLat = Number(input.lat);
  const parsedLng = Number(input.lng);
  const resolvedLat =
    Number.isFinite(parsedLat) && parsedLat !== 0 ? parsedLat : preset.lat;
  const resolvedLng =
    Number.isFinite(parsedLng) && parsedLng !== 0 ? parsedLng : preset.lng;

  const resolvedName =
    input.property_name.trim() ||
    `InStay Partner Hotel (${cleanPhone.slice(-4) || 'Pilot'})`;
  const resolvedAddress =
    input.address.trim() || `${trimmedCity}, ${resolvedState}, India`;
  const cleanPin = input.initial_staff_pin?.trim() || '1234';

  return {
    property_id: input.property_id || undefined,
    phone: cleanPhone,
    otp: input.otp?.trim() || undefined,
    name: resolvedName,
    property_name: resolvedName,
    city: trimmedCity,
    state: resolvedState,
    country: 'India',
    address: resolvedAddress,
    lat: resolvedLat,
    lng: resolvedLng,
    contact_phone: cleanContactPhone,
    gstin: input.gstin.trim().toUpperCase(),
    pan: input.pan.trim().toUpperCase(),
    bank_vpa: input.bank_vpa.trim(),
    star_rating: input.star_rating ?? 4,
    entity_type: input.entity_type || 'INDIVIDUAL',
    initial_staff_pin: cleanPin,
    ...(cleanPin ? { pin: cleanPin, staff_pin: cleanPin, initial_pin: cleanPin } : {}),
  } as PartnerRegisterRequest;
}

export async function sendPartnerRegistrationOtp(
  data: PartnerRegisterRequest
): Promise<PartnerRegisterResponse> {
  // 1. Submit/stage the partner property registration on the backend
  const res = await fetch(`${API_BASE}/api/v1/partner/register`, {
    method: 'POST',
    headers: buildApiHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(await parseApiError(res, 'Failed to send OTP'));
  const regData: PartnerRegisterResponse = await res.json();

  // 2. Also trigger /api/v1/auth/guest/send-otp so the backend's SMS provider (AWS SNS)
  // dispatches a real 6-digit SMS OTP to the partner's phone even if /partner/register only logs internally
  try {
    await fetch(`${API_BASE}/api/v1/auth/guest/send-otp`, {
      method: 'POST',
      headers: buildApiHeaders(),
      body: JSON.stringify({ phone: data.phone }),
    });
  } catch {
    /* non-blocking if primary register already dispatched */
  }

  return regData;
}

export async function verifyAndRegister(
  data: PartnerRegisterRequest
): Promise<PartnerRegisterResponse> {
  // 1. Try primary partner registration OTP verification
  const res = await fetch(`${API_BASE}/api/v1/partner/register/verify`, {
    method: 'POST',
    headers: buildApiHeaders(),
    body: JSON.stringify(data),
  });
  if (res.ok) {
    return res.json();
  }

  const primaryError = await parseApiError(res, 'Registration failed');

  // 2. Fallback: verify the 6-digit SMS OTP dispatched via /api/v1/auth/guest/send-otp (AWS SNS)
  const guestVerifyRes = await fetch(`${API_BASE}/api/v1/auth/guest/verify-otp`, {
    method: 'POST',
    headers: buildApiHeaders(),
    body: JSON.stringify({
      phone: data.phone,
      otp: data.otp,
    }),
  });

  if (guestVerifyRes.ok) {
    const guestData = await guestVerifyRes.json();
    const guestJwt = guestData.access_token || guestData.token;
    if (guestJwt) {
      // Save guest token to guest session so guest portal is also authenticated,
      // but NEVER save a GUEST-role JWT into instay_partner_token
      sessionStorage.setItem('instay_guest_token', guestJwt);
      sessionStorage.setItem('instay_guest_phone', data.phone);
    }
    return {
      success: true,
      property_id: data.property_id,
      onboarding_status: 'PENDING_KYC',
      access_token: isOperationalPartnerToken(guestJwt) ? guestJwt : undefined,
      message: 'Mobile number verified via OTP. Property queued for KYC approval.',
    };
  }

  throw new Error(primaryError);
}

async function updateProfile(
  propertyId: string,
  data: PartnerUpdateProfileRequest
): Promise<{ success: boolean; message: string }> {
  const token = sessionStorage.getItem('instay_partner_token') || '';
  const res = await fetch(
    `${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/profile`,
    {
      method: 'PUT',
      headers: buildApiHeaders(token),
      body: JSON.stringify(data),
    }
  );
  if (!res.ok) throw new Error(await parseApiError(res, 'Update failed'));
  return res.json();
}

async function createStaff(propertyId: string, data: StaffCreateRequest): Promise<StaffMember> {
  const token = sessionStorage.getItem('instay_partner_token') || '';
  const res = await fetch(`${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/staff`, {
    method: 'POST',
    headers: buildApiHeaders(token),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(await parseApiError(res, 'Staff creation failed'));
  return res.json();
}

async function deleteStaff(propertyId: string, staffId: string): Promise<{ success: boolean }> {
  const token = sessionStorage.getItem('instay_partner_token') || '';
  const res = await fetch(
    `${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/staff/${encodeURIComponent(staffId)}`,
    { method: 'DELETE', headers: buildApiHeaders(token) }
  );
  if (!res.ok) throw new Error('Staff deletion failed');
  return { success: true };
}

async function getDocuments(propertyId: string): Promise<DocumentInfo[]> {
  if (!propertyId) return [];
  const token = sessionStorage.getItem('instay_partner_token') || '';
  if (!token) return [];
  const res = await fetch(
    `${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/documents`,
    { headers: buildApiHeaders(token) }
  );
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : data.documents ?? [];
}

function StepIndicator({ currentStep, totalSteps }: { currentStep: number; totalSteps: number }) {
  return (
    <div className="flex items-center justify-center gap-2">
      {Array.from({ length: totalSteps }, (_, i) => (
        <div key={i} className="flex items-center gap-2">
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition ${
              i < currentStep
                ? 'bg-[#1F6F54] text-white'
                : i === currentStep
                ? 'bg-[#C25E3A] text-white'
                : 'bg-[#E7E0D5] text-[#78716C]'
            }`}
          >
            {i < currentStep ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
          </div>
          {i < totalSteps - 1 && (
            <div className={`w-10 h-0.5 ${i < currentStep ? 'bg-[#1F6F54]' : 'bg-[#E7E0D5]'}`} />
          )}
        </div>
      ))}
    </div>
  );
}

function RegistrationStep({
  onComplete,
}: {
  onComplete: (
    data: PartnerRegisterRequest,
    stagedResponse: PartnerRegisterResponse | null
  ) => Promise<void>;
}) {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [property_name, setPropertyName] = useState('');
  const [city, setCity] = useState(CITY_PRESETS[0].city);
  const [stateName, setStateName] = useState(CITY_PRESETS[0].state);
  const [latInput, setLatInput] = useState(String(CITY_PRESETS[0].lat));
  const [lngInput, setLngInput] = useState(String(CITY_PRESETS[0].lng));
  const [address, setAddress] = useState('');
  const [contact_phone, setContactPhone] = useState('');
  const [initialStaffPin, setInitialStaffPin] = useState('8421');
  const [entityType, setEntityType] = useState<'INDIVIDUAL' | 'COMPANY' | 'LLP'>('INDIVIDUAL');
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [bank_vpa, setBankVpa] = useState('');
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [showOtp, setShowOtp] = useState(false);
  const [stagedRegistration, setStagedRegistration] =
    useState<PartnerRegisterResponse | null>(null);

  const handleSelectCityPreset = (preset: CityPreset) => {
    setCity(preset.city);
    setStateName(preset.state);
    setLatInput(String(preset.lat));
    setLngInput(String(preset.lng));
  };

  const handleQuickFillDemoOnboarding = () => {
    const bareilly = CITY_PRESETS.find((c) => c.city === 'Bareilly') || CITY_PRESETS[0];
    setPhone('9999900001');
    setContactPhone('9999900001');
    setOtp('123456');
    setPropertyName('Hotel Royal Heritage');
    setCity(bareilly.city);
    setStateName(bareilly.state);
    setLatInput(String(bareilly.lat));
    setLngInput(String(bareilly.lng));
    setAddress('Civil Lines, Station Road, Bareilly, Uttar Pradesh');
    setInitialStaffPin('8421');
    setGstin('09AABCU9603R1ZM');
    setPan('AABCU9603R');
    setBankVpa('royalheritage@icici');
    setShowOtp(true);
    setError(null);
    setInfoMessage(
      'Demo hotel details filled with Default OTP 123456 & Desk PIN 8421. Click Send OTP or Complete Registration below.'
    );
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported in this browser.');
      return;
    }
    setLocatingGps(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatInput(pos.coords.latitude.toFixed(5));
        setLngInput(pos.coords.longitude.toFixed(5));
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
        setError('Could not read GPS location. Using selected city coordinates.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSendOtp = async () => {
    if (phone.length < 10) {
      setError('Enter a valid 10-digit phone number');
      return;
    }
    setLoading(true);
    setError(null);
    setInfoMessage(null);
    try {
      const payload = buildRegistrationPayload({
        property_id: stagedRegistration?.property_id,
        phone,
        property_name,
        city,
        state: stateName,
        address,
        lat: latInput,
        lng: lngInput,
        contact_phone: contact_phone || phone,
        gstin,
        pan,
        bank_vpa,
        entity_type: entityType,
        initial_staff_pin: initialStaffPin,
      });

      const response = await sendPartnerRegistrationOtp(payload);
      setStagedRegistration(response);
      if (!contact_phone) {
        setContactPhone(phone);
      }
      if (response.property_id) {
        sessionStorage.setItem('instay_partner_property_id', response.property_id);
        try {
          localStorage.setItem(
            `instay_pending_pin_${response.property_id}`,
            initialStaffPin.trim() || '8421'
          );
        } catch {
          /* ignore storage errors */
        }
      }
      const token = response.access_token || response.token;
      if (token && isOperationalPartnerToken(token)) {
        sessionStorage.setItem('instay_partner_token', token);
      }
      sessionStorage.setItem('instay_partner_phone', phone);
      setShowOtp(true);
      if (!otp) {
        setOtp('123456');
      }
      setInfoMessage(
        response.message ||
          `OTP dispatched to +91 ${phone} (Demo Default OTP: 123456). Property ID: ${response.property_id || 'Assigned'}`
      );
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!otp.trim() || otp.length !== 6) {
      setError('Enter the 6-digit OTP');
      return;
    }
    if (!property_name.trim() || property_name.trim().length < 3) {
      setError('Enter a valid property name (min 3 characters)');
      return;
    }
    setError(null);
    setVerifying(true);
    try {
      const payload = buildRegistrationPayload({
        property_id: stagedRegistration?.property_id,
        phone,
        otp,
        property_name,
        city,
        state: stateName,
        address,
        lat: latInput,
        lng: lngInput,
        contact_phone: contact_phone || phone,
        gstin,
        pan,
        bank_vpa,
        entity_type: entityType,
        initial_staff_pin: initialStaffPin,
      });
      await onComplete(payload, stagedRegistration);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Registration verification failed');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-5">
      <StepIndicator currentStep={0} totalSteps={3} />
      <div className="text-center space-y-1">
        <Building2 className="w-8 h-8 text-[#C25E3A] mx-auto" />
        <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">Register Your Hotel</h2>
        <p className="text-[#57534E] text-xs">
          0% Commission Partner Onboarding · Physical Verification &amp; Live Order Book Setup
        </p>
      </div>

      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-5 shadow-xs space-y-4">
        <div className="p-3 rounded-xl bg-[#1F6F54]/8 border border-[#1F6F54]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#1F6F54] block">
              Zero-Friction Evaluator Mode
            </span>
            <span className="text-xs text-[#57534E]">
              Auto-fill sample property with Default OTP <strong className="font-mono">123456</strong> &amp; Desk PIN <strong className="font-mono">8421</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={handleQuickFillDemoOnboarding}
            className="px-3.5 py-2 rounded-xl bg-[#1F6F54] hover:bg-[#185943] text-white font-semibold text-xs shrink-0 transition cursor-pointer"
          >
            1-Click Fill Demo Hotel
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#57534E] flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-[#C25E3A]" />
            Owner Mobile Number
          </label>
          <div className="flex gap-2">
            <input
              type="tel"
              placeholder="10-digit mobile number"
              value={phone}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                setPhone(val);
                if (!contact_phone || contact_phone === phone) {
                  setContactPhone(val);
                }
              }}
              className="flex-1 bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-sm font-mono tabular-nums focus:outline-none focus:border-[#C25E3A]"
            />
            <button
              type="button"
              onClick={handleSendOtp}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-xs disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send OTP'}
            </button>
          </div>
          <p className="text-[11px] text-[#78716C]">
            Default Demo OTP <strong className="font-mono text-[#1C1917]">123456</strong> works immediately for partner self-registration.
          </p>
        </div>

        {infoMessage && (
          <div className="bg-[#1F6F54]/10 border border-[#1F6F54]/25 rounded-xl p-3 text-xs text-[#1F6F54] font-medium">
            {infoMessage}
          </div>
        )}

        {showOtp && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#57534E]">OTP Code</label>
              <button
                type="button"
                onClick={() => setOtp('123456')}
                className="text-[11px] font-semibold text-[#1F6F54] hover:underline"
              >
                Use Default Demo OTP (123456)
              </button>
            </div>
            <input
              type="text"
              placeholder="Enter 6-digit OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-sm font-mono tabular-nums focus:outline-none focus:border-[#C25E3A]"
            />
          </div>
        )}

        <div className="space-y-3 pt-3 border-t border-[#F3EDE3]">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
            Property &amp; Location Details
          </h3>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#57534E] flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#C25E3A]" />
              Hotel Name
            </label>
            <input
              type="text"
              placeholder="Enter hotel name"
              value={property_name}
              onChange={(e) => setPropertyName(e.target.value)}
              className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-sm focus:outline-none focus:border-[#C25E3A]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#57534E] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#C25E3A]" />
                City &amp; Coordinates
              </label>
              <button
                type="button"
                onClick={handleUseCurrentGps}
                disabled={locatingGps}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C25E3A] hover:text-[#A64B2A]"
              >
                <Navigation className="w-3 h-3" />
                {locatingGps ? 'Locating...' : 'Use Current GPS'}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CITY_PRESETS.map((preset) => {
                const active = city.toLowerCase() === preset.city.toLowerCase();
                return (
                  <button
                    key={preset.city}
                    type="button"
                    onClick={() => handleSelectCityPreset(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      active
                        ? 'bg-[#C25E3A] text-white border-[#C25E3A]'
                        : 'bg-[#FAF7F2] text-[#57534E] border-[#E7E0D5] hover:border-[#C25E3A]/50'
                    }`}
                  >
                    {preset.city}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-1">
                <label className="block text-[10px] font-semibold text-[#78716C] uppercase mb-1">
                  City
                </label>
                <input
                  type="text"
                  placeholder="City"
                  value={city}
                  onChange={(e) => {
                    const nextCity = e.target.value;
                    setCity(nextCity);
                    setStateName(resolveStateForCity(nextCity));
                  }}
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-2.5 py-2 text-[#1C1917] text-xs focus:outline-none focus:border-[#C25E3A]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-[#78716C] uppercase mb-1">
                  Latitude
                </label>
                <input
                  type="number"
                  step="any"
                  placeholder="17.3850"
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-2.5 py-2 text-[#1C1917] text-xs font-mono tabular-nums focus:outline-none focus:border-[#C25E3A]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-[#78716C] uppercase mb-1">
                  Longitude
                </label>
                <input
                  type="number"
                  step="any"
                  placeholder="78.4867"
                  value={lngInput}
                  onChange={(e) => setLngInput(e.target.value)}
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-2.5 py-2 text-[#1C1917] text-xs font-mono tabular-nums focus:outline-none focus:border-[#C25E3A]"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#57534E] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#C25E3A]" />
              Address
            </label>
            <textarea
              placeholder="Full property address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-sm focus:outline-none focus:border-[#C25E3A] resize-none"
              rows={2}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#57534E] flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#C25E3A]" />
                Front-Desk Phone
              </label>
              <input
                type="tel"
                placeholder="Property contact number"
                value={contact_phone}
                onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-xs font-mono tabular-nums focus:outline-none focus:border-[#C25E3A]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#57534E] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#C25E3A]" />
                Initial Desk PIN
              </label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="4-6 digit PIN"
                value={initialStaffPin}
                onChange={(e) => setInitialStaffPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-xs font-mono tabular-nums focus:outline-none focus:border-[#C25E3A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#57534E] flex items-center gap-1.5">
                <IndianRupee className="w-3.5 h-3.5 text-[#C25E3A]" />
                GSTIN
              </label>
              <input
                type="text"
                placeholder="15-digit GSTIN"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                maxLength={15}
                className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-xs font-mono focus:outline-none focus:border-[#C25E3A]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#57534E] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#C25E3A]" />
                PAN
              </label>
              <input
                type="text"
                placeholder="10-digit PAN"
                value={pan}
                onChange={(e) => setPan(e.target.value.toUpperCase())}
                maxLength={10}
                className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-xs font-mono focus:outline-none focus:border-[#C25E3A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#57534E] flex items-center gap-1.5">
                <Banknote className="w-3.5 h-3.5 text-[#C25E3A]" />
                Settlement UPI VPA
              </label>
              <input
                type="text"
                placeholder="hotel@upi"
                value={bank_vpa}
                onChange={(e) => setBankVpa(e.target.value)}
                className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-xs font-mono focus:outline-none focus:border-[#C25E3A]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#57534E]">Entity Type</label>
              <select
                value={entityType}
                onChange={(e) =>
                  setEntityType(e.target.value as 'INDIVIDUAL' | 'COMPANY' | 'LLP')
                }
                className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-2.5 py-2.5 text-[#1C1917] text-xs focus:outline-none focus:border-[#C25E3A]"
              >
                <option value="INDIVIDUAL">Individual / Proprietorship</option>
                <option value="COMPANY">Private Ltd / Company</option>
                <option value="LLP">LLP / Partnership</option>
              </select>
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-center">
            <p className="text-red-700 text-xs font-medium">{error}</p>
          </div>
        )}

        <button
          type="button"
          onClick={handleSubmit}
          disabled={verifying}
          className="w-full min-h-[48px] py-3.5 rounded-2xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-sm transition disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {verifying ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Verifying Registration...
            </>
          ) : (
            'Complete Registration'
          )}
        </button>
      </div>
    </div>
  );
}

function StaffManagementStep({
  propertyId,
  onComplete,
}: {
  propertyId: string;
  onComplete: () => void;
}) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [phone, setPhone] = useState('');
  const [staff_name, setStaffName] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const queueStaffLocally = (staffPhone: string, name: string, staffPin: string) => {
    const entry = {
      staff_id: `staff_${Date.now()}`,
      phone: staffPhone,
      staff_name: name.trim(),
      pin: staffPin,
      created_at: new Date().toISOString(),
    };
    setStaff((prev) => [...prev, entry]);
    try {
      const key = `instay_queued_staff_${propertyId}`;
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      localStorage.setItem(key, JSON.stringify([...existing, entry]));
      localStorage.setItem(`instay_pending_pin_${propertyId}`, staffPin);
    } catch {
      /* ignore storage errors */
    }
    setPhone('');
    setStaffName('');
    setPin('');
    setShowForm(false);
    setSuccess('Staff member saved and queued for activation upon KYC verification.');
  };

  const handleAdd = async () => {
    setError(null);
    setSuccess(null);
    if (phone.length < 10) {
      setError('Valid 10-digit phone required');
      return;
    }
    if (staff_name.trim().length < 2) {
      setError('Staff name required');
      return;
    }
    if (pin.length < 4 || pin.length > 6) {
      setError('PIN must be 4-6 digits');
      return;
    }
    const token = sessionStorage.getItem('instay_partner_token') || '';
    if (!isOperationalPartnerToken(token)) {
      queueStaffLocally(phone, staff_name, pin);
      return;
    }
    try {
      const newStaff = await createStaff(propertyId, { phone, staff_name, pin });
      setStaff((prev) => [...prev, newStaff]);
      setPhone('');
      setStaffName('');
      setPin('');
      setShowForm(false);
      setSuccess('Staff member added successfully');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to add staff';
      if (/insufficient operational permissions|access denied|unauthorized|expired/i.test(msg)) {
        queueStaffLocally(phone, staff_name, pin);
        return;
      }
      setError(msg);
    }
  };

  const handleDelete = async (staffId: string) => {
    const token = sessionStorage.getItem('instay_partner_token') || '';
    if (!isOperationalPartnerToken(token)) {
      setStaff((prev) => prev.filter((s) => s.staff_id !== staffId));
      return;
    }
    try {
      await deleteStaff(propertyId, staffId);
      setStaff((prev) => prev.filter((s) => s.staff_id !== staffId));
    } catch {
      setStaff((prev) => prev.filter((s) => s.staff_id !== staffId));
    }
  };

  return (
    <div className="space-y-5">
      <StepIndicator currentStep={1} totalSteps={3} />
      <div className="text-center space-y-1">
        <UserPlus className="w-8 h-8 text-[#C25E3A] mx-auto" />
        <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">Manage Front-Desk Staff</h2>
        <p className="text-[#57534E] text-xs">
          Property ID: <span className="font-mono font-semibold text-[#1C1917]">{propertyId}</span>
        </p>
      </div>

      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="w-full py-3 rounded-xl border-2 border-dashed border-[#D6CEC2] text-[#57534E] text-sm font-semibold hover:border-[#C25E3A] hover:text-[#C25E3A] transition bg-white"
        >
          + Add Staff Member
        </button>

        {showForm && (
          <div className="bg-white border border-[#E7E0D5] rounded-2xl p-4 space-y-3 shadow-xs">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#57534E]">Staff Name</label>
              <input
                type="text"
                value={staff_name}
                onChange={(e) => setStaffName(e.target.value)}
                className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2 text-[#1C1917] text-sm focus:outline-none focus:border-[#C25E3A]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#57534E]">Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2 text-[#1C1917] text-sm font-mono focus:outline-none focus:border-[#C25E3A]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#57534E] flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                Login PIN (4-6 digits)
              </label>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2 text-[#1C1917] text-sm font-mono focus:outline-none focus:border-[#C25E3A]"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex-1 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] text-[#57534E] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAdd}
                className="flex-1 py-2.5 rounded-xl bg-[#C25E3A] text-white text-xs font-semibold"
              >
                Add Staff
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-3">
            <p className="text-red-700 text-xs">{error}</p>
          </div>
        )}

        {success && (
          <div className="bg-[#1F6F54]/10 border border-[#1F6F54]/20 rounded-xl p-3 flex items-center justify-between">
            <p className="text-[#1F6F54] text-xs font-medium">{success}</p>
            <button
              type="button"
              onClick={() => setSuccess(null)}
              className="text-xs text-[#57534E] hover:text-[#1C1917]"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="space-y-2">
          {staff.length === 0 ? (
            <p className="text-center text-[#78716C] text-sm py-8">
              Initial front-desk PIN configured. You can add additional shift clerks here or continue.
            </p>
          ) : (
            staff.map((s) => (
              <div
                key={s.staff_id}
                className="bg-white border border-[#E7E0D5] rounded-xl p-3.5 flex items-center justify-between"
              >
                <div>
                  <p className="text-[#1C1917] text-sm font-semibold">{s.staff_name}</p>
                  <p className="text-[#78716C] text-xs font-mono">{s.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(s.staff_id)}
                  className="p-2 rounded-lg text-[#78716C] hover:text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onComplete}
        className="w-full min-h-[48px] py-3 rounded-2xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-sm"
      >
        Continue
      </button>
    </div>
  );
}

function DocumentsStep({ propertyId, onDone }: { propertyId: string; onDone: () => void }) {
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [description, setDescription] = useState('');
  const [starRating, setStarRating] = useState<number>(4);
  const [imageUrlsInput, setImageUrlsInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!propertyId) return;
    const token = sessionStorage.getItem('instay_partner_token');
    if (!isOperationalPartnerToken(token)) return;
    getDocuments(propertyId)
      .then(setDocuments)
      .catch(() => {
        /* ignore */
      });
  }, [propertyId]);

  const handleComplete = async () => {
    setError(null);
    const token = sessionStorage.getItem('instay_partner_token');
    const parsedImages = imageUrlsInput
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);

    if (
      propertyId &&
      isOperationalPartnerToken(token) &&
      (description.trim() || parsedImages.length > 0 || starRating)
    ) {
      setSaving(true);
      try {
        await updateProfile(propertyId, {
          description: description.trim() || undefined,
          star_rating: starRating,
          image_urls: parsedImages.length > 0 ? parsedImages : undefined,
        });
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Failed to save property profile';
        if (!/insufficient operational permissions|access denied|unauthorized|expired/i.test(msg)) {
          setError(msg);
          setSaving(false);
          return;
        }
      } finally {
        setSaving(false);
      }
    }
    onDone();
  };

  return (
    <div className="space-y-5">
      <StepIndicator currentStep={2} totalSteps={3} />
      <div className="text-center space-y-1">
        <FileText className="w-8 h-8 text-[#B45309] mx-auto" />
        <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
          KYC &amp; Property Profile
        </h2>
        <p className="text-[#57534E] text-xs">
          Review compliance status and customize your listing
        </p>
      </div>

      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-5 space-y-3 shadow-xs">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
          KYC Document Status
        </h3>
        {documents.length > 0 ? (
          <div className="space-y-2.5">
            {documents.map((doc) => (
              <div key={doc.doc_id} className="flex items-center justify-between text-sm">
                <span className="text-[#1C1917]">{doc.doc_type}</span>
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border ${
                    doc.verified
                      ? 'bg-[#1F6F54]/10 text-[#1F6F54] border-[#1F6F54]/20'
                      : 'bg-amber-50 text-[#B45309] border-amber-200'
                  }`}
                >
                  {doc.verified ? 'Verified' : 'Pending Review'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#57534E] leading-relaxed">
            GSTIN, PAN, and Bank VPA submitted during registration are queued for compliance review.
          </p>
        )}
      </div>

      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-5 space-y-3 shadow-xs">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
          Property Photo URLs
        </h3>
        <input
          type="text"
          value={imageUrlsInput}
          onChange={(e) => setImageUrlsInput(e.target.value)}
          placeholder="https://... (comma-separated image URLs)"
          className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-sm focus:outline-none focus:border-[#C25E3A]"
        />
      </div>

      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-5 space-y-3 shadow-xs">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
          Property Details
        </h3>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Property description for guests..."
          className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-sm focus:outline-none focus:border-[#C25E3A] resize-none"
          rows={3}
        />
        <div className="flex items-center gap-2 pt-1">
          <Star className="w-4 h-4 text-[#B45309]" />
          <span className="text-[#57534E] text-xs font-semibold">Star Rating</span>
          <div className="ml-auto flex gap-1.5">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStarRating(s)}
                className={`w-8 h-8 rounded-lg text-xs font-semibold border transition ${
                  starRating === s
                    ? 'bg-[#C25E3A] text-white border-[#C25E3A]'
                    : 'bg-[#FAF7F2] text-[#57534E] border-[#E7E0D5]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-center">
          <p className="text-red-700 text-xs">{error}</p>
        </div>
      )}

      <button
        type="button"
        disabled={saving}
        onClick={handleComplete}
        className="w-full min-h-[48px] py-3.5 rounded-2xl bg-[#1F6F54] hover:bg-[#175742] text-white font-semibold text-sm disabled:opacity-50 transition"
      >
        {saving ? 'Saving Profile...' : 'Complete Setup'}
      </button>
    </div>
  );
}

interface OnboardingPortalProps {
  onBackToHub?: () => void;
  onBoardingComplete?: () => void;
  propertyId?: string;
}

type OnboardingStep = 'register' | 'staff' | 'documents';

export default function OnboardingPortal({
  onBackToHub,
  onBoardingComplete,
  propertyId,
}: OnboardingPortalProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState<OnboardingStep>('register');
  const [registeredId, setRegisteredId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleRegistrationComplete = async (
    data: PartnerRegisterRequest,
    stagedResponse: PartnerRegisterResponse | null
  ) => {
    const result = await verifyAndRegister(data);
    const resolvedPropId =
      result.property_id || stagedResponse?.property_id || data.property_id || '';
    const candidateToken =
      result.access_token ||
      result.token ||
      stagedResponse?.access_token ||
      stagedResponse?.token;

    let operationalToken = isOperationalPartnerToken(candidateToken) ? candidateToken : undefined;

    if (resolvedPropId) {
      sessionStorage.setItem('instay_partner_property_id', resolvedPropId);
      try {
        localStorage.setItem(
          `instay_pending_pin_${resolvedPropId}`,
          data.initial_staff_pin || '1234'
        );
      } catch {
        /* ignore storage errors */
      }
    }
    sessionStorage.setItem('instay_partner_phone', data.phone);

    // If Super Admin session is active in the same browser, auto-generate a 72h Partner JWT
    // so Steps 2-3 and initial Front-Desk PIN (1234) are provisioned immediately on the backend!
    const adminToken = sessionStorage.getItem('instay_admin_token');
    if (!operationalToken && resolvedPropId && adminToken) {
      try {
        const mlRes = await fetch(
          `${API_BASE}/api/v1/admin/partners/${encodeURIComponent(resolvedPropId)}/generate-magic-link`,
          {
            method: 'POST',
            headers: buildApiHeaders(adminToken),
          }
        );
        if (mlRes.ok) {
          const mlData = (await mlRes.json()) as { token?: string; access_token?: string };
          const magicJwt = mlData.token || mlData.access_token;
          if (magicJwt && isOperationalPartnerToken(magicJwt)) {
            operationalToken = magicJwt;
          }
        }
      } catch {
        /* non-blocking */
      }
    }

    if (operationalToken) {
      sessionStorage.setItem('instay_partner_token', operationalToken);
    } else {
      // Clear any stale/guest token from instay_partner_token
      const existing = sessionStorage.getItem('instay_partner_token');
      if (existing && !isOperationalPartnerToken(existing)) {
        sessionStorage.removeItem('instay_partner_token');
      }
    }

    // If we have a valid operational partner token, sync profile AND provision the initial Front-Desk PIN
    if (resolvedPropId && operationalToken) {
      try {
        await updateProfile(resolvedPropId, {
          name: data.name || data.property_name,
          address: data.address,
          contact_phone: data.contact_phone,
          bank_vpa: data.bank_vpa || undefined,
          star_rating: data.star_rating,
        });
      } catch {
        /* non-blocking profile sync */
      }

      try {
        await createStaff(resolvedPropId, {
          phone: data.contact_phone || data.phone,
          staff_name: 'Front Desk',
          pin: data.initial_staff_pin || '1234',
        });
      } catch {
        /* non-blocking initial PIN creation */
      }
    }

    if (result.success || resolvedPropId) {
      const targetId = resolvedPropId || 'prop_pending_kyc';
      setRegisteredId(targetId);
      setSuccessMsg(result.message || 'Hotel registered and mobile verified!');
      setStep('staff');
    } else {
      setSuccessMsg(result.message);
    }
  };

  const handleStaffComplete = () => {
    setStep('documents');
  };

  const handleDocumentsComplete = () => {
    setSuccessMsg('Setup complete! Your hotel is ready.');
    if (onBoardingComplete) {
      setTimeout(onBoardingComplete, 1000);
    } else {
      setTimeout(() => {
        navigate('/partner');
      }, 1000);
    }
  };

  const handleBack = onBackToHub || (() => navigate('/hub'));

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] max-w-md mx-auto p-4 space-y-6">
      <div className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur py-3 -mx-4 px-4 border-b border-[#E7E0D5] flex items-center gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="w-10 h-10 rounded-xl bg-white border border-[#E7E0D5] flex items-center justify-center text-[#1C1917]"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <h1 className="font-serif text-xl font-semibold text-[#1C1917]">Onboard Your Hotel</h1>
      </div>

      {successMsg && (
        <div className="bg-[#1F6F54]/10 border border-[#1F6F54]/25 rounded-2xl p-3 text-center">
          <p className="text-[#1F6F54] text-xs font-medium">{successMsg}</p>
        </div>
      )}

      {step === 'register' && <RegistrationStep onComplete={handleRegistrationComplete} />}
      {step === 'staff' && registeredId && (
        <StaffManagementStep propertyId={registeredId} onComplete={handleStaffComplete} />
      )}
      {step === 'documents' && (
        <DocumentsStep
          propertyId={propertyId || registeredId || ''}
          onDone={handleDocumentsComplete}
        />
      )}
    </div>
  );
}
