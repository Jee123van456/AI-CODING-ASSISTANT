import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import {
  ArrowLeft, Plus, Save, Play, Wand2, Bug, Zap, RefreshCw,
  MessageSquare, X, ChevronDown, File, Folder, Copy, Check,
  Loader2, Code2, Languages, SendHorizontal, Trash2, MoreVertical,
  Settings2, Type, Columns, WrapText
} from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';

const AI_ACTIONS = [
  { id: 'generate', icon: Wand2, label: 'Generate', color: 'text-blue-400', description: 'Generate code from prompt' },
  { id: 'explain', icon: MessageSquare, label: 'Explain', color: 'text-green-400', description: 'Explain the code' },
  { id: 'debug', icon: Bug, label: 'Debug', color: 'text-red-400', description: 'Find & fix bugs' },
  { id: 'optimize', icon: Zap, label: 'Optimize', color: 'text-amber-400', description: 'Improve performance' },
  { id: 'convert', icon: Languages, label: 'Convert', color: 'text-violet-400', description: 'Convert language' },
  { id: 'chat', icon: MessageSquare, label: 'Chat', color: 'text-cyan-400', description: 'Chat with AI' },
];

const LANGUAGES = ['javascript', 'python', 'typescript', 'java', 'cpp', 'html', 'css', 'react', 'nodejs', 'go', 'rust'];

const getLanguageForMonaco = (lang) => {
  const map = { nodejs: 'javascript', react: 'javascript', cpp: 'cpp', html: 'html' };
  return map[lang] || lang;
};

export default function EditorPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const editorRef = useRef(null);

  const [project, setProject] = useState(null);
  const [files, setFiles] = useState([]);
  const [activeFile, setActiveFile] = useState(null);
  const [editorContent, setEditorContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [unsaved, setUnsaved] = useState(false);

  // AI Panel
  const [aiOpen, setAiOpen] = useState(true);
  const [activeAction, setActiveAction] = useState('chat');
  const [prompt, setPrompt] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [targetLanguage, setTargetLanguage] = useState('python');
  const [aiLoading, setAiLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [copied, setCopied] = useState(false);
  const chatEndRef = useRef(null);
  const [showEditorOptions, setShowEditorOptions] = useState(false);
  const [editorFontSize, setEditorFontSize] = useState(14);
  const [wordWrap, setWordWrap] = useState('on');
  const [minimapEnabled, setMinimapEnabled] = useState(true);

  const fetchProject = async () => {
    try {
      const { data } = await api.get(`/projects/${projectId}`);
      setProject(data);
      setFiles(data.files || []);
      setLanguage(data.language || 'javascript');

      // Open first file
      if (data.files?.length > 0) {
        openFile(data.files[0]);
      }
    } catch (e) {
      toast.error('Project not found');
      navigate('/dashboard');
    }
  };

  const openFile = async (file) => {
    if (unsaved && activeFile) {
      if (!confirm('Discard unsaved changes?')) return;
    }
    try {
      const { data } = await api.get(`/projects/${projectId}/files/${file.id}`);
      setActiveFile(data.file);
      setEditorContent(data.file.content || '');
      setUnsaved(false);
    } catch (e) {
      toast.error('Failed to open file');
    }
  };

  const saveFile = async () => {
    if (!activeFile) return;
    setSaving(true);
    try {
      await api.put(`/projects/${projectId}/files/${activeFile.id}`, { content: editorContent });
      setUnsaved(false);
      toast.success('Saved');
    } catch (e) {
      toast.error('Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const createFile = async () => {
    const name = window.prompt('File name:');
    if (!name) return;
    try {
      const { data } = await api.post(`/projects/${projectId}/files`, { filename: name, content: '' });
      setFiles(prev => [...prev, data.file]);
      setActiveFile(data.file);
      setEditorContent('');
      setUnsaved(false);
    } catch (e) {
      toast.error('Failed to create file');
    }
  };

  const deleteFile = async (fileId) => {
    if (!confirm('Delete this file?')) return;
    try {
      await api.delete(`/projects/${projectId}/files/${fileId}`);
      setFiles(prev => prev.filter(f => f.id !== fileId));
      if (activeFile?.id === fileId) {
        setActiveFile(null);
        setEditorContent('');
      }
      toast.success('File deleted');
    } catch (e) {
      toast.error('Failed to delete');
    }
  };

  const runAI = async () => {
    if (aiLoading) return;
    const code = editorContent;
    const userMsg = activeAction === 'generate' || activeAction === 'chat' ? prompt : code;

    if (!userMsg && !code) {
      toast.error('Please enter a prompt or have code in the editor');
      return;
    }

    setAiLoading(true);
    const userMessage = { role: 'user', content: prompt || `[${activeAction} code]` };
    setChatMessages(prev => [...prev, userMessage]);

    try {
      let res;
      const base = { projectId, language };

      if (activeAction === 'generate') {
        res = await api.post('/ai/generate', { prompt, language, projectId });
      } else if (activeAction === 'explain') {
        res = await api.post('/ai/explain', { code, language, projectId });
      } else if (activeAction === 'debug') {
        res = await api.post('/ai/debug', { code, language, projectId });
      } else if (activeAction === 'optimize') {
        res = await api.post('/ai/optimize', { code, language, projectId });
      } else if (activeAction === 'convert') {
        res = await api.post('/ai/convert', { code, fromLanguage: language, toLanguage: targetLanguage, projectId });
      } else {
        res = await api.post('/ai/chat', { message: prompt, projectId, language });
      }

      setChatMessages(prev => [...prev, { role: 'assistant', content: res.data.response, tokens: res.data.tokens }]);
      setPrompt('');
    } catch (e) {
      if (e.code === 'ECONNABORTED') {
        toast.error('AI request timed out. Model is taking too long, try a shorter prompt.');
      } else {
        toast.error(e.response?.data?.error || 'AI request failed');
      }
      setChatMessages(prev => prev.slice(0, -1));
    } finally {
      setAiLoading(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  };

  const insertCode = (content) => {
    // Extract code blocks from markdown
    const codeMatch = content.match(/```[\w]*\n([\s\S]*?)```/);
    const code = codeMatch ? codeMatch[1] : content;

    if (editorRef.current) {
      const selection = editorRef.current.getSelection();
      editorRef.current.executeEdits('ai-insert', [{
        range: selection,
        text: code,
      }]);
    } else {
      setEditorContent(code);
      setUnsaved(true);
    }
    toast.success('Code inserted into editor');
  };

  const copyText = async (text) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  useEffect(() => { fetchProject(); }, [projectId]);

  // Keyboard shortcut: Ctrl+S
  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        saveFile();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [editorContent, activeFile]);

  useEffect(() => {
    if (!showEditorOptions) return;

    const closeOnEscape = (e) => {
      if (e.key === 'Escape') setShowEditorOptions(false);
    };

    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [showEditorOptions]);

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {/* Top bar */}
      <div className="flex h-16 flex-shrink-0 items-center gap-3 border-b border-border/80 bg-card/85 px-4 backdrop-blur-xl">
        <button onClick={() => navigate('/dashboard')} className="btn-ghost h-auto p-2">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="h-5 w-px bg-border" />
        <Code2 className="h-4 w-4 text-primary" />
        <span className="text-sm font-semibold text-foreground">{project?.name || 'Project'}</span>
        {unsaved && <span className="rounded-full bg-amber-400/10 px-2 py-0.5 text-xs text-amber-300">Unsaved</span>}

        <div className="ml-auto flex items-center gap-2">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="input h-9 w-32 py-1 text-xs"
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <div className="relative">
            <button
              onClick={() => setShowEditorOptions((prev) => !prev)}
              className={`btn-secondary h-9 py-1.5 text-xs ${showEditorOptions ? 'border-primary/35 text-primary' : ''}`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              Editor
            </button>

            {showEditorOptions && (
              <div className="absolute right-0 top-11 z-30 w-64 rounded-xl border border-border bg-card p-3 shadow-2xl">
                <p className="mb-3 text-xs uppercase tracking-[0.15em] text-muted-foreground">Editor Options</p>

                <div className="mb-3">
                  <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Type className="h-3.5 w-3.5" />
                      Font size
                    </span>
                    <span>{editorFontSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={20}
                    value={editorFontSize}
                    onChange={(e) => setEditorFontSize(parseInt(e.target.value, 10))}
                    className="w-full accent-cyan-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setWordWrap((prev) => (prev === 'on' ? 'off' : 'on'))}
                    className="flex w-full items-center justify-between rounded-lg border border-border bg-secondary/40 px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <span className="flex items-center gap-1.5">
                      <WrapText className="h-3.5 w-3.5" />
                      Word wrap
                    </span>
                    <span className="text-foreground">{wordWrap === 'on' ? 'On' : 'Off'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMinimapEnabled((prev) => !prev)}
                    className="flex w-full items-center justify-between rounded-lg border border-border bg-secondary/40 px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <span className="flex items-center gap-1.5">
                      <Columns className="h-3.5 w-3.5" />
                      Minimap
                    </span>
                    <span className="text-foreground">{minimapEnabled ? 'On' : 'Off'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={saveFile}
            disabled={saving || !unsaved}
            className="btn-secondary h-9 py-1.5 text-xs"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save
          </button>

          <button
            onClick={() => setAiOpen(!aiOpen)}
            className={`btn-secondary h-9 py-1.5 text-xs ${aiOpen ? 'border-primary/30 bg-primary/10 text-primary' : ''}`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            AI Assistant
          </button>
        </div>
      </div>

      {/* Main area */}
      <div className="flex-1 flex overflow-hidden">
        {/* File Explorer */}
        <div className="flex w-60 flex-shrink-0 flex-col border-r border-border/80 bg-card/80 backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Files</span>
            <button onClick={createFile} className="btn-ghost h-auto p-1">
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex-1 space-y-1 overflow-y-auto p-2">
            {files.map(file => (
              <div
                key={file.id}
                onClick={() => openFile(file)}
                className={`group flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors
                  ${activeFile?.id === file.id ? 'border border-primary/25 bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground'}`}
              >
                <File className="h-3.5 w-3.5 flex-shrink-0" />
                <span className="flex-1 truncate text-xs">{file.filename}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); deleteFile(file.id); }}
                  className="opacity-0 group-hover:opacity-100 hover:text-red-400 transition-opacity"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Editor */}
        <div className="flex-1 overflow-hidden">
          {activeFile ? (
            <Editor
              height="100%"
              language={getLanguageForMonaco(activeFile.language || language)}
              value={editorContent}
              onChange={(value) => {
                setEditorContent(value || '');
                setUnsaved(true);
              }}
              onMount={(editor) => { editorRef.current = editor; }}
              theme="vs-dark"
              options={{
                fontSize: editorFontSize,
                fontFamily: '"JetBrains Mono", "Fira Code", monospace',
                fontLigatures: true,
                minimap: { enabled: minimapEnabled, scale: 0.8 },
                scrollBeyondLastLine: false,
                padding: { top: 16, bottom: 16 },
                lineNumbers: 'on',
                glyphMargin: true,
                folding: true,
                automaticLayout: true,
                wordWrap,
                suggestOnTriggerCharacters: true,
                quickSuggestions: true,
                tabSize: 2,
                renderLineHighlight: 'all',
                cursorBlinking: 'phase',
                smoothScrolling: true,
                bracketPairColorization: { enabled: true },
              }}
            />
          ) : (
            <div className="h-full flex items-center justify-center">
              <div className="text-center">
                <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mx-auto mb-4">
                  <Code2 className="w-8 h-8 text-muted-foreground" />
                </div>
                <p className="text-muted-foreground text-sm">Select a file to edit</p>
                <button onClick={createFile} className="btn-primary mt-4">
                  <Plus className="w-4 h-4" />
                  New File
                </button>
              </div>
            </div>
          )}
        </div>

        {/* AI Panel */}
        <AnimatePresence>
          {aiOpen && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 400, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex-shrink-0 border-l border-border bg-card flex flex-col overflow-hidden"
            >
              {/* AI Actions */}
              <div className="border-b border-border p-3">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold text-foreground">AI Assistant</span>
                  <button onClick={() => setAiOpen(false)} className="btn-ghost p-1 h-auto">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {AI_ACTIONS.map(({ id, icon: Icon, label, color }) => (
                    <button
                      key={id}
                      onClick={() => setActiveAction(id)}
                      className={`flex flex-col items-center gap-1 p-2 rounded-lg text-xs transition-all
                        ${activeAction === id
                          ? 'bg-primary/10 border border-primary/30 text-primary'
                          : 'hover:bg-secondary text-muted-foreground hover:text-foreground border border-transparent'
                        }`}
                    >
                      <Icon className={`w-4 h-4 ${activeAction === id ? '' : color}`} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Convert target language selector */}
              {activeAction === 'convert' && (
                <div className="px-3 py-2 border-b border-border">
                  <label className="text-xs text-muted-foreground mb-1 block">Convert to:</label>
                  <select
                    value={targetLanguage}
                    onChange={(e) => setTargetLanguage(e.target.value)}
                    className="input py-1 h-8 text-xs w-full"
                  >
                    {LANGUAGES.filter(l => l !== language).map(l => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Chat Messages */}
              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                {chatMessages.length === 0 && (
                  <div className="text-center py-8">
                    <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-3">
                      <Wand2 className="w-6 h-6 text-primary" />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {activeAction === 'generate' ? 'Describe what code you want to generate' :
                       activeAction === 'explain' ? 'Click to explain the code in your editor' :
                       activeAction === 'debug' ? 'Click to debug the code in your editor' :
                       activeAction === 'optimize' ? 'Click to optimize the code in your editor' :
                       activeAction === 'convert' ? 'Click to convert the code to another language' :
                       'Ask me anything about your code...'}
                    </p>
                  </div>
                )}

                {chatMessages.map((msg, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`${msg.role === 'user' ? 'ml-4' : 'mr-0'}`}
                  >
                    {msg.role === 'user' ? (
                      <div className="bg-primary/10 border border-primary/20 rounded-lg px-3 py-2">
                        <p className="text-sm text-foreground">{msg.content}</p>
                      </div>
                    ) : (
                      <div className="bg-secondary border border-border rounded-lg overflow-hidden">
                        <div className="p-3">
                          <div className="prose prose-invert prose-sm max-w-none">
                            <ReactMarkdown
                              components={{
                                code({ node, inline, className, children, ...props }) {
                                  return inline ? (
                                    <code className="bg-muted px-1 py-0.5 rounded text-xs font-mono" {...props}>{children}</code>
                                  ) : (
                                    <pre className="bg-background rounded-lg p-3 overflow-x-auto">
                                      <code className="text-xs font-mono" {...props}>{children}</code>
                                    </pre>
                                  );
                                }
                              }}
                            >
                              {msg.content}
                            </ReactMarkdown>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 px-3 py-2 border-t border-border">
                          <button
                            onClick={() => copyText(msg.content)}
                            className="btn-ghost p-1 h-auto text-xs gap-1"
                          >
                            {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                          </button>
                          <button
                            onClick={() => insertCode(msg.content)}
                            className="btn-ghost p-1 h-auto text-xs gap-1"
                          >
                            <Code2 className="w-3 h-3" />
                            <span>Insert</span>
                          </button>
                          {msg.tokens && (
                            <span className="text-xs text-muted-foreground ml-auto">
                              {msg.tokens.total_tokens} tokens
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </motion.div>
                ))}

                {aiLoading && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    AI is thinking...
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Input */}
              <div className="p-3 border-t border-border">
                {(activeAction === 'generate' || activeAction === 'chat') ? (
                  <div className="flex gap-2">
                    <textarea
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          runAI();
                        }
                      }}
                      className="input flex-1 resize-none text-sm"
                      rows={3}
                      placeholder={activeAction === 'generate'
                        ? 'Describe the code you want...'
                        : 'Ask anything about your code...'
                      }
                    />
                    <button
                      onClick={runAI}
                      disabled={aiLoading || !prompt}
                      className="btn-primary px-3 self-end"
                    >
                      {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <SendHorizontal className="w-4 h-4" />}
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={runAI}
                    disabled={aiLoading || !editorContent}
                    className="btn-primary w-full justify-center"
                  >
                    {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : AI_ACTIONS.find(a => a.id === activeAction)?.icon && (() => {
                      const { icon: Icon } = AI_ACTIONS.find(a => a.id === activeAction);
                      return <Icon className="w-4 h-4" />;
                    })()}
                    {aiLoading ? 'Processing...' : `${AI_ACTIONS.find(a => a.id === activeAction)?.label} Code`}
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
