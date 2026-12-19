import React from "react";
import type { NodeData } from "../types";
import styles from "./Node.module.css";
import { DIFF_STATUS_SYMBOLS } from "./ObjectNode";
import { TextRenderer } from "./TextRenderer";
import { getTextColor } from "./nodeStyles";

type TextNodeProps = {
  node: NodeData;
  x: number;
  y: number;
};

const TextNodeBase = ({ node, x, y }: TextNodeProps) => {
  const { text, width, height } = node;
  const firstRow = text[0];

  if (!firstRow) return null;

  const value = firstRow.value;
  // TASK-04（REQ-025 / AC-12）：状态符号徽标；diffStatus 为 undefined 时不渲染，
  // 单输入 / editor 链路行为零变化。
  const diffStatus = node.diffStatus ?? firstRow.diffStatus;

  return (
    <foreignObject
      className={styles.foreignObject}
      data-id={`node-${node.id}`}
      width={width}
      height={height}
      x={0}
      y={0}
    >
      <span
        className={styles.textNodeWrapper}
        data-x={x}
        data-y={y}
        data-key={JSON.stringify(text)}
      >
        {diffStatus !== undefined && (
          <span className={styles.diffBadge} data-diff-status={diffStatus} title={diffStatus}>
            {DIFF_STATUS_SYMBOLS[diffStatus]}
          </span>
        )}
        <span className={styles.key} style={{ color: getTextColor({ value, type: typeof value }) }}>
          <TextRenderer>{value}</TextRenderer>
        </span>
      </span>
    </foreignObject>
  );
};

const propsAreEqual = (prev: TextNodeProps, next: TextNodeProps) => {
  return (
    prev.node.text === next.node.text &&
    prev.node.width === next.node.width &&
    // TASK-02：可选差异字段参与 memo 比较；不传时 undefined === undefined，行为不变。
    prev.node.diffStatus === next.node.diffStatus &&
    prev.node.hasDiffDescendant === next.node.hasDiffDescendant
  );
};

export const TextNode = React.memo(TextNodeBase, propsAreEqual);
