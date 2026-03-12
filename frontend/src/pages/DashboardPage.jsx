import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Plus,
  FolderOpen,
  Trash2,
  ExternalLink,
  Clock,
  Code2,
  MessageSquare,
  Zap,
  Search,
  Sparkles,
  ArrowUpRight,
  SortAsc,
  Filter,
  Activity,
} from 'lucide-react';
import { useAuthStore } from '../store';
import AppLayout from '../components/AppLayout';
import api from '../services/api';
import toast from 'react-hot-toast';

const LANGUAGES = [
  { value: 'javascript', label: 'JavaScript', color: '#f7df1e' },
  { value: 'python', label: 'Python', color: '#3776ab' },
  { value: 'typescript', label: 'TypeScript', color: '#3178c6' },
  { value: 'react', label: 'React', color: '#61dafb' },
  { value: 'nodejs', label: 'Node.js', color: '#339933' },
  { value: 'java', label: 'Java', color: '#ed8b00' },
  { value: 'cpp', label: 'C++', color: '#00599c' },
  { value: 'html', label: 'HTML/CSS', color: '#e34c26' },
];

const StatCard = ({ icon: Icon, label, value, color }) => (
  <div className="card overflow-hidden">
    <div className="mb-3 flex items-center justify-between">
      <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">{label}</p>
      <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: `${color}1f` }}>
        <Icon className="h-5 w-5" style={{ color }} />
      </div>
    </div>
    <p className="font-display text-3xl font-bold text-foreground">{value}</p>
  </div>
);

export default function DashboardPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'history' ? 'history' : 'projects';

  const { user } = useAuthStore();
  const [projects, setProjects] = useState([]);
  const [stats, setStats] = useState({ projects: 0, chats: 0, tokens: 0 });
  const [loading, setLoading] = useState(true);
  const [showNewProject, setShowNewProject] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('updated');
  const [newProject, setNewProject] = useState({ name: '', description: '', language: 'javascript' });
  const [creating, setCreating] = useState(false);

  const fetchData = async () => {
    try {
      const [projectsRes, usageRes] = await Promise.all([
        api.get('/projects'),
        api.get('/ai/usage'),
      ]);

      const list = projectsRes.data.projects || [];
      setProjects(list);
      setStats({
        projects: projectsRes.data.pagination.total,
        chats: list.reduce((acc, p) => acc + parseInt(p.chat_count || 0, 10), 0),
        tokens: parseInt(usageRes.data.totals?.total_tokens || 0, 10),
      });
    } catch (e) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);

    try {
      const { data } = await api.post('/projects', newProject);
      toast.success('Project created');
      setShowNewProject(false);
      setNewProject({ name: '', description: '', language: 'javascript' });
      navigate(`/editor/${data.project.id}`);
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this project?')) return;

    try {
      await api.delete(`/projects/${id}`);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      toast.success('Project deleted');
    } catch (e) {
      toast.error('Failed to delete project');
    }
  };

  const sortedProjects = useMemo(() => {
    const filtered = projects.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

    const sorted = [...filtered].sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }

      if (sortBy === 'activity') {
        return parseInt(b.chat_count || 0, 10) - parseInt(a.chat_count || 0, 10);
      }

      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });

    return sorted;
  }, [projects, search, sortBy]);

  const activityFeed = useMemo(
    () =>
      [...projects]
        .filter((p) => parseInt(p.chat_count || 0, 10) > 0)
        .sort((a, b) => parseInt(b.chat_count || 0, 10) - parseInt(a.chat_count || 0, 10))
        .slice(0, 12),
    [projects]
  );

  const formatTokens = (n) => (n > 1000 ? `${(n / 1000).toFixed(1)}k` : n);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto">
        <div className="mx-auto max-w-7xl p-8 pb-10">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 grid gap-4 lg:grid-cols-[1.3fr_1fr]"
          >
            <div className="card relative overflow-hidden">
              <div className="pointer-events-none absolute right-[-4rem] top-[-4rem] h-40 w-40 rounded-full bg-primary/20 blur-3xl" />
              <div className="pointer-events-none absolute bottom-[-5rem] left-[30%] h-40 w-40 rounded-full bg-accent/20 blur-3xl" />

              <div className="relative z-10">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs text-primary">
                  <Sparkles className="h-3.5 w-3.5" />
                  Workspace overview
                </div>
                <h1 className="font-display text-3xl font-bold text-foreground">
                  Good {greeting}, {user?.name?.split(' ')[0] || 'builder'}
                </h1>
                <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                  Track your active projects, review AI usage, and jump back into code with fewer clicks.
                </p>
              </div>
            </div>

            <div className="card">
              <p className="mb-2 text-xs uppercase tracking-[0.15em] text-muted-foreground">Quick actions</p>
              <div className="space-y-2">
                <button onClick={() => setShowNewProject(true)} className="btn-primary w-full justify-center">
                  <Plus className="h-4 w-4" />
                  New project
                </button>
                <button
                  onClick={() => navigate('/settings')}
                  className="btn-secondary w-full justify-center"
                >
                  <ArrowUpRight className="h-4 w-4" />
                  Account settings
                </button>
              </div>
            </div>
          </motion.div>

          <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            <StatCard icon={FolderOpen} label="Total Projects" value={stats.projects} color="#22c1dc" />
            <StatCard icon={MessageSquare} label="AI Conversations" value={stats.chats} color="#f59e0b" />
            <StatCard icon={Zap} label="Tokens Used" value={formatTokens(stats.tokens)} color="#4ade80" />
          </div>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-border bg-card/70 p-1">
              <button
                onClick={() => navigate('/dashboard')}
                className={`rounded-lg px-3 py-1.5 text-sm transition ${
                  activeTab === 'projects' ? 'bg-primary/20 text-primary' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Projects
              </button>
              <button
                onClick={() => navigate('/dashboard?tab=history')}
                className={`rounded-lg px-3 py-1.5 text-sm transition ${
                  activeTab === 'history' ? 'bg-primary/20 text-primary' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Activity
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="input h-10 w-56 pl-9"
                  placeholder="Search projects"
                />
              </div>

              <div className="relative">
                <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="input h-10 w-44 pl-9"
                >
                  <option value="updated">Recently updated</option>
                  <option value="name">Name A-Z</option>
                  <option value="activity">Most active</option>
                </select>
              </div>

              <button onClick={() => setShowNewProject(true)} className="btn-primary">
                <Plus className="h-4 w-4" />
                New Project
              </button>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="card">
                  <div className="skeleton mb-3 h-4 w-3/4" />
                  <div className="skeleton mb-4 h-3 w-1/2" />
                  <div className="skeleton h-3 w-full" />
                </div>
              ))}
            </div>
          ) : activeTab === 'history' ? (
            activityFeed.length === 0 ? (
              <div className="card py-16 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary">
                  <Activity className="h-7 w-7 text-muted-foreground" />
                </div>
                <h3 className="mb-2 text-lg font-semibold text-foreground">No activity yet</h3>
                <p className="text-sm text-muted-foreground">Start chatting in the editor to build your activity timeline.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {activityFeed.map((project, i) => {
                  const lang = LANGUAGES.find((l) => l.value === project.language) || LANGUAGES[0];
                  return (
                    <motion.button
                      key={project.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.04 }}
                      onClick={() => navigate(`/editor/${project.id}`)}
                      className="card text-left transition hover:border-primary/35"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="h-2.5 w-2.5 rounded-full" style={{ background: lang.color }} />
                          <span className="text-xs text-muted-foreground">{lang.label}</span>
                        </div>
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                          {project.chat_count || 0} chats
                        </span>
                      </div>
                      <p className="text-base font-semibold text-foreground">{project.name}</p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Last updated {new Date(project.updated_at).toLocaleDateString()}
                      </p>
                    </motion.button>
                  );
                })}
              </div>
            )
          ) : sortedProjects.length === 0 ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card py-20 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary">
                <Code2 className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-foreground">
                {search ? 'No projects found' : 'No projects yet'}
              </h3>
              <p className="mb-6 text-sm text-muted-foreground">
                {search ? 'Try a different search term.' : 'Create your first project to start coding with AI.'}
              </p>
              {!search && (
                <button onClick={() => setShowNewProject(true)} className="btn-primary">
                  <Plus className="h-4 w-4" />
                  Create Project
                </button>
              )}
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {sortedProjects.map((project, i) => {
                const lang = LANGUAGES.find((l) => l.value === project.language) || LANGUAGES[0];
                return (
                  <motion.div
                    key={project.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    className="card group relative cursor-pointer transition hover:-translate-y-0.5 hover:border-primary/35"
                    onClick={() => navigate(`/editor/${project.id}`)}
                  >
                    <div className="absolute right-3 top-3 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/editor/${project.id}`);
                        }}
                        className="btn-ghost h-auto p-1.5"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(project.id);
                        }}
                        className="btn-ghost h-auto p-1.5 text-red-300 hover:bg-red-500/10 hover:text-red-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mb-3 flex items-center gap-2">
                      <div className="h-2.5 w-2.5 rounded-full" style={{ background: lang.color }} />
                      <span className="text-xs font-medium text-muted-foreground">{lang.label}</span>
                    </div>

                    <h3 className="mb-1 truncate pr-14 text-lg font-semibold text-foreground">{project.name}</h3>
                    {project.description && (
                      <p className="mb-3 line-clamp-2 text-sm text-muted-foreground">{project.description}</p>
                    )}

                    <div className="mt-4 flex items-center gap-4 border-t border-border pt-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <FolderOpen className="h-3 w-3" />
                        {project.file_count || 0} files
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageSquare className="h-3 w-3" />
                        {project.chat_count || 0} chats
                      </span>
                      <span className="ml-auto flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(project.updated_at).toLocaleDateString()}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {showNewProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-foreground">Create project</h2>
                <p className="mt-1 text-sm text-muted-foreground">Set the language and start coding instantly.</p>
              </div>
              <SortAsc className="h-5 w-5 text-muted-foreground" />
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium">Project Name</label>
                <input
                  className="input"
                  placeholder="My awesome project"
                  value={newProject.name}
                  onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">Description</label>
                <input
                  className="input"
                  placeholder="What are you building?"
                  value={newProject.description}
                  onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">Language</label>
                <select
                  className="input"
                  value={newProject.language}
                  onChange={(e) => setNewProject({ ...newProject, language: e.target.value })}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewProject(false)}
                  className="btn-secondary flex-1 justify-center"
                >
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="btn-primary flex-1 justify-center">
                  {creating && (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  )}
                  Create
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AppLayout>
  );
}
