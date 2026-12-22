# dsh-panel-anchor-fix

> **版本范围**：只对 **DSH 0.2.2-rc.5 及更早**（以及 0.2.3-alpha.1 / alpha.2）有意义。DSH 从 **0.2.3-alpha.3** 起已在宿主里原生修掉了这个漂移，**0.2.3-alpha.3 及之后（包括 0.3.x）不需要装这个插件**，装了也只是重复置一次位，无副作用但也无收益。

修复 DSH 对话窗口底部输入区那三个统计弹窗（**会话统计 / Token 用量 / 上下文已用**）的定位——它们会随对话自动滚动一路向上漂移，窗口缩放或最大化后还会落到错误位置。

原因是这些弹窗挂在页面根节点（document.body）上，用 CSS anchor positioning 定位，而锚点位于对话滚动容器的 sticky 输入区里，Chromium 会按锚点的**未吸顶位置**解析，于是弹窗把滚动量算进了自己的坐标。插件只要看到有弹窗打开，就用触发按钮的实时位置重新摆放：底边距触发按钮 8px、左边跟随并留 12px 边距、高度取上方剩余空间；只处理从输入区停靠栏开出来的面板，单条消息的面板保持原生行为，没有弹窗时不做任何事。

无配置项，不读不写任何数据，只改布局；仅作用于 Web/Desktop 客户端，终端界面里没有可看的东西。安装方式：在 DSH 里打开「插件 → 添加插件」选中这个仓库，或在终端执行：

```sh
dsh plugin --profile desktop add dsh-panel-anchor-fix
```

Keeps the composer statistics popovers anchored above the bottom bar — they no longer drift upward while the conversation scrolls or land in the wrong place after the window is resized.

## Problem

The three statistics controls under the composer — **session stats**, **token usage** and **context occupancy** — open a portaled popover above the control. The popover is placed with CSS anchor positioning against a control that lives inside the conversation's sticky composer seat. Chromium resolves `anchor(top)` against the seat's in-flow position, so the popover inherits the transcript's scroll offset: it drifts upward as the conversation auto-scrolls, and lands in the wrong place after the window is resized or maximized.

## Fix

The client module re-places each open dialog from its trigger's live `getBoundingClientRect()`:

- the panel's bottom edge sits 8 CSS px above the trigger's top edge;
- the left edge follows the trigger, clamped to a 12 px viewport margin;
- the maximum height follows the room left above the panel.

Inline `bottom` / `left` / `maxHeight` win over the stylesheet's `anchor()` placement, and the animation-frame loop runs only while a dialog is open, so streaming auto-scroll, manual scrolling, resizing and maximizing all keep the panel glued to the bottom controls without a permanent cost.

Only dialogs whose anchor sits inside `[data-composer-dock]` are touched, so per-message panels keep their native placement.

## Install

The bundle installs like any other DSH plugin — from the Plugins page (**Add plugin**) or the CLI:

```sh
dsh plugin --profile desktop add dsh-panel-anchor-fix
```

It has no configuration and no host-side behaviour: the package's host half is an empty `apply`, and all work happens in the web client module.

## Limits

- **DSH version range**: a workaround for the anchor-inset clamp DSH used through 0.2.2-rc.5 (and 0.2.3-alpha.1 / alpha.2). The host fixed it natively in **0.2.3-alpha.3** (commit `081affb3`, "keep composer stat panels anchored while the transcript streams" — `bottom: calc(anchor(top) + 8px); left: anchor(left)`), so on 0.2.3-alpha.3 and later, including 0.3.x, this plugin is unnecessary. It is redundant but harmless there; disable or remove it.
- Applies to the Web/Desktop client of the profile; there is nothing to see in the terminal UI.
- Relies on three things this DSH release provides: the `data-composer-dock` attribute on the composer dock, `role="dialog"` on those popovers, and an inline `anchor-name` on their trigger. If a future DSH version changes any of them, the module quietly does nothing instead of misplacing the panel.
- On DSH 0.2.3-alpha.3 and later, disable or remove the bundle in **Plugins**; it touches nothing else.

## License

MIT — see [LICENSE](LICENSE).
