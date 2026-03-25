import React, { useState } from 'react';
import { 
  Plus, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  FileCode, 
  MoreVertical,
  Edit2
} from 'lucide-react';
import useStore from '../../store/useStore';

export default function TabBar() {
  const { tabs, activeTabId, setActiveTab, addTab, removeTab, updateTabState } = useStore();
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  const handleAddTab = () => {
    addTab();
  };

  const startEditing = (e, tab) => {
    e.stopPropagation();
    setEditingId(tab.id);
    setEditName(tab.name);
  };

  const saveName = (tabId) => {
    if (editName.trim()) {
      updateTabState(tabId, { name: editName });
    }
    setEditingId(null);
  };

  return (
    <div className="h-12 bg-dark-900/50 border-b border-dark-800/50 flex items-center px-4 overflow-x-auto no-scrollbar scroll-smooth">
      <div className="flex items-center gap-1 min-w-max">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-3 px-4 py-1.5 rounded-t-xl text-[11px] font-bold uppercase tracking-widest transition-all cursor-pointer group relative min-w-[120px] max-w-[200px] ${
              activeTabId === tab.id 
                ? 'bg-dark-950 text-primary-400 border-x border-t border-dark-800/50 -mb-[1px] shadow-[0_-4px_10px_rgba(0,0,0,0.2)]' 
                : 'text-dark-500 hover:text-dark-300'
            }`}
          >
            <FileCode className={`w-3.5 h-3.5 ${activeTabId === tab.id ? 'text-primary-500' : 'text-dark-600'}`} />
            
            <div className="flex-1 truncate">
              {editingId === tab.id ? (
                <input 
                  autoFocus
                  className="bg-transparent border-none outline-none w-full text-white"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onBlur={() => saveName(tab.id)}
                  onKeyDown={(e) => e.key === 'Enter' && saveName(tab.id)}
                />
              ) : (
                <span>{tab.name}</span>
              )}
            </div>

            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button 
                onClick={(e) => startEditing(e, tab)}
                className="p-1 hover:bg-dark-800 rounded transition-colors"
                title="Rename Tab"
              >
                <Edit2 className="w-2.5 h-2.5" />
              </button>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  removeTab(tab.id);
                }}
                className="p-1 hover:bg-red-500/20 hover:text-red-400 rounded transition-colors"
                title="Remove Tab"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            {activeTabId === tab.id && (
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-primary-500 rounded-full mx-2" />
            )}
          </div>
        ))}

        <button 
          onClick={handleAddTab}
          className="p-2 ml-2 text-dark-500 hover:text-primary-400 hover:bg-primary-500/5 rounded-lg transition-all active:scale-90"
          title="Add New Query Tab"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
