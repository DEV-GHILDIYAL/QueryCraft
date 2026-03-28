import { create } from 'zustand';

const useStore = create((set, get) => ({
  // Auth State
  user: JSON.parse(localStorage.getItem('user')) || null,
  token: localStorage.getItem('token') || null,
  tenantId: localStorage.getItem('tenantId') || null,
  
  setAuth: (user, token, tenantId) => {
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', token);
    localStorage.setItem('tenantId', tenantId);
    set({ user, token, tenantId });
  },
  
  logout: () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    localStorage.removeItem('tenantId');
    set({ 
      user: null, 
      token: null, 
      tenantId: null,
      workspaces: [], 
      currentWorkspace: null,
      tabs: [],
      activeTabId: null,
      tables: []
    });
  },

  // Workspace State
  workspaces: [],
  currentWorkspace: null,
  history: [],
  setWorkspaces: (workspaces) => set({ workspaces }),
  setCurrentWorkspace: (workspace) => set({ 
    currentWorkspace: workspace,
    tabs: [], // Clear tabs when switching workspace (will load from API)
    activeTabId: null
  }),
  setHistory: (history) => set({ history }),

  // Multi-Tab Visual Builder State
  // Tab structure: { id, name, nodes: [], edges: [], lastQueryResult: null, queryError: null, isExecuting: false }
  tabs: [],
  activeTabId: null,
  
  setActiveTab: (tabId) => set({ activeTabId: tabId }),
  
  addTab: (tab) => set((state) => {
    const newTab = tab || { 
      id: `tab_${Date.now()}`, 
      name: 'New Query', 
      nodes: [], 
      edges: [],
      lastQueryResult: null,
      queryError: null,
      isExecuting: false
    };
    return { 
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id
    };
  }),
  
  removeTab: (tabId) => set((state) => {
    const newTabs = state.tabs.filter(t => t.id !== tabId);
    let newActiveId = state.activeTabId;
    if (state.activeTabId === tabId) {
      newActiveId = newTabs.length > 0 ? newTabs[newTabs.length - 1].id : null;
    }
    return { tabs: newTabs, activeTabId: newActiveId };
  }),

  updateTabState: (tabId, updates) => set((state) => ({
    tabs: state.tabs.map(t => t.id === tabId ? { ...t, ...updates } : t)
  })),

  // Current active tab shorthand helper (for convenience)
  // Note: Since this is a hook, we access it via state in components
  
  // Database State (Global per Workspace)
  tables: [],
  setTables: (tables) => set({ tables }),

  // Visual Builder Shorthands (Redirect to Active Tab)
  // This maintains compatibility with existing components but maps to the active tab
  setNodes: (nextNodes) => set((state) => {
    if (!state.activeTabId) return state;
    const tab = state.tabs.find(t => t.id === state.activeTabId);
    if (!tab) return state;
    
    const nodes = typeof nextNodes === 'function' ? nextNodes(tab.nodes) : nextNodes;
    return {
      tabs: state.tabs.map(t => t.id === state.activeTabId ? { ...t, nodes } : t)
    };
  }),

  setEdges: (nextEdges) => set((state) => {
    if (!state.activeTabId) return state;
    const tab = state.tabs.find(t => t.id === state.activeTabId);
    if (!tab) return state;

    const edges = typeof nextEdges === 'function' ? nextEdges(tab.edges) : nextEdges;
    return {
      tabs: state.tabs.map(t => t.id === state.activeTabId ? { ...t, edges } : t)
    };
  }),

  setQueryResult: (result) => set((state) => ({
    tabs: state.tabs.map(t => t.id === state.activeTabId ? { ...t, lastQueryResult: result, queryError: null } : t)
  })),

  setExecuting: (isExecuting) => set((state) => ({
    tabs: state.tabs.map(t => t.id === state.activeTabId ? { ...t, isExecuting } : t)
  })),

  setQueryError: (error) => set((state) => ({
    tabs: state.tabs.map(t => t.id === state.activeTabId ? { ...t, queryError: error, lastQueryResult: null } : t)
  })),

  // Selectors
  getActiveTab: () => {
    const state = get();
    return state.tabs.find(t => t.id === state.activeTabId) || null;
  }
}));

export default useStore;
