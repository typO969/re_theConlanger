import React, { useMemo, useState } from 'react';
import { ComparativeTreeResult } from '../core/types';
import { exportFamilyTreeSvg, FamilyGraphNode, layoutFamilyTree } from '../core/treeDiagrams';
import { downloadTextFile } from '../core/download';

interface FamilyTreeGraphProps {
  protoName: string;
  lexemeCount: number;
  treeResult: ComparativeTreeResult;
}

export const FamilyTreeGraph: React.FC<FamilyTreeGraphProps> = ({
  protoName,
  lexemeCount,
  treeResult,
}) => {
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  const layout = useMemo(
    () => layoutFamilyTree(protoName, lexemeCount, treeResult),
    [protoName, lexemeCount, treeResult]
  );

  const selectedNode: FamilyGraphNode | null = useMemo(
    () => layout.nodes.find((n) => n.id === selectedBranchId) ?? null,
    [layout, selectedBranchId]
  );

  return (
    <div className="border border-slate-200 bg-slate-50 rounded p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-slate-800">
          Visual Phylogeny &amp; Branch Divergence Diagram
        </span>
        <button
          type="button"
          onClick={() =>
            downloadTextFile(
              `${(protoName || 'proto').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-family-tree.svg`,
              exportFamilyTreeSvg(layout),
              'image/svg+xml;charset=utf-8'
            )
          }
          className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-800 rounded font-medium"
        >
          Export Tree SVG
        </button>
      </div>

      <div className="overflow-x-auto border border-slate-200 bg-white rounded">
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="block mx-auto ws-svg-canvas"
        >
          {layout.edges.map((e) => (
            <g key={e.id}>
              <path
                d={e.pathD}
                fill="none"
                stroke="var(--ws-canvas-grid, #94a3b8)"
                strokeWidth="2"
              />
              <text
                x={(e.x1 + e.x2) / 2}
                y={(e.y1 + e.y2) / 2 - 4}
                textAnchor="middle"
                fontSize="10"
                fontFamily="ui-monospace, monospace"
                fill="#475569"
              >
                {e.label}
              </text>
            </g>
          ))}
          {layout.nodes.map((n) => {
            const rx = n.x - n.width / 2;
            const ry = n.y - n.height / 2;
            const isSelected = selectedNode?.id === n.id;
            const fill = n.isRoot ? '#eef2ff' : '#fff7ed';
            const stroke = isSelected ? '#0f172a' : n.isRoot ? '#4f46e5' : '#ea580c';
            return (
              <g
                key={n.id}
                onClick={() => setSelectedBranchId(isSelected ? null : n.id)}
                className="cursor-pointer"
              >
                <rect
                  x={rx}
                  y={ry}
                  width={n.width}
                  height={n.height}
                  rx="8"
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? 2.4 : 1.6}
                />
                <text
                  x={n.x}
                  y={ry + 20}
                  textAnchor="middle"
                  fontSize="12.5"
                  fontWeight="700"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                  fill="#0f172a"
                >
                  {n.title}
                </text>
                <text
                  x={n.x}
                  y={ry + 36}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                  fill="#475569"
                >
                  {n.subtitle.length > 29 ? `${n.subtitle.slice(0, 28)}…` : n.subtitle}
                </text>
                <text
                  x={n.x}
                  y={ry + 54}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="ui-monospace, monospace"
                  fill={n.isRoot ? '#3730a3' : '#9a3412'}
                >
                  {n.statsLine}
                </text>
                {!n.isRoot && (
                  <text
                    x={n.x}
                    y={ry + 73}
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="ui-monospace, monospace"
                    fill="#065f46"
                  >
                    {n.emergentText}  {n.lostText}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {selectedNode && !selectedNode.isRoot && (
        <div className="text-xs font-mono text-slate-700 bg-white border border-slate-200 rounded px-2.5 py-1.5">
          <strong>{selectedNode.title}</strong> ({selectedNode.subtitle}): {selectedNode.statsLine} | Emergent:{' '}
          <span className="text-emerald-700">{selectedNode.emergentText}</span> | Lost:{' '}
          <span className="text-rose-700">{selectedNode.lostText}</span>
        </div>
      )}
    </div>
  );
};
