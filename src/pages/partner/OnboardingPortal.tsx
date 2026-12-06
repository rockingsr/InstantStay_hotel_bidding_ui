// OnboardingPortal.tsx — Self-serve hotel onboarding portal
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2, MapPin, Phone, IndianRupee, Banknote, Star,
  ShieldCheck, CheckCircle2, ArrowLeft, Eye,
  FileText, Loader2, UserPlus, Trash2,
} from 'lucide-react';
import { API_BASE } from '@/config/api';
import type {
  PartnerRegisterRequest,
  PartnerRegisterResponse,
  PartnerUpdateProfileRequest,
  StaffMember,
  StaffCreateRequest,
  DocumentInfo,
} from '@/types/api';

const API_KEY = import.meta.env.VITE_API_KEY || '';

/* ── API helpers ─────────────────────────────────────────────────────────── */

async function sendOtp(phone: string): Promise<{ success: boolean; message: string }> {
  const res = await fetch(`${API_BASE}/api/v1/partner/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': API_KEY,
    },
    body: JSON.stringify({ phone, property_name: '', address: '' }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to send OTP' }));
    throw new Error(err.detail);
  }
  return res.json();
}

async function verifyAndRegister(data: PartnerRegisterRequest): Promise<PartnerRegisterResponse> {
  const res = await fetch(`${API_BASE}/api/v1/partner/register/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': API_KEY,
    },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Registration failed' }));
    throw new Error(err.detail);
  }
  return res.json();
}

async function updateProfile(
  propertyId: string,
  data: PartnerUpdateProfileRequest
): Promise<{ success: boolean; message: string }> {
  const res = await fetch(
    `${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/profile`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': API_KEY,
        Authorization: `Bearer ${sessionStorage.getItem('instay_partner_token') || ''}`,
      },
      body: JSON.stringify(data),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Update failed' }));
    throw new Error(err.detail);
  }
  return res.json();
}

async function createStaff(
  propertyId: string,
  data: StaffCreateRequest
): Promise<StaffMember> {
  const res = await fetch(
    `${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/staff`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': API_KEY,
        Authorization: `Bearer ${sessionStorage.getItem('instay_partner_token') || ''}`,
      },
      body: JSON.stringify(data),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Staff creation failed' }));
    throw new Error(err.detail);
  }
  return res.json();
}

async function deleteStaff(
  propertyId: string,
  staffId: string
): Promise<{ success: boolean }> {
  const res = await fetch(
    `${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/staff/${encodeURIComponent(staffId)}`,
    {
      method: 'DELETE',
      headers: {
        'X-API-Key': API_KEY,
        Authorization: `Bearer ${sessionStorage.getItem('instay_partner_token') || ''}`,
      },
    }
  );
  if (!res.ok) throw new Error('Staff deletion failed');
  return { success: true };
}

async function getStaff(
  propertyId: string
): Promise<StaffMember[]> {
  const res = await fetch(
    `${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/staff`,
    {
      headers: {
        'X-API-Key': API_KEY,
        Authorization: `Bearer ${sessionStorage.getItem('instay_partner_token') || ''}`,
      },
    }
  );
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : (data.staff ?? []);
}

async function getDocuments(propertyId: string): Promise<DocumentInfo[]> {
  if (!propertyId) return [];
  const token = sessionStorage.getItem('instay_partner_token') || '';
  if (!token) return [];
  const res = await fetch(
    `${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/documents`,
    {
      headers: {
        'X-API-Key': API_KEY,
        Authorization: `Bearer ${token}`,
      },
    }
  );
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : (data.documents ?? []);
}

/* ── Sub-components ──────────────────────────────────────────────────────── */

function StepIndicator({ currentStep, totalSteps }: { currentStep: number; totalSteps: number }) {
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: totalSteps }, (_, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition ${
            i < currentStep
              ? 'bg-emerald-500 text-black'
              : i === currentStep
              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500'
              : 'bg-zinc-800 text-zinc-500'
          }`}>
            {i < currentStep ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
          </div>
          {i < totalSteps - 1 && (
            <div className={`w-8 h-0.5 ${i < currentStep ? 'bg-emerald-500' : 'bg-zinc-800'}`} />
          )}
        </div>
      ))}
    </div>
  );
}

/* ── Step 1: Registration ────────────────────────────────────────────────── */

function RegistrationStep({ onComplete }: { onComplete: (data: PartnerRegisterRequest) => void }) {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [property_name, setPropertyName] = useState('');
  const [address, setAddress] = useState('');
  const [contact_phone, setContactPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [bank_vpa, setBankVpa] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showOtp, setShowOtp] = useState(false);

  const handleSendOtp = async () => {
    if (phone.length < 10) {
      setError('Enter a valid 10-digit phone number');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await sendOtp(phone);
      setShowOtp(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = () => {
    if (!otp.trim() || otp.length !== 6) {
      setError('Enter the 6-digit OTP');
      return;
    }
    if (!property_name.trim() || property_name.length < 3) {
      setError('Enter a valid property name (min 3 characters)');
      return;
    }
    onComplete({
      phone,
      otp,
      property_name,
      address,
      contact_phone,
      gstin,
      pan,
      bank_vpa,
    });
  };

  return (
    <div className="space-y-5">
      <StepIndicator currentStep={0} totalSteps={3} />
      <div className="text-center space-y-1">
        <Building2 className="w-8 h-8 text-emerald-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">Register Your Hotel</h2>
        <p className="text-zinc-500 text-xs">
          Start by verifying your phone number
        </p>
      </div>

      <div className="space-y-4">
        {/* Phone */}
        <div className="space-y-2">
          <label className="text-sm text-zinc-400 flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5" />
            Phone Number
          </label>
          <div className="flex gap-2">
            <input
              type="tel"
              placeholder="10-digit mobile number"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className="flex-1 bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2.5 text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={handleSendOtp}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 text-black font-bold text-xs disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send OTP'}
            </button>
          </div>
        </div>

        {/* OTP */}
        {showOtp && (
          <div className="space-y-2">
            <label className="text-sm text-zinc-400">OTP Code</label>
            <input
              type="text"
              placeholder="Enter 6-digit OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2.5 text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        )}

        {/* Property Details */}
        <div className="space-y-3 pt-3 border-t border-zinc-800">
          <h3 className="text-sm font-bold text-white">Property Details</h3>

          <div className="space-y-2">
            <label className="text-sm text-zinc-400 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              Hotel Name
            </label>
            <input
              type="text"
              placeholder="Enter hotel name"
              value={property_name}
              onChange={(e) => setPropertyName(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2.5 text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm text-zinc-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              Address
            </label>
            <textarea
              placeholder="Full property address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2.5 text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-emerald-500 resize-none"
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm text-zinc-400 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5" />
              Contact Phone
            </label>
            <input
              type="tel"
              placeholder="Property contact number"
              value={contact_phone}
              onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2.5 text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-sm text-zinc-400 flex items-center gap-1.5">
                <IndianRupee className="w-3.5 h-3.5" />
                GSTIN
              </label>
              <input
                type="text"
                placeholder="15-digit GSTIN"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                maxLength={15}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2.5 text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-emerald-500 font-mono"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm text-zinc-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                PAN
              </label>
              <input
                type="text"
                placeholder="10-digit PAN"
                value={pan}
                onChange={(e) => setPan(e.target.value.toUpperCase())}
                maxLength={10}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2.5 text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-emerald-500 font-mono"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm text-zinc-400 flex items-center gap-1.5">
              <Banknote className="w-3.5 h-3.5" />
              Bank VPA
            </label>
            <input
              type="text"
              placeholder="yourbank@upi"
              value={bank_vpa}
              onChange={(e) => setBankVpa(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2.5 text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>
        </div>

        {error && (
          <div className="bg-red-950/50 border border-red-800 rounded-xl p-3 text-center">
            <p className="text-red-300 text-xs">{error}</p>
          </div>
        )}

        <button
          type="button"
          onClick={handleSubmit}
          className="w-full py-3.5 rounded-2xl bg-emerald-500 text-black font-black text-sm hover:bg-emerald-400 transition"
        >
          Complete Registration
        </button>
      </div>
    </div>
  );
}

/* ── Step 2: Staff Management ────────────────────────────────────────────── */

function StaffManagementStep({
  propertyId,
  onComplete,
}: {
  propertyId: string;
  onComplete: () => void;
}) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [phone, setPhone] = useState('');
  const [staff_name, setStaffName] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try { setStaff(await getStaff(propertyId)); } catch { /* ignore */ }
      setLoading(false);
    })();
  }, [propertyId]);

  const handleAdd = async () => {
    setError(null);
    setSuccess(null);
    if (phone.length < 10) { setError('Valid 10-digit phone required'); return; }
    if (staff_name.trim().length < 2) { setError('Staff name required'); return; }
    if (pin.length < 4 || pin.length > 6) { setError('PIN must be 4-6 digits'); return; }
    try {
      const newStaff = await createStaff(propertyId, { phone, staff_name, pin });
      setStaff((prev) => [...prev, newStaff]);
      setPhone('');
      setStaffName('');
      setPin('');
      setShowForm(false);
      setSuccess('Staff member added successfully');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to add staff');
    }
  };

  const handleDelete = async (staffId: string) => {
    try {
      await deleteStaff(propertyId, staffId);
      setStaff((prev) => prev.filter((s) => s.staff_id !== staffId));
    } catch {
      setError('Failed to remove staff');
    }
  };

  return (
    <div className="space-y-5">
      <StepIndicator currentStep={1} totalSteps={3} />
      <div className="text-center space-y-1">
        <UserPlus className="w-8 h-8 text-sky-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">Manage Staff</h2>
        <p className="text-zinc-500 text-xs">
          Add front-desk staff with PIN-based login
        </p>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="w-full py-3 rounded-xl border-2 border-dashed border-zinc-700 text-zinc-400 text-sm font-bold hover:border-emerald-500 hover:text-emerald-400 transition"
            >
              + Add Staff Member
            </button>

            {showForm && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3">
                <div className="space-y-2">
                  <label className="text-sm text-zinc-400">Staff Name</label>
                  <input
                    type="text"
                    value={staff_name}
                    onChange={(e) => setStaffName(e.target.value)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-zinc-400">Phone</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-zinc-400 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    Login PIN (4-6 digits)
                  </label>
                  <input
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="flex-1 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-black text-xs font-bold"
                  >
                    Add Staff
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="bg-red-950/50 border border-red-800 rounded-xl p-3">
                <p className="text-red-300 text-xs">{error}</p>
              </div>
            )}

            {success && (
              <div className="bg-emerald-950/50 border border-emerald-800 rounded-xl p-3">
                <p className="text-emerald-300 text-xs">{success}</p>
                <button type="button" onClick={() => setSuccess(null)} className="text-zinc-500 hover:text-white ml-2">Dismiss</button>
              </div>
            )}

            <div className="space-y-2">
              {staff.length === 0 ? (
                <p className="text-center text-zinc-500 text-sm py-8">No staff members yet.</p>
              ) : (
                staff.map((s) => (
                  <div
                    key={s.staff_id}
                    className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-white text-sm font-medium">{s.staff_name}</p>
                      <p className="text-zinc-500 text-xs">{s.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(s.staff_id)}
                      className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-950/50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={onComplete}
        className="w-full py-3 rounded-2xl bg-emerald-500 text-black font-black text-sm"
      >
        Continue
      </button>
    </div>
  );
}

/* ── Step 3: Documents & Profile ─────────────────────────────────────────── */

function DocumentsStep({
  propertyId,
  onDone,
}: {
  propertyId: string;
  onDone: () => void;
}) {
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [description, setDescription] = useState('');
  const [starRating, setStarRating] = useState<number>(4);
  const [imageUrlsInput, setImageUrlsInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!propertyId) return;
    getDocuments(propertyId)
      .then(setDocuments)
      .catch(() => { /* ignore when unauthenticated */ });
  }, [propertyId]);

  const handleComplete = async () => {
    setError(null);
    const token = sessionStorage.getItem('instay_partner_token');
    const parsedImages = imageUrlsInput
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);

    if (propertyId && token && (description.trim() || parsedImages.length > 0 || starRating)) {
      setSaving(true);
      try {
        await updateProfile(propertyId, {
          description: description.trim() || undefined,
          star_rating: starRating,
          image_urls: parsedImages.length > 0 ? parsedImages : undefined,
        });
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to save property profile');
        setSaving(false);
        return;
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
        <FileText className="w-8 h-8 text-amber-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">KYC &amp; Property Profile</h2>
        <p className="text-zinc-500 text-xs">
          Review KYC verification status and customize your property profile
        </p>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-white">KYC Document Status</h3>
        {documents.length > 0 ? (
          <div className="space-y-2.5">
            {documents.map((doc) => (
              <div key={doc.doc_id} className="flex items-center justify-between text-sm">
                <span className="text-zinc-300">{doc.doc_type}</span>
                <span className={`text-xs font-mono px-2 py-0.5 rounded ${
                  doc.verified ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                }`}>
                  {doc.verified ? 'Verified' : 'Pending Review'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-zinc-400 leading-relaxed">
            GSTIN, PAN, and Bank VPA submitted during registration are queued for InStay compliance verification.
          </p>
        )}
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-white">Property Photo URLs</h3>
        <input
          type="text"
          value={imageUrlsInput}
          onChange={(e) => setImageUrlsInput(e.target.value)}
          placeholder="https://... (comma-separated image URLs)"
          className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
        />
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-white">Property Details</h3>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Property description for guests..."
          className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-emerald-500 resize-none"
          rows={3}
        />
        <div className="flex items-center gap-2">
          <Star className="w-4 h-4 text-zinc-500" />
          <span className="text-zinc-400 text-sm">Star Rating</span>
          <div className="ml-auto flex gap-1">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStarRating(s)}
                className={`w-7 h-7 rounded-lg text-xs transition ${
                  starRating === s
                    ? 'bg-emerald-500 text-black font-bold'
                    : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-950/50 border border-red-800 rounded-xl p-3 text-center">
          <p className="text-red-300 text-xs">{error}</p>
        </div>
      )}

      <button
        type="button"
        disabled={saving}
        onClick={handleComplete}
        className="w-full py-3.5 rounded-2xl bg-emerald-500 text-black font-black text-sm disabled:opacity-50"
      >
        {saving ? 'Saving Profile...' : 'Complete Setup'}
      </button>
    </div>
  );
}

/* ── Main component ──────────────────────────────────────────────────────── */

interface OnboardingPortalProps {
  onBackToHub?: () => void;
  onBoardingComplete?: () => void;
  propertyId?: string;
}

type OnboardingStep = 'register' | 'staff' | 'documents';

export default function OnboardingPortal({ onBackToHub, onBoardingComplete, propertyId }: OnboardingPortalProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState<OnboardingStep>('register');
  const [registeredId, setRegisteredId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleRegistrationComplete = async (data: PartnerRegisterRequest) => {
    try {
      const result = await verifyAndRegister(data);
      if (result.success && result.property_id) {
        setRegisteredId(result.property_id);
        setSuccessMsg('Hotel registered successfully!');
        setStep('staff');
      } else {
        setSuccessMsg(result.message);
      }
    } catch (e: unknown) {
      setSuccessMsg(e instanceof Error ? e.message : 'Registration failed');
    }
  };

  const handleStaffComplete = () => {
    setStep('documents');
  };

  const handleDocumentsComplete = () => {
    setSuccessMsg('Setup complete! Your hotel is now listed.');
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
    <div className="min-h-screen bg-[#07090e] text-zinc-100 max-w-md mx-auto p-4 space-y-6">
      <div className="sticky top-0 z-40 bg-[#07090e]/90 backdrop-blur py-3 -mx-4 px-4 border-b border-zinc-800 flex items-center gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="w-9 h-9 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-300"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <h1 className="text-white font-bold text-lg">Onboard Your Hotel</h1>
      </div>

      {/* Success toast */}
      {successMsg && (
        <div className="fixed top-20 left-4 right-4 max-w-md mx-auto bg-emerald-950/90 border border-emerald-800 rounded-2xl p-3 text-center">
          <p className="text-emerald-300 text-xs">{successMsg}</p>
        </div>
      )}

      {step === 'register' && (
        <RegistrationStep onComplete={handleRegistrationComplete} />
      )}
      {step === 'staff' && registeredId && (
        <StaffManagementStep
          propertyId={registeredId}
          onComplete={handleStaffComplete}
        />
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
