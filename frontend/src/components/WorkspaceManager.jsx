import React, { useState, useEffect } from 'react';
import { 
  Folder, 
  Plus, 
  Search, 
  Trash2, 
  ChevronRight, 
  Loader, 
  Layout, 
  Database,
  Briefcase
} from 'lucide-react';
import useStore from '../store/useStore';
import api from '../lib/api';

export default function WorkspaceManager() {
  const { user, workspaces, setWorkspaces, setCurrentWorkspace } = useStore();
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchWorkspaces();
  }, []);

  const fetchWorkspaces = async () => {
    try {
      const { data } = await api.get('/workspaces');
      setWorkspaces(data);
    } catch (err) {
      console.error('Failed to fetch workspaces');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateWorkspace = async (e) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;

    setCreating(true);
    try {
      const { data } = await api.post('/workspaces', { name: newWorkspaceName });
      setWorkspaces([data, ...workspaces]);
      setNewWorkspaceName('');
      // Automatically enter the new workspace
      setCurrentWorkspace(data);
    } catch (err) {
      console.error('Failed to create workspace');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteWorkspace = async (e, id) => {
    e.stopPropagation();
    if (!confirm('Are you sure? This will delete all queries in this workspace.')) return;

    try {
      await api.delete(`/workspaces/${id}`);
      setWorkspaces(workspaces.filter(w => w.id !== id));
    } catch (err) {
      console.error('Failed to delete workspace');
    }
  };

  const filteredWorkspaces = workspaces.filter(w => 
    w.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 bg-dark-950 min-h-screen">
      <div className="w-full max-w-4xl animate-slide-up">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-primary-600/20 rounded-2xl flex items-center justify-center ring-1 ring-primary-500/30">
              <Briefcase className="w-7 h-7 text-primary-500" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white tracking-tight">Your Workspaces</h1>
              <p className="text-dark-500 text-sm mt-1">Organize your SQL queries into distinct projects.</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-500 group-focus-within:text-primary-400 transition-colors" />
              <input 
                type="text"
                placeholder="Search workspaces..."
                className="glass-input pl-10 pr-4 py-2 w-64"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Create New Card */}
          <div className="glass-card p-6 border-dashed border-primary-500/30 hover:border-primary-500/60 transition-all group flex flex-col h-[200px]">
            <h3 className="text-sm font-bold text-white mb-4 uppercase tracking-widest flex items-center gap-2">
              <Plus className="w-4 h-4 text-primary-500" />
              New Room
            </h3>
            <form onSubmit={handleCreateWorkspace} className="mt-auto">
              <input 
                type="text"
                placeholder="e.g. Sales Analysis"
                className="glass-input w-full mb-3 text-sm py-2 px-3"
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                disabled={creating}
              />
              <button 
                type="submit"
                disabled={creating || !newWorkspaceName.trim()}
                className="glass-btn-primary w-full py-2 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2"
              >
                {creating ? <Loader className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                Create Workspace
              </button>
            </form>
          </div>

          {/* List Workspaces */}
          {loading ? (
            Array(2).fill(0).map((_, i) => (
              <div key={i} className="glass-card h-[200px] animate-pulse opacity-50" />
            ))
          ) : (
            filteredWorkspaces.map(workspace => (
              <div 
                key={workspace.id}
                onClick={() => setCurrentWorkspace(workspace)}
                className="glass-card p-6 hover:border-primary-500/40 transition-all group cursor-pointer flex flex-col h-[200px] relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button 
                    onClick={(e) => handleDeleteWorkspace(e, workspace.id)}
                    className="p-2 text-dark-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="w-12 h-12 bg-dark-800/50 rounded-xl flex items-center justify-center mb-4 ring-1 ring-dark-700/50 group-hover:ring-primary-500/30 group-hover:bg-primary-500/10 transition-all">
                  <Folder className="w-6 h-6 text-dark-400 group-hover:text-primary-500" />
                </div>
                
                <h3 className="text-xl font-bold text-white group-hover:text-primary-400 transition-colors">
                  {workspace.name}
                </h3>
                
                <div className="mt-auto flex items-center justify-between pt-4 border-t border-dark-800/50">
                  <span className="text-[10px] font-bold text-dark-500 uppercase tracking-widest">
                    {new Date(workspace.created_at).toLocaleDateString()}
                  </span>
                  <div className="flex items-center gap-1 text-primary-500 text-xs font-bold uppercase tracking-widest group-hover:translate-x-1 transition-transform">
                    Enter <ChevronRight className="w-3 h-3" />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {!loading && filteredWorkspaces.length === 0 && search && (
          <div className="text-center py-20 px-6 glass-card mt-6">
            <Search className="w-12 h-12 text-dark-700 mx-auto mb-4" />
            <h3 className="text-white font-bold text-lg mb-1">No workspaces found</h3>
            <p className="text-dark-500 text-sm">No results match "{search}"</p>
          </div>
        )}
      </div>
    </div>
  );
}
