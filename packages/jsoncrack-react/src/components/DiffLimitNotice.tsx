import styles from "../JSONCrackStyles.module.css";

export interface DiffLimitNoticeProps {
  /** 合并图实际节点数（含 removed）。 */
  nodeCount: number;
  /** 调用方显式传入的节点上限（REQ-050）。 */
  maxRenderableNodes: number;
}

/**
 * TASK-02 — 超限提示（独立组件，REQ-051）。
 *
 * 刻意不复用 apps/www 的 views/GraphView/NotSupported.tsx（其含外部产品升级
 * 链接）：本提示只说明图太大，不包含任何外部链接或升级引导。
 */
export const DiffLimitNotice = ({ nodeCount, maxRenderableNodes }: DiffLimitNoticeProps) => (
  <div className={styles.tooLarge} role="alert">
    {`This diff graph has ${nodeCount} nodes and exceeds the maxRenderableNodes limit (${maxRenderableNodes}).`}
  </div>
);
