import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  User,
  Lock,
  Key,
  Save,
  Sun,
  Moon,
  Gauge,
  Monitor,
  Check,
} from 'lucide-react';
import { useAuthStore, useAppStore } from '../store';
import AppLayout from '../components/AppLayout';
import api from '../services/api';
import toast from 'react-hot-toast';

const Section = ({ icon: Icon, title, subtitle, children }) => (
  <div className="card mb-5">
    <div className="mb-4 border-b border-border pb-4">
      <div className="mb-1 flex items-center gap-2">
        <Icon className="h-4 w-4 text-primary" />
        <h3 className="font-semibold text-foreground">{title}</h3>
      </div>
      {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
    </div>
    {children}
  </div>
);

const ToggleOption = ({ active, onClick, icon: Icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${
      active
        ? 'border-primary/40 bg-primary/15 text-primary'
        : 'border-border bg-secondary/40 text-muted-foreground hover:text-foreground'
    }`}
  >
    <Icon className="h-4 w-4" />
    <span>{label}</span>
    {active && <Check className="ml-auto h-3.5 w-3.5" />}
  </button>
);

export default function SettingsPage() {
  const { user, setUser } = useAuthStore();
  const { theme, setTheme, density, setDensity } = useAppStore();

  const [profile, setProfile] = useState({ name: '', email: '' });
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [usage, setUsage] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setProfile({ name: user.name || '', email: user.email || '' });
    }
    fetchUsage();
  }, [user]);

  const fetchUsage = async () => {
    try {
      const { data } = await api.get('/ai/usage');
      setUsage(data);
    } catch (e) {
      // Ignore usage failures on settings load.
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);

    try {
      const { data } = await api.put('/users/profile', { name: profile.name });
      setUser({ ...user, name: data.user.name });
      toast.success('Profile updated');
    } catch (e) {
      toast.error('Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();

    if (passwords.next !== passwords.confirm) {
      toast.error('Passwords do not match');
      return;
    }

    if (passwords.next.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }

    setSavingPassword(true);

    try {
      await api.put('/users/password', {
        currentPassword: passwords.current,
        newPassword: passwords.next,
      });
      setPasswords({ current: '', next: '', confirm: '' });
      toast.success('Password changed successfully');
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to change password');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto">
        <div className="mx-auto max-w-4xl p-8 pb-10">
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
            <h1 className="mb-1 font-display text-3xl font-bold text-foreground">Settings</h1>
            <p className="text-sm text-muted-foreground">Manage your account and interface preferences.</p>
          </motion.div>

          <Section icon={Monitor} title="Appearance" subtitle="Customize how the workspace looks and feels.">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="mb-2 text-xs uppercase tracking-[0.15em] text-muted-foreground">Theme</p>
                <div className="grid grid-cols-2 gap-2">
                  <ToggleOption
                    active={theme === 'dark'}
                    onClick={() => setTheme('dark')}
                    icon={Moon}
                    label="Dark"
                  />
                  <ToggleOption
                    active={theme === 'light'}
                    onClick={() => setTheme('light')}
                    icon={Sun}
                    label="Light"
                  />
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs uppercase tracking-[0.15em] text-muted-foreground">Density</p>
                <div className="grid grid-cols-2 gap-2">
                  <ToggleOption
                    active={density === 'comfortable'}
                    onClick={() => setDensity('comfortable')}
                    icon={Monitor}
                    label="Comfortable"
                  />
                  <ToggleOption
                    active={density === 'compact'}
                    onClick={() => setDensity('compact')}
                    icon={Gauge}
                    label="Compact"
                  />
                </div>
              </div>
            </div>
          </Section>

          <Section icon={User} title="Profile" subtitle="Update your account display information.">
            <form onSubmit={saveProfile} className="space-y-4">
              <div className="mb-2 flex items-center gap-4">
                {user?.avatar_url ? (
                  <img src={user.avatar_url} alt={user.name} className="h-16 w-16 rounded-full border-2 border-border" />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-primary/35 bg-primary/15">
                    <span className="text-xl font-bold text-primary">{user?.name?.[0]?.toUpperCase() || 'U'}</span>
                  </div>
                )}

                <div>
                  <p className="font-medium text-foreground">{user?.name}</p>
                  <p className="text-sm text-muted-foreground">{user?.email}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Role:{' '}
                    <span className={user?.role === 'admin' ? 'text-amber-400' : 'text-primary'}>{user?.role}</span>
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">Full Name</label>
                <input
                  className="input"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">Email</label>
                <input className="input opacity-65" value={profile.email} disabled />
                <p className="mt-1 text-xs text-muted-foreground">Email address cannot be changed.</p>
              </div>

              <button type="submit" disabled={savingProfile} className="btn-primary">
                <Save className="h-4 w-4" />
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </form>
          </Section>

          <Section icon={Lock} title="Security" subtitle="Change your password regularly to keep your account secure.">
            <form onSubmit={changePassword} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium">Current Password</label>
                <input
                  type="password"
                  className="input"
                  value={passwords.current}
                  onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                  placeholder="Current password"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">New Password</label>
                <input
                  type="password"
                  className="input"
                  value={passwords.next}
                  onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
                  placeholder="Minimum 8 characters"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">Confirm New Password</label>
                <input
                  type="password"
                  className="input"
                  value={passwords.confirm}
                  onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                  placeholder="Repeat password"
                />
              </div>

              <button type="submit" disabled={savingPassword} className="btn-primary">
                <Lock className="h-4 w-4" />
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </Section>

          {usage && (
            <Section icon={Key} title="AI Usage" subtitle="Monitor token consumption and request volume.">
              <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-secondary/35 p-4">
                  <p className="mb-1 text-xs uppercase tracking-[0.15em] text-muted-foreground">Total Tokens</p>
                  <p className="text-3xl font-bold text-foreground">
                    {parseInt(usage.totals?.total_tokens || 0, 10).toLocaleString()}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-secondary/35 p-4">
                  <p className="mb-1 text-xs uppercase tracking-[0.15em] text-muted-foreground">Estimated Cost</p>
                  <p className="text-3xl font-bold text-foreground">${parseFloat(usage.totals?.total_cost || 0).toFixed(4)}</p>
                </div>
              </div>

              {usage.daily?.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-medium text-foreground">Recent activity</p>
                  <div className="space-y-1.5">
                    {usage.daily.slice(0, 7).map((day) => (
                      <div
                        key={day.date}
                        className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-sm"
                      >
                        <span className="text-muted-foreground">{new Date(day.date).toLocaleDateString()}</span>
                        <div className="flex items-center gap-4">
                          <span className="text-foreground">{parseInt(day.tokens || 0, 10).toLocaleString()} tokens</span>
                          <span className="text-xs text-muted-foreground">{day.requests} requests</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Section>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
