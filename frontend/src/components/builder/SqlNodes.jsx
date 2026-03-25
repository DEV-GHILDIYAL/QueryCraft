import React from 'react';
import { Handle, Position } from 'reactflow';
import { Settings, Layout, Filter, Hash, Table as TableIcon, Layers, Link, Sigma, Sparkles, Activity, GitMerge } from 'lucide-react';

const SelectNode = ({ data }) => {
  return (
    <div className="glass-card min-w-[180px] p-4 border-l-4 border-l-blue-500 shadow-xl animate-slide-up group">
      <div className="flex items-center gap-2 mb-3 border-b border-dark-800 pb-2">
        <Layout className="w-4 h-4 text-blue-400" />
        <span className="text-xs font-bold text-dark-300 uppercase tracking-wider">SELECT</span>
      </div>
      <div className="space-y-2">
        <div className="text-[10px] text-dark-500 font-bold uppercase mb-1">Columns</div>
        <input 
          type="text" 
          placeholder="e.g. name, age or *"
          className="glass-input text-[11px] py-1 px-2 mb-1"
          value={data.columns || ''}
          onChange={(e) => data.onChange('columns', e.target.value)}
        />
        <p className="text-[9px] text-dark-600 italic">Comma separated list</p>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-blue-500" />
    </div>
  );
};

const FromNode = ({ data }) => {
  return (
    <div className="glass-card min-w-[180px] p-4 border-l-4 border-l-purple-500 shadow-xl animate-slide-up">
      <Handle type="target" position={Position.Top} className="!bg-blue-500" />
      <div className="flex items-center gap-2 mb-3 border-b border-dark-800 pb-2">
        <TableIcon className="w-4 h-4 text-purple-400" />
        <span className="text-xs font-bold text-dark-300 uppercase tracking-wider">FROM</span>
      </div>
      <div className="space-y-2">
        <div className="text-[10px] text-dark-500 font-bold uppercase mb-1">Table Name</div>
        <select 
          className="glass-input text-[11px] py-1 px-2 appearance-none"
          value={data.table || ''}
          onChange={(e) => data.onChange('table', e.target.value)}
        >
          <option value="">Select a table...</option>
          {data.tables?.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-purple-500" />
    </div>
  );
};

const WhereNode = ({ data }) => {
  return (
    <div className="glass-card min-w-[220px] p-4 border-l-4 border-l-orange-500 shadow-xl animate-slide-up">
      <Handle type="target" position={Position.Top} className="!bg-purple-500" />
      <div className="flex items-center gap-2 mb-3 border-b border-dark-800 pb-2">
        <Filter className="w-4 h-4 text-orange-400" />
        <span className="text-xs font-bold text-dark-300 uppercase tracking-wider">WHERE</span>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-2">
        <div>
          <div className="text-[10px] text-dark-500 font-bold uppercase mb-1">Column</div>
          <input 
            type="text" 
            placeholder="col"
            className="glass-input text-[11px] py-1 px-2"
            value={data.column || ''}
            onChange={(e) => data.onChange('column', e.target.value)}
          />
        </div>
        <div>
          <div className="text-[10px] text-dark-500 font-bold uppercase mb-1">Op</div>
          <select 
            className="glass-input text-[11px] py-1 px-2"
            value={data.operator || '='}
            onChange={(e) => data.onChange('operator', e.target.value)}
          >
            <option value="=">=</option>
            <option value="!=">!=</option>
            <option value=">">&gt;</option>
            <option value="<">&lt;</option>
            <option value="LIKE">LIKE</option>
          </select>
        </div>
      </div>
      <div>
        <div className="text-[10px] text-dark-500 font-bold uppercase mb-1">Value</div>
        <input 
          type="text" 
          placeholder="value"
          className="glass-input text-[11px] py-1 px-2"
          value={data.value || ''}
          onChange={(e) => data.onChange('value', e.target.value)}
        />
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-orange-500" />
    </div>
  );
};

const LimitNode = ({ data }) => {
  return (
    <div className="glass-card min-w-[150px] p-4 border-l-4 border-l-emerald-500 shadow-xl animate-slide-up">
      <Handle type="target" position={Position.Top} className="!bg-orange-500" />
      <div className="flex items-center gap-2 mb-3 border-b border-dark-800 pb-2">
        <Hash className="w-4 h-4 text-emerald-400" />
        <span className="text-xs font-bold text-dark-300 uppercase tracking-wider">LIMIT</span>
      </div>
      <div className="space-y-2">
        <div className="text-[10px] text-dark-500 font-bold uppercase mb-1">Rows</div>
        <input 
          type="number" 
          placeholder="500"
          className="glass-input text-[11px] py-1 px-2"
          value={data.limit || 100}
          max={500}
          min={1}
          onChange={(e) => data.onChange('limit', e.target.value)}
        />
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-emerald-500" />
    </div>
  );
};

const OrderNode = ({ data }) => {
  return (
    <div className="glass-card min-w-[180px] p-4 border-l-4 border-l-pink-500 shadow-xl animate-slide-up">
      <Handle type="target" position={Position.Top} className="!bg-emerald-500" />
      <div className="flex items-center gap-2 mb-3 border-b border-dark-800 pb-2">
        <Settings className="w-4 h-4 text-pink-400" />
        <span className="text-xs font-bold text-dark-300 uppercase tracking-wider">ORDER BY</span>
      </div>
      <div className="space-y-2">
        <div>
          <div className="text-[10px] text-dark-500 font-bold uppercase mb-1">Column</div>
          <input 
            type="text" 
            placeholder="e.g. created_at"
            className="glass-input text-[11px] py-1 px-2"
            value={data.column || ''}
            onChange={(e) => data.onChange('column', e.target.value)}
          />
        </div>
        <div>
          <div className="text-[10px] text-dark-500 font-bold uppercase mb-1">Direction</div>
          <select 
            className="glass-input text-[11px] py-1 px-2"
            value={data.order || 'ASC'}
            onChange={(e) => data.onChange('order', e.target.value)}
          >
            <option value="ASC">ASC</option>
            <option value="DESC">DESC</option>
          </select>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-pink-500" />
    </div>
  );
};

const GroupNode = ({ data }) => {
  return (
    <div className="glass-card min-w-[180px] p-4 border-l-4 border-l-cyan-500 shadow-xl animate-slide-up">
      <Handle type="target" position={Position.Top} className="!bg-pink-500" />
      <div className="flex items-center gap-2 mb-3 border-b border-dark-800 pb-2">
        <Layers className="w-4 h-4 text-cyan-400" />
        <span className="text-xs font-bold text-dark-300 uppercase tracking-wider">GROUP BY</span>
      </div>
      <div className="space-y-2">
        <div className="text-[10px] text-dark-500 font-bold uppercase mb-1">Group Column</div>
        <input 
          type="text" 
          placeholder="e.g. category"
          className="glass-input text-[11px] py-1 px-2"
          value={data.column || ''}
          onChange={(e) => data.onChange('column', e.target.value)}
        />
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-cyan-500" />
    </div>
  );
};

const DistinctNode = ({ data }) => {
  return (
    <div className="glass-card min-w-[150px] p-4 border-l-4 border-l-amber-500 shadow-xl animate-slide-up">
      <Handle type="target" position={Position.Top} className="!bg-blue-500" />
      <div className="flex items-center gap-2 mb-3 border-b border-dark-800 pb-2">
        <Sparkles className="w-4 h-4 text-amber-400" />
        <span className="text-xs font-bold text-dark-300 uppercase tracking-wider">DISTINCT</span>
      </div>
      <p className="text-[9px] text-dark-500 italic">Unique rows only</p>
      <Handle type="source" position={Position.Bottom} className="!bg-amber-500" />
    </div>
  );
};

const HavingNode = ({ data }) => {
  return (
    <div className="glass-card min-w-[200px] p-4 border-l-4 border-l-rose-500 shadow-xl animate-slide-up">
      <Handle type="target" position={Position.Top} className="!bg-yellow-500" />
      <div className="flex items-center gap-2 mb-3 border-b border-dark-800 pb-2">
        <Activity className="w-4 h-4 text-rose-400" />
        <span className="text-xs font-bold text-dark-300 uppercase tracking-wider">HAVING</span>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-2">
        <div>
          <div className="text-[10px] text-dark-500 font-bold uppercase mb-1">Aggregate</div>
          <input 
            type="text" 
            placeholder="COUNT(*)"
            className="glass-input text-[11px] py-1 px-2"
            value={data.aggregate || ''}
            onChange={(e) => data.onChange('aggregate', e.target.value)}
          />
        </div>
        <div>
          <div className="text-[10px] text-dark-500 font-bold uppercase mb-1">Op</div>
          <select 
            className="glass-input text-[11px] py-1 px-2"
            value={data.operator || '>'}
            onChange={(e) => data.onChange('operator', e.target.value)}
          >
            <option value=">">&gt;</option>
            <option value="<">&lt;</option>
            <option value="=">=</option>
          </select>
        </div>
      </div>
      <div className="text-[10px] text-dark-500 font-bold uppercase mb-1">Value</div>
      <input 
        type="text" 
        className="glass-input text-[11px] py-1 px-2"
        value={data.value || ''}
        onChange={(e) => data.onChange('value', e.target.value)}
      />
      <Handle type="source" position={Position.Bottom} className="!bg-rose-500" />
    </div>
  );
};

const UnionNode = ({ data }) => {
  return (
    <div className="glass-card min-w-[200px] p-4 border-l-4 border-l-violet-500 shadow-xl animate-slide-up">
      <Handle type="target" position={Position.Left} id="top" className="!bg-indigo-500 !top-1/3" />
      <Handle type="target" position={Position.Left} id="bottom" className="!bg-indigo-500 !top-2/3" />
      <div className="flex items-center gap-2 mb-3 border-b border-dark-800 pb-2">
        <GitMerge className="w-4 h-4 text-violet-400" />
        <span className="text-xs font-bold text-dark-300 uppercase tracking-wider">UNION</span>
      </div>
      <select 
        className="glass-input text-[11px] py-1 px-2"
        value={data.mode || 'UNION'}
        onChange={(e) => data.onChange('mode', e.target.value)}
      >
        <option value="UNION">UNION</option>
        <option value="UNION ALL">UNION ALL</option>
        <option value="INTERSECT">INTERSECT</option>
        <option value="EXCEPT">EXCEPT</option>
      </select>
      <Handle type="source" position={Position.Bottom} className="!bg-violet-500" />
    </div>
  );
};

const JoinNode = ({ data }) => {
  return (
    <div className="glass-card min-w-[220px] p-4 border-l-4 border-l-indigo-500 shadow-xl animate-slide-up">
      <Handle type="target" position={Position.Left} id="left" className="!bg-purple-500 !top-1/3" />
      <Handle type="target" position={Position.Left} id="right" className="!bg-purple-500 !top-2/3" />
      <div className="flex items-center gap-2 mb-3 border-b border-dark-800 pb-2">
        <Link className="w-4 h-4 text-indigo-400" />
        <span className="text-xs font-bold text-dark-300 uppercase tracking-wider">JOIN</span>
      </div>
      <div className="space-y-3">
        <select 
          className="glass-input text-[11px] py-1 px-2"
          value={data.type || 'INNER'}
          onChange={(e) => data.onChange('type', e.target.value)}
        >
          <option value="INNER">INNER JOIN</option>
          <option value="LEFT">LEFT JOIN</option>
        </select>
        <div className="grid grid-cols-2 gap-2">
          <input 
            type="text" 
            placeholder="L Col" 
            className="glass-input text-[11px] py-1 px-2"
            value={data.leftCol || ''}
            onChange={(e) => data.onChange('leftCol', e.target.value)}
          />
          <input 
            type="text" 
            placeholder="R Col" 
            className="glass-input text-[11px] py-1 px-2"
            value={data.rightCol || ''}
            onChange={(e) => data.onChange('rightCol', e.target.value)}
          />
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-indigo-500" />
    </div>
  );
};

const AggregateNode = ({ data }) => {
  return (
    <div className="glass-card min-w-[180px] p-4 border-l-4 border-l-yellow-500 shadow-xl animate-slide-up">
      <Handle type="target" position={Position.Top} className="!bg-cyan-500" />
      <div className="flex items-center gap-2 mb-3 border-b border-dark-800 pb-2">
        <Sigma className="w-4 h-4 text-yellow-400" />
        <span className="text-xs font-bold text-dark-300 uppercase tracking-wider">AGGREGATE</span>
      </div>
      <div className="space-y-3">
        <select 
          className="glass-input text-[11px] py-1 px-2"
          value={data.func || 'COUNT'}
          onChange={(e) => data.onChange('func', e.target.value)}
        >
          <option value="COUNT">COUNT</option>
          <option value="SUM">SUM</option>
          <option value="AVG">AVG</option>
        </select>
        <input 
          type="text" 
          placeholder="Column" 
          className="glass-input text-[11px] py-1 px-2"
          value={data.column || ''}
          onChange={(e) => data.onChange('column', e.target.value)}
        />
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-yellow-500" />
    </div>
  );
};

export { 
  SelectNode, FromNode, WhereNode, LimitNode, OrderNode, 
  GroupNode, JoinNode, AggregateNode, DistinctNode, HavingNode, UnionNode 
};
