import React from "react";
import dynamic from "next/dynamic";
import Head from "next/head";
import { Button, Container, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { generateNextSeo } from "next-seo/pages";
import { SEO } from "../constants/seo";
import { DiffSideInput } from "../features/diff/DiffSideInput";
import Layout from "../layout/PageLayout";
import useDiff from "../store/useDiff";

// 与 pages/editor.tsx 的 LiveEditor 相同模式：图渲染链路（reaflow / jsoncrack-react）
// 仅客户端渲染（ssr: false），避免服务端执行画布相关代码。
const DiffResultPanel = dynamic(
  () => import("../features/diff/DiffResultPanel").then(mod => ({ default: mod.DiffResultPanel })),
  { ssr: false }
);

/**
 * TASK-03 — /diff 独立路由页面：Before / After 两侧独立输入（粘贴、上传文件、
 * URL 拉取），按侧别归属的错误提示，比较失败时保留上一次有效合并图，首次即错
 * 时显示空状态。比较在浏览器本地完成（REQ-060），不上传内容。
 *
 * TASK-04：差异摘要（口径 = 直接差异数，REQ-027）、「只看变化」开关
 * （REQ-030 / REQ-031）经 DiffResultPanel 呈现；切换筛选不改变摘要计数。
 */
const Diff = () => {
  const beforeText = useDiff(state => state.beforeText);
  const afterText = useDiff(state => state.afterText);
  const beforeError = useDiff(state => state.beforeError);
  const afterError = useDiff(state => state.afterError);
  const hasComparedSuccessfully = useDiff(state => state.hasComparedSuccessfully);
  const lastValidBeforeText = useDiff(state => state.lastValidBeforeText);
  const lastValidAfterText = useDiff(state => state.lastValidAfterText);
  const directDiffCount = useDiff(state => state.directDiffCount);
  const showChangesOnly = useDiff(state => state.showChangesOnly);
  const setSideText = useDiff(state => state.setSideText);
  const setSideError = useDiff(state => state.setSideError);
  const compare = useDiff(state => state.compare);
  const toggleShowChangesOnly = useDiff(state => state.toggleShowChangesOnly);

  return (
    <Layout>
      <Head>
        {generateNextSeo({
          ...SEO,
          title: "JSON Diff - JSON Crack",
          description:
            "Compare two JSON documents side by side. Added, removed and changed values are visualized in one merged graph.",
          canonical: "https://jsoncrack.com/diff",
        })}
      </Head>
      <Container size="xl" py={40}>
        <Stack gap="lg">
          <Stack gap={4}>
            <Title order={1} c="gray.9" fz={{ base: 28, sm: 36 }}>
              JSON Diff
            </Title>
            <Text c="gray.6" maw={720}>
              Load a Before and an After JSON document — paste, upload a file, or fetch from a URL.
              Comparison runs entirely in your browser.
            </Text>
          </Stack>

          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            <DiffSideInput
              title="Before"
              value={beforeText}
              error={beforeError}
              onTextChange={text => setSideText("before", text)}
              onError={message => setSideError("before", message)}
            />
            <DiffSideInput
              title="After"
              value={afterText}
              error={afterError}
              onTextChange={text => setSideText("after", text)}
              onError={message => setSideError("after", message)}
            />
          </SimpleGrid>

          <div>
            <Button onClick={compare}>Compare</Button>
          </div>

          <DiffResultPanel
            hasResult={hasComparedSuccessfully}
            beforeText={lastValidBeforeText}
            afterText={lastValidAfterText}
            diffCount={directDiffCount}
            showChangesOnly={showChangesOnly}
            onToggleShowChangesOnly={toggleShowChangesOnly}
          />
        </Stack>
      </Container>
    </Layout>
  );
};

export default Diff;
