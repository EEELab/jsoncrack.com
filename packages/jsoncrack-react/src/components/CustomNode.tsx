import React from "react";
import type { NodeProps } from "reaflow";
import { Node } from "reaflow";
import type { NodeData } from "../types";
import { ObjectNode } from "./ObjectNode";
import { TextNode } from "./TextNode";

type CustomNodeProps = NodeProps<NodeData> & {
  onNodeClick?: (node: NodeData) => void;
};

const CustomNodeBase = ({ onNodeClick, ...nodeProps }: CustomNodeProps) => {
  const handleNodeClick = React.useCallback(
    (_: React.MouseEvent<SVGGElement, MouseEvent>, data: NodeData) => {
      onNodeClick?.(data);
    },
    [onNodeClick]
  );

  return (
    <Node
      {...nodeProps}
      onClick={handleNodeClick as any}
      animated={false}
      label={null as any}
      onEnter={event => {
        event.currentTarget.style.stroke = "#3B82F6";
      }}
      onLeave={event => {
        event.currentTarget.style.stroke = "var(--node-stroke)";
      }}
      style={{
        fill: "var(--node-fill)",
        stroke: "var(--node-stroke)",
        strokeWidth: 1,
      }}
    >
      {({ x, y }) => {
        // TASK-02：统一从 nodeProps.properties 取完整 NodeData（含可选差异字段），
        // 保证 TextNode / ObjectNode 拿到同一份数据；不传差异字段时行为与改动前一致。
        const data = nodeProps.properties as NodeData;
        if (data.text[0]?.key == null) {
          return <TextNode node={data} x={x} y={y} />;
        }

        return <ObjectNode node={data} x={x} y={y} />;
      }}
    </Node>
  );
};

export const CustomNode = React.memo(CustomNodeBase);
