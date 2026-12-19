import React from "react";
import { Button, Group, Paper, Stack, Text, Textarea, TextInput } from "@mantine/core";

export interface DiffSideInputProps {
  /** 侧别标题（"Before" / "After"），用于标签与错误提示定位侧别（REQ-003）。 */
  title: string;
  /** 该侧当前文本（粘贴内容）。 */
  value: string;
  /** 该侧错误提示；null 表示无错。 */
  error: string | null;
  /** 粘贴 / 上传文件 / URL 拉取成功后写入该侧文本（REQ-001：两侧互不覆盖）。 */
  onTextChange: (text: string) => void;
  /** URL 拉取失败等即时错误直接归属到该侧。 */
  onError: (message: string | null) => void;
}

/**
 * TASK-03 — Diff 视图单侧输入（REQ-002：粘贴、上传文件、URL 拉取三种方式）。
 * Before / After 各渲染一份，两侧状态相互独立（REQ-001）。
 */
export const DiffSideInput = ({
  title,
  value,
  error,
  onTextChange,
  onError,
}: DiffSideInputProps) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [url, setUrl] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // 允许重复选择同一文件。
    event.target.value = "";
    if (!file) return;
    onTextChange(await file.text());
    onError(null);
  };

  const handleFetchUrl = async () => {
    const trimmed = url.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    try {
      const response = await fetch(trimmed);
      if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
      onTextChange(await response.text());
      onError(null);
    } catch {
      onError(`Could not load the URL for the ${title} side.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Group justify="space-between">
          <Text fw={600}>{title}</Text>
          <Group gap="xs">
            <Button size="xs" variant="default" onClick={() => fileInputRef.current?.click()}>
              Upload file
            </Button>
            <Button
              size="xs"
              variant="default"
              disabled={loading}
              loading={loading}
              onClick={handleFetchUrl}
            >
              Fetch URL
            </Button>
          </Group>
        </Group>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json,text/plain"
          hidden
          onChange={handleFileChange}
        />
        <TextInput
          placeholder={`https://… (loads into ${title})`}
          value={url}
          onChange={event => setUrl(event.currentTarget.value)}
        />
        <Textarea
          aria-label={`${title} side JSON input`}
          placeholder={`Paste ${title} JSON here`}
          value={value}
          minRows={8}
          autosize
          onChange={event => onTextChange(event.currentTarget.value)}
        />
        {error && (
          <Text c="red" fz="sm" role="alert">
            {error}
          </Text>
        )}
      </Stack>
    </Paper>
  );
};
