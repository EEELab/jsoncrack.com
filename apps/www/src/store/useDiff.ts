import { parseTree, type ParseError } from "jsonc-parser";
import { diffJson } from "jsoncrack-react/diff";
import { create } from "zustand";

export type DiffSide = "before" | "after";

interface DiffStates {
  /** Before 侧原始文本（REQ-001：两侧相互独立，互不覆盖）。 */
  beforeText: string;
  /** After 侧原始文本。 */
  afterText: string;
  /** Before 侧错误提示（REQ-003：指明出错侧别）；null 表示该侧无错。 */
  beforeError: string | null;
  /** After 侧错误提示。 */
  afterError: string | null;
  /** 是否成功完成过至少一次比较（REQ-004：首次即错时显示空状态）。 */
  hasComparedSuccessfully: boolean;
  /** 最后一次成功比较的 Before 侧文本；比较失败时保留不清空（REQ-003）。 */
  lastValidBeforeText: string;
  /** 最后一次成功比较的 After 侧文本；比较失败时保留不清空（REQ-003）。 */
  lastValidAfterText: string;
  /**
   * TASK-04（REQ-027）：最后一次成功比较的直接差异数（REQ-024 口径），
   * 即界面摘要显示的数；尚未成功比较过时为 null。比较失败时保留不清空（REQ-003）。
   */
  directDiffCount: number | null;
  /**
   * TASK-04（REQ-030）：「只看变化」开关。开启时隐藏未变化节点，保留必要祖先
   * 与 removed；切换不改变差异数（REQ-031，计数来自模型本身）。
   */
  showChangesOnly: boolean;
}

interface DiffActions {
  setSideText: (side: DiffSide, text: string) => void;
  setSideError: (side: DiffSide, error: string | null) => void;
  compare: () => void;
  /** TASK-04：切换「只看变化」（REQ-030 / REQ-031）。 */
  toggleShowChangesOnly: () => void;
}

/**
 * 按侧别校验单侧文本是否为合法 JSON（与差异模型同源的 jsonc-parser 语义：
 * 解析失败或存在解析错误即视为该侧出错）。空文本同样判为该侧出错，
 * 保证「指明出错侧别」始终可定位到 Before / After。
 */
function sideHasParseError(text: string): boolean {
  const errors: ParseError[] = [];
  const tree = parseTree(text, errors);
  return !tree || errors.length > 0;
}

const initialStates = {
  beforeText: "",
  afterText: "",
  beforeError: null as string | null,
  afterError: null as string | null,
  hasComparedSuccessfully: false,
  lastValidBeforeText: "",
  lastValidAfterText: "",
  directDiffCount: null as number | null,
  showChangesOnly: false,
};

export type DiffStatesShape = typeof initialStates;

const useDiff = create<DiffStates & DiffActions>()((set, get) => ({
  ...initialStates,
  setSideText: (side, text) =>
    side === "before" ? set({ beforeText: text }) : set({ afterText: text }),
  setSideError: (side, error) =>
    side === "before" ? set({ beforeError: error }) : set({ afterError: error }),
  compare: () => {
    const state = get();
    const beforeInvalid = sideHasParseError(state.beforeText);
    const afterInvalid = sideHasParseError(state.afterText);

    if (beforeInvalid || afterInvalid) {
      // REQ-003：只更新出错侧别的提示；lastValid* 保留，上次合并图不清空。
      set({
        beforeError: beforeInvalid ? "Invalid JSON on the Before side." : null,
        afterError: afterInvalid ? "Invalid JSON on the After side." : null,
      });
      return;
    }

    // TASK-04（REQ-027）：摘要口径 = 直接差异数（REQ-024）。两侧均已通过
    // 同源的 jsonc-parser 校验，diffJson 不会在此抛出；计数与筛选开关无关
    // （REQ-031），只在成功比较时更新。
    const { directDiffCount } = diffJson(state.beforeText, state.afterText);

    set({
      beforeError: null,
      afterError: null,
      hasComparedSuccessfully: true,
      lastValidBeforeText: state.beforeText,
      lastValidAfterText: state.afterText,
      directDiffCount,
    });
  },
  toggleShowChangesOnly: () => set(state => ({ showChangesOnly: !state.showChangesOnly })),
}));

export default useDiff;
