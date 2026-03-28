import React, { useEffect, useState } from 'react';
import { 
  Play, Plus, Save, Trash2, Sparkles, Sigma, GitMerge, Activity, 
  Table as TableIcon, FileCode, Columns, Layers, 
  BookOpen, Award, Home, Briefcase, Code, AlertCircle, Loader,
  ChevronLeft, LogOut, Database, Settings, Layout, Upload
} from 'lucide-react';
import useStore from '../store/useStore';
import api from '../lib/api';
import VisualBuilder from '../components/builder/VisualBuilder';
import TabBar from '../components/builder/TabBar';
import WorkspaceManager from '../components/WorkspaceManager';
import { generateQueryJson } from '../lib/SqlGenerator';
import { SQL_LESSONS } from '../data/sqlLessons';

export default function Dashboard() {
  const { 
    user, 
    logout, 
    tables, 
    setTables, 
    currentWorkspace,
    setCurrentWorkspace,
    tabs,
    addTab,
    activeTabId,
    setActiveTab,
    updateTabState,
    getActiveTab,
    history,
    setHistory
  } = useStore();

  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const [activeViewTab, setActiveViewTab] = useState('sql'); // sql vs results
  const [activeModule, setActiveModule] = useState('practice'); // practice, learn, exams, home
  const [activeLesson, setActiveLesson] = useState(null);
  const [generatedSql, setGeneratedSql] = useState('-- Connect blocks to see SQL');
  const [isSaving, setIsSaving] = useState(false);

  // ... (existing helper function calls)

  const handleStartLesson = (lesson) => {
    setActiveLesson(lesson);
    setActiveModule('practice');
    // For now, we don't clear the canvas to let users experiment, 
    // but in a real app we'd load a template if defined.
  };

  const checkAnswer = async () => {
    if (!activeLesson || !activeTab) return;

    // 1. Basic block validation
    const queryJson = generateQueryJson(activeTab.nodes, activeTab.edges);
    const nodes = activeTab.nodes;

    // Check if target table is used
    if (queryJson.table !== activeLesson.targetTable) {
      alert(`Oops! You should use the "${activeLesson.targetTable}" table for this lesson.`);
      return;
    }

    // Check for expected nodes
    const missingNodes = activeLesson.expectedNodes.filter(type => !nodes.some(n => n.type === type));
    if (missingNodes.length > 0) {
      alert(`Almost there! Try using the ${missingNodes.join(' and ')} block(s).`);
      return;
    }

    // 2. Data validation (In a real app, we'd compare row counts/hashes/signatures)
    // For MVP, if they have the right blocks and no errors, we count it as pass.
    alert("🎉 Brilliant! You've mastered this lesson.");
    setActiveLesson(null);
  };

  // Helper to get active tab data
  const activeTab = getActiveTab();

  // Load workspace queries when workspace changes
  useEffect(() => {
    if (currentWorkspace) {
      loadWorkspaceQueries();
      fetchTables();
      fetchHistory();
    }
  }, [currentWorkspace?.id]);

  // Real-time SQL Generation logic (Redirected to active tab)
  useEffect(() => {
    if (activeTab) {
      const query = generateQueryJson(activeTab.nodes, activeTab.edges);
      if (query && query.table) {
        const buildPreview = (q) => {
          let selectList = q.select.map(c => `"${c}"`).join(', ');
          
          if (q.aggregates && q.aggregates.length > 0) {
            const aggStrs = q.aggregates.map(agg => `${agg.func}(${agg.column === '*' ? '*' : `"${agg.column}"`})`);
            selectList = selectList === '"*"' ? aggStrs.join(', ') : `${selectList}, ${aggStrs.join(', ')}`;
          }

          let sql = `SELECT ${q.distinct ? 'DISTINCT ' : ''}${selectList}\nFROM "${q.table}"`;
          
          if (q.joins && q.joins.length > 0) {
            q.joins.forEach(j => {
              sql += `\n${j.type || 'INNER'} JOIN "${j.table}" ON "${q.table}"."${j.on.left}" = "${j.table}"."${j.on.right}"`;
            });
          }

          if (q.where.length > 0) {
            sql += `\nWHERE ${q.where.map(w => `"${w.column}" ${w.operator} '${w.value}'`).join(' AND ')}`;
          }

          if (q.groupBy) {
            sql += `\nGROUP BY "${q.groupBy}"`;
            if (q.having && q.having.length > 0) {
              sql += `\nHAVING ${q.having.map(h => `${h.aggregate} ${h.operator} '${h.value}'`).join(' AND ')}`;
            }
          }

          if (q.orderBy) {
            sql += `\nORDER BY "${q.orderBy.column}" ${q.orderBy.order}`;
          }

          if (q.limit) sql += `\nLIMIT ${q.limit}`;

          if (q.union && q.union.query) {
            sql = `(${sql})\n${q.union.mode}\n(${buildPreview(q.union.query)})`;
          }

          return sql;
        };

        setGeneratedSql(buildPreview(query) + ';');
      } else {
        setGeneratedSql('-- Connect SELECT and FROM blocks to generate SQL');
      }
    } else {
      setGeneratedSql('-- Create a tab to start building');
    }
  }, [activeTab?.nodes, activeTab?.edges]);
  
  // Auto-save logic (Debounced)
  useEffect(() => {
    if (!activeTab || !currentWorkspace) return;
    
    const timer = setTimeout(() => {
      // Only save if there's actually something to save
      if (activeTab.nodes.length > 0) {
        handleSaveQuery();
      }
    }, 2000); // 2 second debounce

    return () => clearTimeout(timer);
  }, [activeTab?.nodes, activeTab?.edges, activeTab?.name]);

  const loadWorkspaceQueries = async () => {
    try {
      const { data } = await api.get(`/workspaces/${currentWorkspace.id}/queries`);
      if (data.length > 0) {
        // Clear current tabs and load from DB
        const loadedTabs = data.map(q => ({
          id: q.id,
          name: q.name,
          nodes: JSON.parse(q.nodes_json),
          edges: JSON.parse(q.edges_json),
          lastQueryResult: null,
          queryError: null,
          isExecuting: false
        }));
        // We use a custom setter or just add them
        useStore.setState({ tabs: loadedTabs, activeTabId: loadedTabs[0].id });
      } else {
        // Create an initial tab if empty
        addTab();
      }
    } catch (err) {
      console.error('Failed to load queries');
    }
  };

  const fetchHistory = async () => {
    try {
      const { data } = await api.get('/query/history');
      setHistory(data);
    } catch (err) {
      console.error('Failed to fetch history');
    }
  };

  const fetchTables = async () => {
    try {
      const { data } = await api.get('/query/tables');
      setTables(data);
    } catch (err) {
      console.error('Failed to fetch tables');
    }
  };

  const handleDeleteTable = async (tableName) => {
    if (!window.confirm(`Are you sure you want to delete the table "${tableName}"? This cannot be undone.`)) return;
    
    try {
      await api.delete(`/query/tables/${tableName}`);
      setTables(tables.filter(t => t !== tableName));
    } catch (err) {
      setError(err.response?.data?.error || "Failed to delete table");
    }
  };

  const handleSaveQuery = async () => {
    if (!activeTab || isSaving) return;
    setIsSaving(true);
    try {
      const payload = {
        id: activeTab.id, // Now uses UUID strings from Postgres
        name: activeTab.name,
        nodes: activeTab.nodes,
        edges: activeTab.edges
      };
      const { data } = await api.post(`/workspaces/${currentWorkspace.id}/queries`, payload);
      // Update local tab ID if it was temporary
      if (activeTab.id !== data.id) {
        updateTabState(activeTab.id, { id: data.id });
      }
    } catch (err) {
      setError('Failed to save query');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setIsUploading(true);
    setError('');

    try {
      await api.post('/upload', formData);
      await fetchTables();
    } catch (err) {
      setError(err.response?.data?.error || 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  // If no workspace selected, show Manager
  if (!currentWorkspace) {
    return (
      <div className="h-screen flex flex-col bg-dark-950">
        <header className="h-16 border-b border-dark-800/50 flex items-center justify-between px-6 bg-dark-900/30 backdrop-blur-xl z-20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-600/20 rounded-xl flex items-center justify-center ring-1 ring-primary-500/30">
              <Database className="w-5 h-5 text-primary-500" />
            </div>
            <h1 className="text-lg font-bold text-white tracking-tight">SQL Visual Builder</h1>
          </div>
          <button onClick={logout} className="p-2 text-dark-400 hover:text-red-400 hover:bg-red-400/10 rounded-lg">
            <LogOut className="w-5 h-5" />
          </button>
        </header>
        <WorkspaceManager />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-dark-950 overflow-hidden text-dark-50">
      {/* Workspace Header */}
      <header className="h-14 border-b border-dark-800/50 flex items-center justify-between px-6 bg-dark-900/40 backdrop-blur-xl z-20 shrink-0">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setCurrentWorkspace(null)}
            className="p-1.5 text-dark-500 hover:text-white hover:bg-dark-800 rounded-lg transition-all"
            title="Back to Workspaces"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3 pl-2 border-l border-dark-800">
            <div className="w-8 h-8 bg-primary-500/10 rounded-lg flex items-center justify-center border border-primary-500/20">
              <Briefcase className="w-4 h-4 text-primary-500" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-white leading-none">{currentWorkspace.name}</h1>
              <p className="text-[10px] text-dark-500 uppercase tracking-widest font-bold mt-1">Project Workspace</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button 
            onClick={handleSaveQuery}
            disabled={isSaving || !activeTab}
            className="flex items-center gap-2 px-3 py-1.5 bg-dark-800 hover:bg-dark-700 disabled:opacity-50 text-dark-200 border border-dark-700 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all"
          >
            {isSaving ? <Loader className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
            Save All
          </button>
          
          <div className="h-6 w-[1px] bg-dark-800 mx-1" />

          <div className="flex items-center gap-2 px-3 py-1 bg-dark-900/50 rounded-lg border border-dark-800">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
            <span className="text-[10px] font-medium text-dark-400">{user?.email}</span>
          </div>
          
          <button onClick={logout} className="p-1.5 text-dark-500 hover:text-red-400 transition-colors">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Module Navigation (Narrow Sidebar) */}
        <nav className="w-16 border-r border-dark-800/50 bg-dark-900/40 flex flex-col items-center py-6 gap-6 z-10 shrink-0">
          {[
            { id: 'home', icon: Home, label: 'Home' },
            { id: 'learn', icon: BookOpen, label: 'Learn' },
            { id: 'practice', icon: Layers, label: 'Practice' },
            { id: 'exams', icon: Award, label: 'Exams' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveModule(item.id)}
              className={`p-3 rounded-xl transition-all relative group ${
                activeModule === item.id 
                  ? 'bg-primary-600/20 text-primary-500 shadow-[0_0_20px_rgba(59,130,246,0.15)] ring-1 ring-primary-500/30' 
                  : 'text-dark-500 hover:text-dark-300 hover:bg-dark-800/50'
              }`}
              title={item.label}
            >
              <item.icon className="w-6 h-6" />
              {activeModule === item.id && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-500 rounded-r-full" />
              )}
            </button>
          ))}
        </nav>
        {/* Contextual Sidebar (Changes based on activeModule) */}
        <aside className="w-64 border-r border-dark-800/50 flex flex-col bg-dark-900/10 shrink-0">
          {activeModule === 'practice' && (
            <div className="flex-1 flex flex-col p-4 overflow-y-auto no-scrollbar gap-6">
              {activeLesson && (
                <div className="p-4 rounded-xl bg-primary-500/10 border border-primary-500/20 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2 text-primary-500">
                      <AlertCircle className="w-4 h-4" />
                      <span className="text-[10px] font-black uppercase tracking-widest">Challenge Active</span>
                    </div>
                    <button 
                      onClick={() => setActiveLesson(null)} 
                      className="text-[10px] text-dark-500 hover:text-white transition-colors font-bold uppercase"
                    >
                      Cancel
                    </button>
                  </div>
                  <h3 className="text-sm font-bold text-white mb-2">{activeLesson.title}</h3>
                  <p className="text-[11px] text-dark-300 leading-relaxed mb-4">{activeLesson.instructions}</p>
                  <div className="p-2.5 rounded-lg bg-dark-900/50 border border-dark-800">
                    <p className="text-[9px] font-bold text-dark-500 uppercase tracking-widest mb-1.5">Target Table</p>
                    <div className="flex items-center gap-2 text-xs text-primary-400 font-mono">
                      <Database className="w-3.5 h-3.5" />
                      {activeLesson.targetTable}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-3 px-1">
                  <h2 className="text-[10px] font-bold text-dark-500 uppercase tracking-widest">Saved Queries</h2>
                  <button onClick={() => addTab()} className="p-1 hover:bg-dark-800 rounded-md group">
                    <Plus className="w-3.5 h-3.5 text-dark-400 group-hover:text-primary-400" />
                  </button>
                </div>
                <div className="space-y-1 mb-6">
                  {tabs.map(tab => (
                    <button 
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center gap-2 w-full px-3 py-2 rounded-xl text-xs border transition-all ${
                        activeTabId === tab.id 
                          ? 'bg-primary-500/10 border-primary-500/30 text-primary-400 font-bold' 
                          : 'bg-dark-800/20 border-transparent text-dark-400 hover:border-dark-700'
                      }`}
                    >
                      <FileCode className={`w-3.5 h-3.5 ${activeTabId === tab.id ? 'text-primary-500' : 'text-dark-500'}`} />
                      <span className="truncate">{tab.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3 px-1">
                  <h2 className="text-[10px] font-bold text-dark-500 uppercase tracking-widest">Recent Activity</h2>
                  <Activity className="w-3.5 h-3.5 text-dark-500" />
                </div>
                <div className="space-y-2 mb-6">
                  {history.slice(0, 5).map((run) => (
                    <div key={run.id} className="p-2 rounded-xl bg-dark-900/50 border border-dark-800/50">
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-[8px] font-black uppercase tracking-tighter ${
                          run.status === 'success' ? 'text-green-500' : 'text-red-500'
                        }`}>
                          {run.status}
                        </span>
                        <span className="text-[8px] text-dark-600">
                          {new Date(run.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="text-[10px] text-dark-300 font-mono truncate">
                        {run.execution_time_ms}ms • {run.error_message || 'Query Successful'}
                      </div>
                    </div>
                  ))}
                  {history.length === 0 && (
                    <p className="text-[10px] text-dark-600 italic px-1">No recent runs...</p>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3 px-1">
                  <h2 className="text-[10px] font-bold text-dark-500 uppercase tracking-widest">Datasets</h2>
                  <label className="p-1 hover:bg-dark-800 rounded-md cursor-pointer group">
                    <Plus className="w-3.5 h-3.5 text-dark-400 group-hover:text-primary-400" />
                    <input type="file" className="hidden" accept=".csv,.xlsx" onChange={handleUpload} />
                  </label>
                </div>
                <div className="space-y-1">
                  {tables.map(table => (
                    <div key={table} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-dark-800/20 text-dark-300 text-xs border border-transparent hover:border-dark-700 transition-all group">
                      <TableIcon className="w-3.5 h-3.5 text-dark-500" />
                      <span className="truncate flex-1">{table}</span>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTable(table);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-500/10 rounded-md text-dark-500 hover:text-red-500 transition-all"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="text-[10px] font-bold text-dark-500 uppercase tracking-widest mb-3 px-1">SQL Blocks</h2>
                <div className="grid grid-cols-1 gap-2">
                  {['SELECT', 'FROM', 'WHERE', 'LIMIT', 'ORDER BY', 'GROUP BY', 'JOIN', 'AGGREGATE', 'DISTINCT', 'HAVING', 'UNION'].map(block => (
                    <div 
                      key={block}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('blockType', block)}
                      className="flex items-center gap-3 p-2.5 bg-dark-800/40 border border-dark-700/30 rounded-xl cursor-grab active:cursor-grabbing hover:border-primary-500/50 hover:bg-primary-500/5 transition-all group"
                    >
                      <div className="w-6 h-6 rounded-lg bg-dark-700/50 flex items-center justify-center text-primary-500 font-bold text-[10px]">
                        {block[0]}
                      </div>
                      <span className="text-[11px] font-bold text-dark-300 tracking-tight">{block}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeModule === 'learn' && (
            <div className="p-6 flex-1 overflow-y-auto no-scrollbar">
              <div className="max-w-4xl mx-auto">
                <h2 className="text-xl font-bold text-white mb-2">Interactive Learning Path</h2>
                <p className="text-dark-400 text-sm mb-8">Master SQL step-by-step with visual coding challenges.</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {SQL_LESSONS.map((lesson) => (
                    <div key={lesson.id} className="glass-card p-5 group hover:border-primary-500/50 transition-all flex flex-col">
                      <div className="flex items-start justify-between mb-4">
                        <div className="p-2.5 rounded-xl bg-primary-500/10 text-primary-500">
                          <BookOpen className="w-5 h-5" />
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-widest ${
                          lesson.level === 'Beginner' ? 'bg-green-500/10 text-green-500' : 'bg-orange-500/10 text-orange-500'
                        }`}>
                          {lesson.level}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white mb-2">{lesson.title}</h3>
                      <p className="text-xs text-dark-400 line-clamp-2 mb-6 flex-1">{lesson.description}</p>
                      
                      <button 
                        onClick={() => handleStartLesson(lesson)}
                        className="w-full py-2.5 rounded-xl bg-dark-800 text-dark-300 text-xs font-bold hover:bg-primary-500 hover:text-white transition-all flex items-center justify-center gap-2 group/btn"
                      >
                        Start Challenge
                        <ChevronRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeModule === 'home' && (
            <div className="p-4 flex-1 overflow-y-auto no-scrollbar">
              <h2 className="text-[10px] font-bold text-dark-500 uppercase tracking-widest mb-4 px-1">Overview</h2>
              <div className="space-y-2">
                <div className="p-3 bg-primary-500/10 border border-primary-500/20 rounded-xl">
                  <p className="text-[11px] text-primary-400 font-medium">Next Lesson</p>
                  <p className="text-xs font-bold text-white mt-1">The WHERE Clause</p>
                </div>
                <div className="p-3 bg-dark-800/30 border border-dark-800 rounded-xl">
                  <p className="text-[11px] text-dark-400 font-medium">Recent Activity</p>
                  <p className="text-xs font-bold text-white mt-1">Saved 'Sales_Report'</p>
                </div>
              </div>
            </div>
          )}

          <div className="p-4 bg-dark-900/50 border-t border-dark-800/50">
             {isUploading && (
               <div className="flex items-center gap-2 text-[10px] text-primary-400 mb-2 font-bold uppercase tracking-wider">
                 <Loader className="w-3 h-3 animate-spin" />
                 Uploading...
               </div>
             )}
             {error && (
               <div className="text-[10px] text-red-500 mb-2 bg-red-500/10 p-2 rounded-lg border border-red-500/20">
                 {error}
               </div>
             )}
          </div>
        </aside>

        {/* Main Workspace (Switch Views) */}
        <main className="flex-1 flex flex-col bg-dark-950 overflow-hidden">
          {activeModule === 'practice' && (
            <>
              <TabBar />
              <div className="flex-1 relative flex flex-col overflow-hidden">
                {activeTab ? (
                  <>
                    <VisualBuilder />
                    
                    {/* Fixed Panels */}
                    <div className="h-[280px] border-t border-dark-800/50 bg-dark-900/80 backdrop-blur-xl flex flex-col z-10 shrink-0">
                      <div className="h-10 border-b border-dark-800/50 flex items-center justify-between px-4">
                        <div className="flex items-center gap-6">
                          <button 
                            onClick={() => setActiveViewTab('sql')}
                            className={`text-[10px] font-bold uppercase tracking-widest h-10 px-1 border-b-2 transition-all ${
                              activeViewTab === 'sql' ? 'text-primary-500 border-primary-500' : 'text-dark-500 border-transparent'
                            }`}
                          >
                            SQL Code
                          </button>
                          <button 
                            onClick={() => setActiveViewTab('results')}
                            className={`text-[10px] font-bold uppercase tracking-widest h-10 px-1 border-b-2 transition-all ${
                              activeViewTab === 'results' ? 'text-primary-500 border-primary-500' : 'text-dark-500 border-transparent'
                            }`}
                          >
                            Results {activeTab.lastQueryResult?.rowCount ? `(${activeTab.lastQueryResult.rowCount})` : ''}
                          </button>
                        </div>
                        <div className="flex items-center gap-3">
                          {activeLesson && (
                            <button 
                              onClick={checkAnswer}
                              className="flex items-center gap-2 px-3 py-1 bg-primary-600/20 hover:bg-primary-600/30 text-primary-500 border border-primary-500/30 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all"
                            >
                              <Sparkles className="w-3 h-3" />
                              Submit Challenge
                            </button>
                          )}
                          <div className={activeLesson ? "h-4 w-[1px] bg-dark-800" : ""} />
                          <button 
                            disabled={activeTab.isExecuting || !activeTab.nodes.some(n => n.type === 'SELECT')}
                            onClick={async () => {
                              const query = generateQueryJson(activeTab.nodes, activeTab.edges);
                              updateTabState(activeTab.id, { isExecuting: true, queryError: null });
                              try {
                                const { data } = await api.post('/query/run', query);
                                updateTabState(activeTab.id, { 
                                  lastQueryResult: data,
                                  isExecuting: false 
                                });
                                fetchHistory(); // Refresh history
                                setActiveViewTab('results');
                              } catch (err) {
                                updateTabState(activeTab.id, { 
                                  queryError: err.response?.data?.error || 'Execution failed',
                                  isExecuting: false 
                                });
                                fetchHistory(); // Refresh history even on fail
                              }
                            }}
                            className="flex items-center gap-2 px-3 py-1 bg-primary-500 hover:bg-primary-600 disabled:opacity-50 text-white rounded-lg text-[10px] font-black uppercase tracking-widest transition-all shadow-[0_0_15px_rgba(59,130,246,0.3)]"
                          >
                            {activeTab.isExecuting ? <Loader className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 fill-current" />}
                            Run Query
                          </button>
                        </div>
                      </div>

                      <div className="flex-1 overflow-auto">
                        {activeViewTab === 'sql' ? (
                          <pre className="p-4 font-mono text-xs text-blue-400 select-all">{generatedSql}</pre>
                        ) : (
                          <div className="h-full">
                            {activeTab.isExecuting ? (
                              <div className="flex items-center justify-center h-full gap-3 opacity-50">
                                <Loader className="w-6 h-6 animate-spin text-primary-500" />
                                <span className="text-xs font-bold uppercase tracking-widest text-dark-500">Executing...</span>
                              </div>
                            ) : activeTab.queryError ? (
                              <div className="p-6 text-red-500 bg-red-500/5 h-full flex items-center justify-center">
                                <AlertCircle className="w-5 h-5 mr-3" />
                                <p className="text-xs font-medium">{activeTab.queryError}</p>
                              </div>
                            ) : activeTab.lastQueryResult ? (
                              <table className="w-full text-left border-collapse text-[11px]">
                                <thead className="sticky top-0 bg-dark-900 z-10">
                                  <tr className="border-b border-dark-800">
                                    {Object.keys(activeTab.lastQueryResult.results[0] || {}).map(k => (
                                      <th key={k} className="px-3 py-2 text-dark-500 font-bold uppercase tracking-wider bg-dark-900 shadow-sm border-r border-dark-800 last:border-0">{k}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-dark-800">
                                  {activeTab.lastQueryResult.results.map((r, i) => (
                                    <tr key={i} className="hover:bg-primary-500/5 group">
                                      {Object.values(r).map((v, j) => (
                                        <td key={j} className="px-3 py-1.5 text-dark-300 group-hover:text-white border-r border-dark-800/50 last:border-0">{String(v ?? 'NULL')}</td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            ) : (
                              <div className="flex flex-col items-center justify-center h-full gap-2 opacity-20">
                                <Layers className="w-12 h-12 text-dark-500" />
                                <p className="text-[10px] font-bold uppercase tracking-widest text-dark-500">Drag blocks & connect to see results</p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center gap-4 text-dark-500">
                    <div className="w-16 h-16 bg-dark-900 rounded-full flex items-center justify-center ring-1 ring-dark-800">
                      <Plus className="w-8 h-8 text-dark-700" />
                    </div>
                    <div className="text-center">
                      <h3 className="text-white font-bold opacity-70">No active query tab</h3>
                      <p className="text-xs mt-1">Create a new tab to start building SQL.</p>
                    </div>
                    <button onClick={() => addTab()} className="glass-btn-primary px-6 py-2 mt-2">New Tab</button>
                  </div>
                )}
              </div>
            </>
          )}

          {activeModule === 'learn' && (
            <div className="p-10 flex-1 overflow-auto bg-dark-950">
              <div className="max-w-4xl mx-auto">
                <div className="flex items-center gap-4 mb-8">
                  <div className="w-12 h-12 bg-primary-600/20 rounded-xl flex items-center justify-center border border-primary-500/30">
                    <BookOpen className="w-6 h-6 text-primary-500" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-white tracking-tight">Learn SQL Visually</h2>
                    <p className="text-dark-500 text-sm">Interactive lessons to master the most powerful language for data.</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {SQL_LESSONS.map((lesson) => (
                    <div key={lesson.id} className={`glass-card p-6 border-dark-800 bg-dark-900/50 relative overflow-hidden group transition-all hover:border-primary-500/30 ${lesson.level === 'Advanced' ? 'opacity-80' : ''}`}>
                      <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <Code className="w-16 h-16 text-primary-500 rotate-12" />
                      </div>
                      <span className={`text-[9px] font-bold uppercase tracking-widest mb-2 block ${
                        lesson.level === 'Beginner' ? 'text-green-500' : 
                        lesson.level === 'Intermediate' ? 'text-yellow-500' : 'text-purple-500'
                      }`}>
                        {lesson.level}
                      </span>
                      <h3 className="text-xl font-bold text-white mb-2 tracking-tight">{lesson.title}</h3>
                      <p className="text-sm text-dark-400 mb-6 leading-relaxed line-clamp-2">{lesson.description}</p>
                      <button 
                        onClick={() => {
                          setActiveModule('practice');
                          // Logic to load lesson context (TDB)
                        }}
                        className="glass-btn-primary w-full py-2.5"
                      >
                        Start Lesson
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeModule === 'home' && (
            <div className="p-8 flex-1 flex flex-col items-center justify-center text-center">
               <div className="w-20 h-20 bg-dark-900 rounded-3xl flex items-center justify-center border border-dark-800 mb-6 shadow-2xl">
                 <Briefcase className="w-10 h-10 text-primary-500" />
               </div>
               <h2 className="text-3xl font-bold text-white tracking-tight mb-2">Welcome back to {currentWorkspace.name}</h2>
               <p className="text-dark-500 max-w-lg mb-10 leading-relaxed font-medium">You have {tabs.length} active queries and {tables.length} available datasets. Choose a module from the sidebar to continue your work.</p>
               
               <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl">
                 {[
                   { label: 'Saved Queries', value: tabs.length, icon: FileCode },
                   { label: 'Available Tables', value: tables.length, icon: TableIcon },
                   { label: 'Practice Hours', value: '12.5h', icon: Play },
                 ].map((stat, i) => (
                   <div key={i} className="glass-card p-6 flex items-center gap-4">
                      <div className="w-12 h-12 bg-dark-800 rounded-xl flex items-center justify-center">
                        <stat.icon className="w-6 h-6 text-dark-400" />
                      </div>
                      <div className="text-left">
                        <div className="text-2xl font-bold text-white">{stat.value}</div>
                        <div className="text-[10px] font-bold text-dark-500 uppercase tracking-widest">{stat.label}</div>
                      </div>
                   </div>
                 ))}
               </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
