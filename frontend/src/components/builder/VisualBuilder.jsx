import React, { useCallback, useRef, useMemo } from 'react';
import ReactFlow, { 
  addEdge, 
  Background, 
  Controls, 
  applyEdgeChanges, 
  applyNodeChanges 
} from 'reactflow';
import 'reactflow/dist/style.css';
import useStore from '../../store/useStore';
import { 
  SelectNode, FromNode, WhereNode, LimitNode, 
  OrderNode, GroupNode, JoinNode, AggregateNode,
  DistinctNode, HavingNode, UnionNode
} from './SqlNodes';

export default function VisualBuilder() {
  const nodeTypes = useMemo(() => ({
    SELECT: SelectNode,
    FROM: FromNode,
    WHERE: WhereNode,
    LIMIT: LimitNode,
    ORDER: OrderNode,
    GROUP: GroupNode,
    JOIN: JoinNode,
    AGGREGATE: AggregateNode,
    DISTINCT: DistinctNode,
    HAVING: HavingNode,
    UNION: UnionNode,
  }), []);

  const { setNodes, setEdges, tables, getActiveTab } = useStore();
  const activeTab = getActiveTab();
  const nodes = activeTab?.nodes || [];
  const edges = activeTab?.edges || [];
  const reactFlowWrapper = useRef(null);

  const onNodesChange = useCallback(
    (changes) => setNodes((prev) => applyNodeChanges(changes, prev)),
    [setNodes]
  );

  const onEdgesChange = useCallback(
    (changes) => setEdges((prev) => applyEdgeChanges(changes, prev)),
    [setEdges]
  );

  const onConnect = useCallback(
    (params) => setEdges((prev) => addEdge({ ...params, animated: true }, prev)),
    [setEdges]
  );

  const updateNodeData = useCallback((nodeId, key, value) => {
    setNodes(prevNodes => prevNodes.map(node => {
      if (node.id === nodeId) {
        return { ...node, data: { ...node.data, [key]: value } };
      }
      return node;
    }));
  }, [setNodes]);

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();

      const reactFlowBounds = reactFlowWrapper.current.getBoundingClientRect();
      const type = event.dataTransfer.getData('blockType');

      if (typeof type === 'undefined' || !type) return;

      const position = {
        x: event.clientX - reactFlowBounds.left,
        y: event.clientY - reactFlowBounds.top,
      };

      const newNode = {
        id: `${type}_${Date.now()}`,
        type,
        position,
        data: { 
          label: type, 
          onChange: (key, val) => updateNodeData(`${type}_${Date.now()}`, key, val),
          tables // Pass tables list to FROM nodes
        },
      };

      // Wrap-around fix for the closure issue
      newNode.data.onChange = (key, val) => {
        setNodes(currNodes => currNodes.map(n => n.id === newNode.id ? { ...n, data: { ...n.data, [key]: val } } : n));
      };

      setNodes([...nodes, newNode]);
    },
    [nodes, setNodes, tables]
  );

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  return (
    <div className="flex-1 w-full h-full bg-dark-950" ref={reactFlowWrapper}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onDrop={onDrop}
        onDragOver={onDragOver}
        nodeTypes={nodeTypes}
        fitView
      >
        <Background color="#1e293b" gap={24} />
        <Controls showInteractive={false} className="!bg-dark-900 !border-dark-800 !fill-dark-400" />
      </ReactFlow>
    </div>
  );
}
