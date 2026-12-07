import React, { useMemo, useState } from 'react';
import { SyntaxNodeLike } from '../core/types';
import { exportSyntaxTreeSvg, layoutSyntaxTree, VisualTreeNode } from '../core/treeDiagrams';
import { downloadTextFile } from '../core/download';

interface SyntaxTreeGraphProps {
  root?: SyntaxNodeLike;
  title?: string;
  filePrefix?: string;
  resolveRealized?: (node: SyntaxNodeLike) => { written?: string; surface?: string } | undefined;
}

const NODE_COLORS: Record<
  VisualTreeNode['category'],
  { fill: string; stroke: string; text: string }
> = {
  clause: { fill: '#eef2ff', stroke: '#4f46e5', text: '#3730a3' },
  phrase: { fill: '#eff6ff', stroke: '#2563eb', text: '#1e40af' },
  verb: { fill: '#ecfdf5', stroke: '#059669', text: '#065f46' },
  noun: { fill: '#fffbeb', stroke: '#d97706', text: '#92400e' },
  modifier: { fill: '#f8fafc', stroke: '#64748b', text: '#334155' },
};

export const SyntaxTreeGraph: React.FC<SyntaxTreeGraphProps> = ({
  root,
  title = 'Interactive Syntax Constellation Diagram',
  filePrefix = 'syntax-tree',
  resolveRealized,
}) => {
  const [zoom, setZoom] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const layout = useMemo(
    () => (root ? layoutSyntaxTree(root, resolveRealized) : null),
    [root, resolveRealized]
  );

  const selectedNode = useMemo(
    () => layout?.nodes.find((n) => n.id === selectedId) ?? null,
    [layout, selectedId]
  );

  if (!layout) {
    return (
      <div className="p-4 text-xs text-slate-500 border border-slate-300 bg-white rounded">
        No syntax tree nodes to display yet.
      </div>
    );
  }

  return (
    <div className="border border-slate-300 bg-white rounded p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-slate-800">{title}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-slate-500">Zoom:</span>
          {[0.8, 1, 1.25].map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoom(z)}
              className={`px-2 py-0.5 border rounded ${
                zoom === z
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
              }`}
            >
              {Math.round(z * 100)}%
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `${filePrefix}.svg`,
                exportSyntaxTreeSvg(layout, title),
                'image/svg+xml;charset=utf-8'
              )
            }
            className="px-2.5 py-0.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded font-medium"
          >
            Export SVG
          </button>
        </div>
      </div>

      <div className="border border-slate-200 bg-slate-50 rounded overflow-auto max-h-[380px]">
        <svg
          width={Math.round(layout.width * zoom)}
          height={Math.round(layout.height * zoom)}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="block mx-auto bg-white ws-svg-canvas"
        >
          {layout.edges.map((e) => (
            <path
              key={e.id}
              d={e.pathD}
              fill="none"
              stroke="var(--ws-canvas-grid, #94a3b8)"
              strokeWidth="1.8"
            />
          ))}
          {layout.nodes.map((n) => {
            const c = NODE_COLORS[n.category];
            const isSelected = selectedNode?.id === n.id;
            const rx = n.x - n.width / 2;
            const ry = n.y - n.height / 2;
            return (
              <g
                key={n.id}
                onClick={() => setSelectedId(isSelected ? null : n.id)}
                className="cursor-pointer"
              >
                <rect
                  x={rx}
                  y={ry}
                  width={n.width}
                  height={n.height}
                  rx="7"
                  fill={c.fill}
                  stroke={isSelected ? '#0f172a' : c.stroke}
                  strokeWidth={isSelected ? 2.4 : 1.5}
                />
                <text
                  x={n.x}
                  y={ry + 19}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="700"
                  fontFamily="ui-monospace, monospace"
                  fill={c.text}
                >
                  {n.label}
                </text>
                {n.sublabel && (
                  <text
                    x={n.x}
                    y={ry + 37}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontFamily="ui-sans-serif, system-ui, sans-serif"
                    fill="#0f172a"
                  >
                    {n.sublabel.length > 22 ? `${n.sublabel.slice(0, 21)}…` : n.sublabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        {selectedNode ? (
          <div className="font-mono">
            <span className="font-semibold text-slate-900">{selectedNode.label}</span>
            {selectedNode.sublabel ? ` → ${selectedNode.sublabel}` : ''}
            {selectedNode.featuresSummary ? `  | Features: [${selectedNode.featuresSummary}]` : '  | (no features)'}
          </div>
        ) : (
          <span>Click any constituent node to inspect its syntactic feature bundle.</span>
        )}
        <div className="flex items-center gap-2 text-[10px]">
          <span className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800">CLAUSE</span>
          <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800">NP/VP/PP</span>
          <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">V/AUX</span>
          <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">N/PRON</span>
        </div>
      </div>
    </div>
  );
};
