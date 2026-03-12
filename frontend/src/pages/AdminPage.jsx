import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Users, Zap, Trash2, Shield, Ban, CheckCircle, BarChart2, TrendingUp } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import AppLayout from '../components/AppLayout';
import api from '../services/api';
import toast from 'react-hot-toast';

export default function AdminPage() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [usage, setUsage] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, usersRes, usageRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/users'),
        api.get('/admin/usage'),
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data.users);
      setUsage(usageRes.data.usage);
    } catch (e) {
      toast.error('Failed to load admin data');
    } finally {
      setLoading(false);
    }
  };

  const toggleUser = async (id) => {
    try {
      const { data } = await api.patch(`/admin/users/${id}/toggle`);
      setUsers(prev => prev.map(u => u.id === id ? { ...u, is_active: data.user.is_active } : u));
      toast.success(data.message);
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to update user');
    }
  };

  const deleteUser = async (id, name) => {
    if (!confirm(`Delete user "${name}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/admin/users/${id}`);
      setUsers(prev => prev.filter(u => u.id !== id));
      toast.success('User deleted');
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to delete user');
    }
  };

  const TABS = ['overview', 'users', 'usage'];

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto">
        <div className="max-w-6xl mx-auto p-8">
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
            <div className="flex items-center gap-2 mb-1">
              <Shield className="w-5 h-5 text-amber-400" />
              <h1 className="text-2xl font-display font-bold text-foreground">Admin Panel</h1>
            </div>
            <p className="text-muted-foreground text-sm">Monitor and manage the platform</p>
          </motion.div>

          {/* Tabs */}
          <div className="flex gap-2 mb-6 border-b border-border">
            {TABS.map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 text-sm font-medium capitalize -mb-px border-b-2 transition-colors
                  ${activeTab === tab ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
              >
                {tab}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => <div key={i} className="card h-24 animate-pulse" />)}
            </div>
          ) : (
            <>
              {/* Overview */}
              {activeTab === 'overview' && stats && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { label: 'Total Users', value: stats.users?.total, icon: Users, color: '#3b82f6' },
                      { label: 'Active Users', value: stats.users?.active, icon: CheckCircle, color: '#22c55e' },
                      { label: 'Total Projects', value: stats.projects?.total, icon: BarChart2, color: '#8b5cf6' },
                      { label: 'Tokens Used', value: parseInt(stats.tokens?.total_tokens || 0).toLocaleString(), icon: Zap, color: '#f59e0b' },
                    ].map(({ label, value, icon: Icon, color }) => (
                      <div key={label} className="card">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">{label}</p>
                            <p className="text-2xl font-bold text-foreground">{value}</p>
                          </div>
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${color}20` }}>
                            <Icon className="w-4 h-4" style={{ color }} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Chart */}
                  {stats.dailyUsage?.length > 0 && (
                    <div className="card">
                      <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-primary" />
                        Daily Token Usage (Last 30 Days)
                      </h3>
                      <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={stats.dailyUsage.slice().reverse()}>
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'hsl(215 20% 55%)' }} tickFormatter={d => new Date(d).toLocaleDateString('en', { month: 'short', day: 'numeric' })} />
                          <YAxis tick={{ fontSize: 11, fill: 'hsl(215 20% 55%)' }} />
                          <Tooltip
                            contentStyle={{ background: 'hsl(222 47% 9%)', border: '1px solid hsl(220 20% 14%)', borderRadius: '8px', fontSize: 12 }}
                            labelStyle={{ color: 'hsl(210 40% 92%)' }}
                          />
                          <Bar dataKey="tokens" fill="hsl(217 91% 60%)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              )}

              {/* Users */}
              {activeTab === 'users' && (
                <div className="card">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          {['User', 'Role', 'Status', 'Projects', 'Tokens', 'Last Login', 'Actions'].map(h => (
                            <th key={h} className="text-left text-xs text-muted-foreground font-medium py-3 px-3">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {users.map(user => (
                          <tr key={user.id} className="hover:bg-secondary/30 transition-colors">
                            <td className="py-3 px-3">
                              <div>
                                <p className="font-medium text-foreground">{user.name}</p>
                                <p className="text-xs text-muted-foreground">{user.email}</p>
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span className={`text-xs px-2 py-0.5 rounded-full ${user.role === 'admin' ? 'bg-amber-400/10 text-amber-400' : 'bg-secondary text-muted-foreground'}`}>
                                {user.role}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              <span className={`text-xs px-2 py-0.5 rounded-full ${user.is_active ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                                {user.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-muted-foreground">{user.project_count}</td>
                            <td className="py-3 px-3 text-muted-foreground">{parseInt(user.total_tokens || 0).toLocaleString()}</td>
                            <td className="py-3 px-3 text-muted-foreground text-xs">
                              {user.last_login ? new Date(user.last_login).toLocaleDateString() : 'Never'}
                            </td>
                            <td className="py-3 px-3">
                              {user.role !== 'admin' && (
                                <div className="flex gap-1">
                                  <button onClick={() => toggleUser(user.id)} className="btn-ghost p-1.5 h-auto">
                                    {user.is_active ? <Ban className="w-3.5 h-3.5 text-amber-400" /> : <CheckCircle className="w-3.5 h-3.5 text-green-400" />}
                                  </button>
                                  <button onClick={() => deleteUser(user.id, user.name)} className="btn-ghost p-1.5 h-auto">
                                    <Trash2 className="w-3.5 h-3.5 text-red-400" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Usage */}
              {activeTab === 'usage' && (
                <div className="card">
                  <h3 className="font-semibold text-foreground mb-4">Top Users by Token Usage</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          {['User', 'Email', 'Requests', 'Tokens Used', 'Cost (USD)'].map(h => (
                            <th key={h} className="text-left text-xs text-muted-foreground font-medium py-3 px-3">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {usage.map((u, i) => (
                          <tr key={i} className="hover:bg-secondary/30 transition-colors">
                            <td className="py-3 px-3 font-medium text-foreground">{u.name}</td>
                            <td className="py-3 px-3 text-muted-foreground">{u.email}</td>
                            <td className="py-3 px-3 text-foreground">{u.requests}</td>
                            <td className="py-3 px-3 text-foreground">{parseInt(u.tokens || 0).toLocaleString()}</td>
                            <td className="py-3 px-3 text-foreground">${parseFloat(u.cost || 0).toFixed(4)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
