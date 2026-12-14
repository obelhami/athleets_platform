import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthShell } from '../components/AuthShell';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { signup } from '../services/auth';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CAMPUSES = ['Khouribga', 'Benguerir', 'Tetouan', 'Rabat'];

const INITIAL_FORM = {
  firstName: '',
  lastName: '',
  campus: '',
  email: '',
  phoneNumber: '',
};

export function Signup() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  function handleChange(field) {
    return (event) => {
      setForm((prev) => ({ ...prev, [field]: event.target.value }));
      if (error) setError('');
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccessMessage('');

    const payload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      campus: form.campus.trim(),
      email: form.email.trim(),
      phoneNumber: form.phoneNumber.trim(),
    };

    if (
      !payload.firstName ||
      !payload.lastName ||
      !payload.campus ||
      !payload.email ||
      !payload.phoneNumber
    ) {
      setError('All fields are required.');
      return;
    }

    if (!EMAIL_REGEX.test(payload.email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const data = await signup(payload);
      setSuccessMessage(
        data?.message ||
          'Signup successful. Your BDS request is pending Super User approval.'
      );
      setForm(INITIAL_FORM);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="BDS Onboarding"
      heading="Request your campus BDS coordinator account."
      subheading="Submit your details for Super User review. Once approved, you will receive an activation link by email."
      highlights={[
        'Students do not need a signup form — sign in directly with 42 Intra',
        'Verified campus coordinators receive full tournament control',
      ]}
    >
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-[#213448]">
          BDS Account Request
        </h2>
        <p className="mt-1 text-sm text-[#547792]">
          Password setup happens after administrator approval.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="mb-4 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-3 text-sm text-[#213448]"
        >
          <p className="font-semibold">{successMessage}</p>
          <p className="mt-1 text-xs text-[#547792]">
            Once a Super User approves your request, check your email for the activation link.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id="firstName"
            label="First name"
            value={form.firstName}
            onChange={handleChange('firstName')}
            placeholder="Omar"
            autoComplete="given-name"
            required
          />

          <Input
            id="lastName"
            label="Last name"
            value={form.lastName}
            onChange={handleChange('lastName')}
            placeholder="Belhamid"
            autoComplete="family-name"
            required
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="campus"
            className="block text-xs font-semibold text-[#213448]"
          >
            Campus
          </label>
          <select
            id="campus"
            name="campus"
            value={form.campus}
            onChange={handleChange('campus')}
            required
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#213448] transition-colors hover:border-slate-300 focus:border-[#547792] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/30"
          >
            <option value="" disabled>
              Select your 1337 campus
            </option>
            {CAMPUSES.map((campus) => (
              <option key={campus} value={campus}>
                {campus}
              </option>
            ))}
          </select>
        </div>

        <Input
          id="email"
          label="Email"
          type="email"
          value={form.email}
          onChange={handleChange('email')}
          placeholder="bds@1337.ma"
          autoComplete="email"
          required
        />

        <Input
          id="phoneNumber"
          label="Phone number"
          type="tel"
          value={form.phoneNumber}
          onChange={handleChange('phoneNumber')}
          placeholder="+212 600 000 000"
          autoComplete="tel"
          required
        />

        <Button type="submit" loading={loading}>
          {loading ? 'Submitting request...' : 'Submit BDS request'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[#547792]">
        Already approved or a 42 student?{' '}
        <Link
          to="/login"
          className="font-semibold text-[#213448] underline decoration-[#94B4C1] underline-offset-4 hover:text-[#547792]"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
