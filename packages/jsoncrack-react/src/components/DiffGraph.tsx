import React from "react";
import type { CSSProperties, ReactNode } from "react";
import { Canvas } from "reaflow";
import type { EdgeProps, NodeProps } from "reaflow";
import { buildCanvasClassName, buildCanvasStyle, buildEdgeTargetMap } from "../canvasHelpers";
import { buildMergedGraph, computeVisibleNodeIds } from "../diff";
import type { CanvasThemeMode, LayoutDirection, NodeData } from "../types";
import { CustomEdge } from "./CustomEdge";
import { CustomNode } from "./CustomNode";
import { DiffLimitNotice } from "./DiffLimitNotice";

// 与 JSONCrackComponent 保持一致的 ELK 布局选项。
const layoutOptions = {
  "elk.layered.compaction.postCompaction.strategy": "EDGE_LENGTH",
  "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
  "elk.spacing.edgeLabel": "15",
};

export interface DiffGraphProps {
  /** Before 侧原始文本（不是已归一化的 JSON，依据 PLAN §5 R4 / REQ-014）。 */
  beforeText: string;
  /** After 侧原始文本。 */
  afterText: string;
  /**
   * 节点上限（REQ-050）：必须由调用方显式传入——共享包内无默认值、不读取
   * 环境变量；现有上限来源（如 apps/www 的 NEXT_PUBLIC_NODE_LIMIT）由调用方注入。
   */
  maxRenderableNodes: number;
  /** 颜色主题，默认 `dark`（与 JSONCrack 一致）。 */
  theme?: CanvasThemeMode;
  /** ELK 布局方向，默认 `RIGHT`（与 JSONCrack 一致）。 */
  layoutDirection?: LayoutDirection;
  /** 是否绘制背景网格，默认 `true`（与 JSONCrack 一致）。 */
  showGrid?: boolean;
  /**
   * 「只看变化」（REQ-030）：隐藏未变化节点，保留通向差异的必要祖先与 removed。
   * 切换不改变差异数（REQ-031，计数来自差异模型本身）。默认 `false`。
   */
  showChangesOnly?: boolean;
  /** 节点点击回调（AC-19：弹窗形态由应用层沿用现有单图行为）。 */
  onNodeClick?: (node: NodeData) => void;
  /** 超限提示渲染器（REQ-051）；缺省使用独立的 DiffLimitNotice（无外部升级链接）。 */
  renderNodeLimitExceeded?: (nodeCount: number, maxRenderableNodes: number) => ReactNode;
  /** 追加到画布容器的类名。 */
  className?: string;
  /** 合并到画布容器的内联样式。 */
  style?: CSSProperties;
}

/**
 * TASK-02 — 独立 Diff 视图组件（仅从主入口 "." 导出；无 React 子入口 "./diff"
 * 不包含本文件）。把两侧原始文本映射为一张合并图：removed 节点保留在图上
 * （REQ-021），超限判定沿用调用方传入的上限（REQ-050），超限时不渲染合并图、
 * 只提示图太大且无外部升级链接（REQ-051）。
 *
 * 说明：画布交互使用 reaflow Canvas 内建的 pannable / zoomable / fit；与
 * JSONCrack 单图一致的视口精调（fit-to-viewport、缩放控件、折叠上下文）属
 * TASK-03/04 的应用层集成范围。
 */
export const DiffGraph = ({
  beforeText,
  afterText,
  maxRenderableNodes,
  theme = "dark",
  layoutDirection = "RIGHT",
  showGrid = true,
  showChangesOnly = false,
  onNodeClick,
  renderNodeLimitExceeded,
  className,
  style,
}: DiffGraphProps) => {
  const containerRef = React.useRef<HTMLDivElement>(null);

  // 纯逻辑映射（无 React）：差异模型 → 合并图 + 上限判定。
  const merged = React.useMemo(
    () => buildMergedGraph(beforeText, afterText, { maxNodes: maxRenderableNodes }),
    [beforeText, afterText, maxRenderableNodes]
  );

  const visibleNodes = React.useMemo(() => {
    if (!showChangesOnly) return merged.nodes;
    const visibleIds = computeVisibleNodeIds(merged.nodes);
    return merged.nodes.filter(node => visibleIds.has(node.id));
  }, [merged.nodes, showChangesOnly]);

  const visibleEdges = React.useMemo(() => {
    if (!showChangesOnly) return merged.edges;
    const visibleIds = new Set(visibleNodes.map(node => node.id));
    return merged.edges.filter(edge => visibleIds.has(edge.from) && visibleIds.has(edge.to));
  }, [merged.edges, visibleNodes]);

  const edgeTargetById = React.useMemo(() => buildEdgeTargetMap(merged.edges), [merged.edges]);

  const canvasClassName = React.useMemo(
    () => buildCanvasClassName(showGrid, className),
    [showGrid, className]
  );
  const canvasStyle = React.useMemo(() => buildCanvasStyle(theme, style), [theme, style]);

  // 稳定的渲染工厂，避免 reaflow 每次父级渲染都重新键控节点/边（同 JSONCrack）。
  const renderNode = React.useCallback(
    (nodeProps: NodeProps) => <CustomNode {...nodeProps} onNodeClick={onNodeClick} />,
    [onNodeClick]
  );
  const renderEdge = React.useCallback(
    (edgeProps: EdgeProps) => (
      <CustomEdge
        {...edgeProps}
        viewPort={null}
        edgeTargetById={edgeTargetById}
        hostElement={containerRef.current}
      />
    ),
    [edgeTargetById]
  );

  if (merged.exceeded) {
    // REQ-051：超限不渲染合并图，只提示图太大；提示中无外部产品升级链接。
    return (
      <div className={canvasClassName} style={canvasStyle}>
        {renderNodeLimitExceeded?.(merged.nodeCount, maxRenderableNodes) ?? (
          <DiffLimitNotice nodeCount={merged.nodeCount} maxRenderableNodes={maxRenderableNodes} />
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={canvasClassName}
      style={canvasStyle}
      role="img"
      aria-label="JSON diff visualization"
      onContextMenu={event => event.preventDefault()}
    >
      <Canvas
        className="jsoncrack-canvas"
        node={renderNode}
        edge={renderEdge}
        nodes={visibleNodes}
        edges={visibleEdges}
        arrow={null}
        direction={layoutDirection}
        layoutOptions={layoutOptions}
        key={layoutDirection}
        pannable
        zoomable
        fit
        animated={false}
        readonly
        dragEdge={null}
        dragNode={null}
      />
    </div>
  );
};
