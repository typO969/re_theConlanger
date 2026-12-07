import { ComparativeTreeResult, Feat, SyntaxNodeLike } from './types';

export interface VisualTreeNode {
  id: string;
  pos: string;
  label: string;
  sublabel: string;
  category: 'clause' | 'phrase' | 'verb' | 'noun' | 'modifier';
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  isLeaf: boolean;
  features: readonly Feat[];
  featuresSummary: string;
}

export interface VisualTreeEdge {
  id: string;
  fromId: string;
  toId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  pathD: string;
}

export interface VisualTreeLayout {
  width: number;
  height: number;
  nodes: VisualTreeNode[];
  edges: VisualTreeEdge[];
}

export interface FamilyGraphNode {
  id: string;
  title: string;
  subtitle: string;
  statsLine: string;
  emergentText: string;
  lostText: string;
  isRoot: boolean;
  divergencePercent: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FamilyGraphEdge {
  id: string;
  fromId: string;
  toId: string;
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  pathD: string;
}

export interface FamilyGraphLayout {
  width: number;
  height: number;
  nodes: FamilyGraphNode[];
  edges: FamilyGraphEdge[];
}

function classifyPosCategory(pos: string): VisualTreeNode['category'] {
  const up = pos.toUpperCase();
  if (up === 'CLAUSE' || up === 'CP' || up === 'S') return 'clause';
  if (up === 'NP' || up === 'VP' || up === 'PP' || up === 'REL') return 'phrase';
  if (up === 'V' || up === 'AUX') return 'verb';
  if (up === 'N' || up === 'PRON' || up === 'NUM') return 'noun';
  return 'modifier';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function layoutSyntaxTree(
  root: SyntaxNodeLike,
  resolveRealized?: (node: SyntaxNodeLike) => { written?: string; surface?: string } | undefined
): VisualTreeLayout {
  const nodeW = 112;
  const nodeH = 54;
  const hGap = 22;
  const vGap = 44;
  const padX = 28;
  const padY = 24;

  let seq = 0;
  interface InternalNode {
    id: string;
    raw: SyntaxNodeLike;
    children: InternalNode[];
    width: number;
    height: number;
    subSpan: number;
    x: number;
    y: number;
    depth: number;
  }

  const wrap = (node: SyntaxNodeLike, depth: number): InternalNode => {
    const id = `syn-${seq++}`;
    const children = (node.children ?? []).map((c) => wrap(c, depth + 1));
    const hasSublabel = Boolean(node.lemmaId) || (node.features?.items?.length ?? 0) > 0;
    const w = node.children.length === 0 ? Math.max(nodeW, Math.min(176, (node.lemmaId?.length ?? 4) * 9 + 46)) : nodeW;
    const h = hasSublabel ? nodeH : 40;
    const childSpan =
      children.length === 0
        ? w
        : children.reduce((sum, c) => sum + c.subSpan, 0) + hGap * Math.max(0, children.length - 1);
    return {
      id,
      raw: node,
      children,
      width: w,
      height: h,
      subSpan: Math.max(w, childSpan),
      x: 0,
      y: 0,
      depth,
    };
  };

  const wrappedRoot = wrap(root, 0);

  const assignPositions = (n: InternalNode, leftX: number) => {
    n.x = leftX + n.subSpan / 2;
    n.y = padY + n.depth * (nodeH + vGap) + n.height / 2;
    if (n.children.length === 0) return;
    const totalChildSpan =
      n.children.reduce((s, c) => s + c.subSpan, 0) + hGap * Math.max(0, n.children.length - 1);
    let cursor = n.x - totalChildSpan / 2;
    for (const c of n.children) {
      assignPositions(c, cursor);
      cursor += c.subSpan + hGap;
    }
  };

  assignPositions(wrappedRoot, padX);

  const nodes: VisualTreeNode[] = [];
  const edges: VisualTreeEdge[] = [];

  const collect = (n: InternalNode) => {
    const isLeaf = n.children.length === 0;
    const realized = isLeaf && resolveRealized ? resolveRealized(n.raw) : undefined;
    const featItems = n.raw.features?.items ?? [];
    const featuresSummary = featItems.map((f) => `${f.name}=${f.value}`).join(', ');
    const sublabel = realized?.written
      ? `${realized.written}${realized.surface ? ` /${realized.surface}/` : ''}`
      : n.raw.lemmaId || (featuresSummary ? `[${featItems[0].value}]` : '');

    nodes.push({
      id: n.id,
      pos: n.raw.pos,
      label: n.raw.lemmaId && isLeaf ? `${n.raw.pos}: ${n.raw.lemmaId}` : n.raw.pos,
      sublabel,
      category: classifyPosCategory(n.raw.pos),
      x: n.x,
      y: n.y,
      width: n.width,
      height: n.height,
      depth: n.depth,
      isLeaf,
      features: featItems,
      featuresSummary,
    });

    const parentBottomY = n.y + n.height / 2;
    for (const c of n.children) {
      const childTopY = c.y - c.height / 2;
      const midY = (parentBottomY + childTopY) / 2;
      const pathD = `M ${n.x} ${parentBottomY} C ${n.x} ${midY}, ${c.x} ${midY}, ${c.x} ${childTopY}`;
      edges.push({
        id: `${n.id}->${c.id}`,
        fromId: n.id,
        toId: c.id,
        x1: n.x,
        y1: parentBottomY,
        x2: c.x,
        y2: childTopY,
        pathD,
      });
      collect(c);
    }
  };

  collect(wrappedRoot);

  const maxRight = nodes.reduce((m, n) => Math.max(m, n.x + n.width / 2), 240);
  const maxBottom = nodes.reduce((m, n) => Math.max(m, n.y + n.height / 2), 140);

  return {
    width: Math.ceil(maxRight + padX),
    height: Math.ceil(maxBottom + padY),
    nodes,
    edges,
  };
}

export function exportSyntaxTreeSvg(layout: VisualTreeLayout, title?: string): string {
  const palette: Record<VisualTreeNode['category'], { fill: string; stroke: string; badge: string }> = {
    clause: { fill: '#eef2ff', stroke: '#4f46e5', badge: '#3730a3' },
    phrase: { fill: '#eff6ff', stroke: '#2563eb', badge: '#1e40af' },
    verb: { fill: '#ecfdf5', stroke: '#059669', badge: '#065f46' },
    noun: { fill: '#fffbeb', stroke: '#d97706', badge: '#92400e' },
    modifier: { fill: '#f8fafc', stroke: '#64748b', badge: '#334155' },
  };

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}">`,
    `<rect width="100%" height="100%" fill="#ffffff" />`,
  ];
  if (title) {
    parts.push(
      `<text x="14" y="16" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#64748b">${escapeXml(title)}</text>`
    );
  }
  for (const e of layout.edges) {
    parts.push(`<path d="${e.pathD}" fill="none" stroke="#94a3b8" stroke-width="1.75" />`);
  }
  for (const n of layout.nodes) {
    const p = palette[n.category];
    const rx = n.x - n.width / 2;
    const ry = n.y - n.height / 2;
    parts.push(
      `<rect x="${rx}" y="${ry}" width="${n.width}" height="${n.height}" rx="7" fill="${p.fill}" stroke="${p.stroke}" stroke-width="1.5" />`
    );
    parts.push(
      `<text x="${n.x}" y="${ry + 19}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="12" font-weight="700" fill="${p.badge}">${escapeXml(n.label)}</text>`
    );
    if (n.sublabel) {
      parts.push(
        `<text x="${n.x}" y="${ry + 37}" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#0f172a">${escapeXml(n.sublabel.slice(0, 22))}</text>`
      );
    }
  }
  parts.push('</svg>');
  return parts.join('\n');
}

export function layoutFamilyTree(
  protoName: string,
  lexemeCount: number,
  result: ComparativeTreeResult
): FamilyGraphLayout {
  const branchCount = Math.max(1, result.summaries.length);
  const cardW = 210;
  const cardH = 92;
  const rootW = 220;
  const rootH = 60;
  const hGap = 24;
  const padX = 28;
  const padY = 24;

  const totalBranchSpan = branchCount * cardW + Math.max(0, branchCount - 1) * hGap;
  const canvasW = Math.max(rootW + padX * 2, totalBranchSpan + padX * 2);
  const rootCenterX = canvasW / 2;
  const rootCenterY = padY + rootH / 2;
  const branchCenterY = rootCenterY + rootH / 2 + 62 + cardH / 2;

  const nodes: FamilyGraphNode[] = [
    {
      id: 'proto-root',
      title: `*${protoName || 'Proto-Language'}`,
      subtitle: 'Proto-Stage Common Ancestor',
      statsLine: `${lexemeCount} attested lexeme(s)`,
      emergentText: '',
      lostText: '',
      isRoot: true,
      divergencePercent: 0,
      x: rootCenterX,
      y: rootCenterY,
      width: rootW,
      height: rootH,
    },
  ];

  const edges: FamilyGraphEdge[] = [];
  const startX = (canvasW - totalBranchSpan) / 2;

  result.summaries.forEach((s, idx) => {
    const cx = startX + idx * (cardW + hGap) + cardW / 2;
    const nodeId = `branch-${idx}`;
    nodes.push({
      id: nodeId,
      title: s.branchName,
      subtitle: s.ruleSource,
      statsLine: `${s.shiftedCount}/${s.totalLexemes} shifted (${s.divergencePercent.toFixed(1)}%)`,
      emergentText: s.emergentPhones.length > 0 ? `+[${s.emergentPhones.join(', ')}]` : '+∅',
      lostText: s.lostPhones.length > 0 ? `-[${s.lostPhones.join(', ')}]` : '-∅',
      isRoot: false,
      divergencePercent: s.divergencePercent,
      x: cx,
      y: branchCenterY,
      width: cardW,
      height: cardH,
    });

    const y1 = rootCenterY + rootH / 2;
    const y2 = branchCenterY - cardH / 2;
    const midY = (y1 + y2) / 2;
    edges.push({
      id: `proto-root->${nodeId}`,
      fromId: 'proto-root',
      toId: nodeId,
      label: `${s.divergencePercent.toFixed(0)}% div`,
      x1: rootCenterX,
      y1,
      x2: cx,
      y2,
      pathD: `M ${rootCenterX} ${y1} C ${rootCenterX} ${midY}, ${cx} ${midY}, ${cx} ${y2}`,
    });
  });

  return {
    width: Math.ceil(canvasW),
    height: Math.ceil(branchCenterY + cardH / 2 + padY),
    nodes,
    edges,
  };
}

export function exportFamilyTreeSvg(layout: FamilyGraphLayout): string {
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}">`,
    `<rect width="100%" height="100%" fill="#ffffff" />`,
  ];
  for (const e of layout.edges) {
    parts.push(`<path d="${e.pathD}" fill="none" stroke="#94a3b8" stroke-width="2" />`);
    const lx = (e.x1 + e.x2) / 2;
    const ly = (e.y1 + e.y2) / 2 - 4;
    parts.push(
      `<text x="${lx}" y="${ly}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10" fill="#475569">${escapeXml(e.label)}</text>`
    );
  }
  for (const n of layout.nodes) {
    const rx = n.x - n.width / 2;
    const ry = n.y - n.height / 2;
    const fill = n.isRoot ? '#eef2ff' : '#fff7ed';
    const stroke = n.isRoot ? '#4f46e5' : '#ea580c';
    parts.push(
      `<rect x="${rx}" y="${ry}" width="${n.width}" height="${n.height}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.6" />`
    );
    parts.push(
      `<text x="${n.x}" y="${ry + 20}" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="700" fill="#0f172a">${escapeXml(n.title)}</text>`
    );
    parts.push(
      `<text x="${n.x}" y="${ry + 37}" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="10.5" fill="#475569">${escapeXml(n.subtitle.slice(0, 30))}</text>`
    );
    parts.push(
      `<text x="${n.x}" y="${ry + 54}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10.5" font-weight="600" fill="#9a3412">${escapeXml(n.statsLine)}</text>`
    );
    if (!n.isRoot) {
      parts.push(
        `<text x="${n.x}" y="${ry + 74}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10" fill="#065f46">${escapeXml(n.emergentText)}  ${escapeXml(n.lostText)}</text>`
      );
    }
  }
  parts.push('</svg>');
  return parts.join('\n');
}
