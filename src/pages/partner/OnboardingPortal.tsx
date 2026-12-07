// OnboardingPortal.tsx — Self-serve hotel onboarding portal (Warm Luxury Hospitality Light Theme)
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  MapPin,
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
} from 'lucide-react';
import { API_BASE, buildApiHeaders, parseApiError } from '@/config/api';
import type {
  PartnerRegisterRequest,
  PartnerRegisterResponse,
  PartnerUpdateProfileRequest,
  StaffMember,
  StaffCreateRequest,
  DocumentInfo,
} from '@/types/api';

async function sendOtp(phone: string): Promise<{ success: boolean; message: string }> {
  const res = await fetch(`${API_BASE}/api/v1/partner/register`, {
    method: 'POST',
    headers: buildApiHeaders(),
    body: JSON.stringify({ phone, property_name: '', address: '' }),
  });
  if (!res.ok) throw new Error(await parseApiError(res, 'Failed to send OTP'));
  return res.json();
}

async function verifyAndRegister(data: PartnerRegisterRequest): Promise<PartnerRegisterResponse> {
  const res = await fetch(`${API_BASE}/api/v1/partner/register/verify`, {
    method: 'POST',
    headers: buildApiHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(await parseApiError(res, 'Registration failed'));
  return res.json();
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

async function getStaff(propertyId: string): Promise<StaffMember[]> {
  const token = sessionStorage.getItem('instay_partner_token') || '';
  const res = await fetch(`${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/staff`, {
    headers: buildApiHeaders(token),
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : data.staff ?? [];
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
        <Building2 className="w-8 h-8 text-[#C25E3A] mx-auto" />
        <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">Register Your Hotel</h2>
        <p className="text-[#57534E] text-xs">Verify your mobile number and submit KYC details</p>
      </div>

      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-5 shadow-xs space-y-4">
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
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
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
        </div>

        {showOtp && (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#57534E]">OTP Code</label>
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
            Property Details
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

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#57534E] flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#C25E3A]" />
              Front-Desk Contact Phone
            </label>
            <input
              type="tel"
              placeholder="Property contact number"
              value={contact_phone}
              onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-sm font-mono tabular-nums focus:outline-none focus:border-[#C25E3A]"
            />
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
              className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-sm font-mono focus:outline-none focus:border-[#C25E3A]"
            />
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
          className="w-full min-h-[48px] py-3.5 rounded-2xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-sm transition"
        >
          Complete Registration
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
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [phone, setPhone] = useState('');
  const [staff_name, setStaffName] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        setStaff(await getStaff(propertyId));
      } catch {
        /* ignore */
      }
      setLoading(false);
    })();
  }, [propertyId]);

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
        <UserPlus className="w-8 h-8 text-[#C25E3A] mx-auto" />
        <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">Manage Front-Desk Staff</h2>
        <p className="text-[#57534E] text-xs">Add shift clerks with PIN-based desk access</p>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-6 h-6 text-[#C25E3A] animate-spin" />
          </div>
        ) : (
          <>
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
                <p className="text-center text-[#78716C] text-sm py-8">No staff members yet.</p>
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
          </>
        )}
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
