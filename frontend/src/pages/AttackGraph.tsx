import React, { useState, useEffect, useCallback } from 'react';
import {
  ReactFlow,
  Controls,
  Background,
  MiniMap,
  useNodesState,
  useEdgesState,
  MarkerType,
  Node,
  Edge
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Network, Server, User, Globe, Bug, ShieldAlert, RefreshCw, Info } from 'lucide-react';
import { PageIntroBanner } from '../components/PageIntroBanner';
import { fetchAttackGraph } from '../services/api';

// Custom Node Renderers
const AssetNodeComponent = ({ data }: any) => (
  <div className="px-3 py-2 rounded-lg bg-sentinel-900 border-2 border-cyan-500 shadow-[0_0_12px_rgba(6,182,212,0.3)] text-xs font-mono min-w-[130px]">
    <div className="flex items-center gap-1.5 text-cyan-400 font-bold mb-0.5">
      <Server className="w-3.5 h-3.5" />
      <span>{data.asset_id}</span>
    </div>
    <div className="text-[10px] text-slate-300">{data.label}</div>
    <div className="text-[9px] text-slate-500">{data.ip}</div>
  </div>
);

const UserNodeComponent = ({ data }: any) => (
  <div className="px-3 py-2 rounded-lg bg-sentinel-900 border-2 border-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.25)] text-xs font-mono min-w-[120px]">
    <div className="flex items-center gap-1.5 text-indigo-400 font-bold mb-0.5">
      <User className="w-3.5 h-3.5" />
      <span>USER</span>
    </div>
    <div className="text-[11px] text-slate-200">{data.username}</div>
  </div>
);

const IpNodeComponent = ({ data }: any) => (
  <div className={`px-3 py-2 rounded-lg bg-sentinel-900 border-2 ${
    data.is_malicious ? 'border-red-500 shadow-[0_0_12px_rgba(239,68,68,0.35)]' : 'border-amber-500'
  } text-xs font-mono min-w-[120px]`}>
    <div className={`flex items-center gap-1.5 ${data.is_malicious ? 'text-red-400' : 'text-amber-400'} font-bold mb-0.5`}>
      <Globe className="w-3.5 h-3.5" />
      <span>{data.is_malicious ? 'MALICIOUS IP' : 'SOURCE IP'}</span>
    </div>
    <div className="text-[10px] text-slate-200">{data.ip}</div>
  </div>
);

const VulnNodeComponent = ({ data }: any) => (
  <div className="px-3 py-2 rounded-lg bg-sentinel-900 border-2 border-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.3)] text-xs font-mono min-w-[130px]">
    <div className="flex items-center gap-1.5 text-rose-400 font-bold mb-0.5">
      <Bug className="w-3.5 h-3.5" />
      <span>CVE EXPLOIT</span>
    </div>
    <div className="text-[11px] text-slate-200">{data.label}</div>
    <div className="text-[9px] text-rose-300">CVSS: {data.cvss} | {data.is_cisa_kev ? 'CISA KEV' : 'NVD'}</div>
  </div>
);

const AlertNodeComponent = ({ data }: any) => (
  <div className="px-3 py-2 rounded-lg bg-sentinel-900 border-2 border-red-500 shadow-[0_0_12px_rgba(239,68,68,0.35)] text-xs font-mono min-w-[130px]">
    <div className="flex items-center gap-1.5 text-red-400 font-bold mb-0.5">
      <ShieldAlert className="w-3.5 h-3.5" />
      <span>ALERT</span>
    </div>
    <div className="text-[10px] text-slate-200 line-clamp-1">{data.label}</div>
  </div>
);

const nodeTypes = {
  assetNode: AssetNodeComponent,
  userNode: UserNodeComponent,
  ipNode: IpNodeComponent,
  vulnNode: VulnNodeComponent,
  alertNode: AlertNodeComponent,
};

export const AttackGraph: React.FC = () => {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNode, setSelectedNode] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const loadGraph = async () => {
    try {
      setLoading(true);
      const res = await fetchAttackGraph();
      
      const styledEdges = (res.edges || []).map((e: any) => ({
        ...e,
        markerEnd: { type: MarkerType.ArrowClosed, color: e.style?.stroke || '#06B6D4' },
      }));

      setNodes(res.nodes || []);
      setEdges(styledEdges);
    } catch (err) {
      console.error('Failed to load attack graph:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGraph();
  }, []);

  const onNodeClick = useCallback((event: any, node: Node) => {
    setSelectedNode(node);
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Network className="w-5 h-5 text-cyan-400" />
            Visual Connection Map
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            An interactive diagram showing how people, internet addresses, computers, warnings, and software bugs connect together.
          </p>
        </div>

        <button
          onClick={loadGraph}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-sentinel-850 border border-sentinel-700/60 hover:border-cyan-500/60 text-xs font-medium text-slate-200 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Map</span>
        </button>
      </div>

      <PageIntroBanner
        title="How to read this map"
        plainEnglish="Each box is a person, computer, internet address, or alert. Arrows show connections (such as who logged into which computer). Click any box to inspect its details, or drag the canvas to zoom and explore."
      />

      {/* React Flow Canvas Container */}
      <div className="panel-glass rounded-xl h-[650px] relative overflow-hidden border border-sentinel-700/80">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={onNodeClick}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.2 }}
        >
          <Background color="#1E2A45" gap={20} size={1} />
          <Controls className="!bg-sentinel-900 !border-sentinel-700 !text-slate-100" />
          <MiniMap
            nodeColor={(n) => {
              if (n.type === 'assetNode') return '#06B6D4';
              if (n.type === 'userNode') return '#6366F1';
              if (n.type === 'vulnNode') return '#F43F5E';
              if (n.type === 'alertNode') return '#EF4444';
              return '#F59E0B';
            }}
            className="!bg-sentinel-950/90 !border-sentinel-700"
          />
        </ReactFlow>

        {/* Selected Entity Inspector Floating Panel */}
        {selectedNode && (
          <div className="absolute top-4 right-4 z-10 w-72 p-4 rounded-xl panel-glass border border-cyan-500/60 shadow-2xl space-y-2 text-xs font-mono">
            <div className="flex items-center justify-between pb-2 border-b border-sentinel-700">
              <span className="text-cyan-400 font-bold uppercase">{selectedNode.type}</span>
              <button
                onClick={() => setSelectedNode(null)}
                className="text-slate-400 hover:text-slate-100"
              >
                ✕
              </button>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] uppercase">Node Identifier</span>
              <span className="text-slate-100 font-bold">{selectedNode.id}</span>
            </div>
            <div className="p-2 rounded bg-sentinel-950 border border-sentinel-800 space-y-1">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Node Metadata</span>
              <pre className="text-[10px] text-cyan-300 overflow-x-auto">
                {JSON.stringify(selectedNode.data, null, 2)}
              </pre>
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="absolute bottom-4 left-4 z-10 flex flex-wrap items-center gap-3 p-2.5 rounded-lg bg-sentinel-950/80 backdrop-blur-md border border-sentinel-800 text-[11px] font-mono">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
            <span className="text-slate-300">Users</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
            <span className="text-slate-300">Assets</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="text-slate-300">IPs</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span className="text-slate-300">CVEs</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <span className="text-slate-300">Alerts</span>
          </div>
        </div>
      </div>
    </div>
  );
};
