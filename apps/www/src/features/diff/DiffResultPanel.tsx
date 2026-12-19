import React from "react";
import { Badge, Group, Paper, Stack, Switch, Text } from "@mantine/core";
import { DiffGraph } from "jsoncrack-react";
import { SUPPORTED_LIMIT } from "../../constants/graph";

export interface DiffResultPanelProps {
  /** 是否已成功完成过至少一次比较；false 时显示空状态（REQ-004）。 */
  hasResult: boolean;
  /** 最后一次成功比较的 Before 侧原始文本。 */
  beforeText: string;
  /** 最后一次成功比较的 After 侧原始文本。 */
  afterText: string;
  /**
   * TASK-04（REQ-027）：最后一次成功比较的直接差异数（REQ-024 口径），
   * 即摘要显示的数；尚未成功比较过时为 null。
   */
  diffCount: number | null;
  /** TASK-04（REQ-030）：「只看变化」开关状态。 */
  showChangesOnly: boolean;
  /** 切换「只看变化」；切换不改变差异数（REQ-031）。 */
  onToggleShowChangesOnly: () => void;
}

/**
 * TASK-04（REQ-025 / AC-12）：状态图例，符号与合并图节点徽标一致
 * （见 packages/jsoncrack-react 的 Node.module.css .diffBadge 与
 * ObjectNode.tsx 的 DIFF_STATUS_SYMBOLS），去色/灰度下仍可辨认。
 */
const STATUS_LEGEND = [
  { status: "added", symbol: "+", color: "green" },
  { status: "removed", symbol: "−", color: "red" },
  { status: "changed", symbol: "~", color: "orange" },
  { status: "unchanged", symbol: "=", color: "gray" },
] as const;

/**
 * TASK-03 - Diff 结果区：合并图渲染上限沿用 apps/www 的 SUPPORTED_LIMIT
 * (REQ-050)；超限时由 DiffGraph 内部渲染独立的 DiffLimitNotice（无外部升级链接，
 * REQ-051）。
 *
 * TASK-04：差异摘要（口径 = 直接差异数，REQ-027）、「只看变化」开关
 * （REQ-030 / REQ-031）、非纯颜色的状态符号图例（REQ-025），以及 0 差异且
 * 开启筛选时的友好空态。
 */
export const DiffResultPanel = ({
  hasResult,
  beforeText,
  afterText,
  diffCount,
  showChangesOnly,
  onToggleShowChangesOnly,
}: DiffResultPanelProps) => {
  // 与 views/GraphView 保持一致：默认上限 1500。
  const maxRenderableNodes = Number.isFinite(SUPPORTED_LIMIT) ? SUPPORTED_LIMIT : 1500;

  if (!hasResult) {
    return (
      <Paper withBorder radius="md" p="xl">
        <Text c="gray.6" ta="center">
          No comparison yet. Load JSON on both sides, then select Compare.
        </Text>
      </Paper>
    );
  }

  // TASK-04：0 差异且开启「只看变化」时，可见集为空——给出友好空态而非空白画布。
  const noChangesToFilter = diffCount === 0 && showChangesOnly;

  return (
    <Stack gap="sm">
      <Group justify="space-between" wrap="wrap" gap="sm">
        <Group gap="xs" wrap="wrap">
          <Text fw={600}>{`Direct differences: ${diffCount ?? 0}`}</Text>
          {STATUS_LEGEND.map(item => (
            <Badge key={item.status} variant="outline" color={item.color} size="sm">
              {`${item.symbol} ${item.status}`}
            </Badge>
          ))}
        </Group>
        <Switch
          checked={showChangesOnly}
          onChange={() => onToggleShowChangesOnly()}
          label="Show changes only"
          size="sm"
        />
      </Group>

      {noChangesToFilter ? (
        <Paper withBorder radius="md" p="xl">
          <Text c="gray.6" ta="center">
            No differences to show — both documents are identical. Turn off Show changes only to
            view the full graph.
          </Text>
        </Paper>
      ) : (
        <DiffGraph
          beforeText={beforeText}
          afterText={afterText}
          maxRenderableNodes={maxRenderableNodes}
          showChangesOnly={showChangesOnly}
          style={{ height: "60vh", width: "100%" }}
        />
      )}
    </Stack>
  );
};
