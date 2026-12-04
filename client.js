/**
 * Composer panel anchor fix.
 *
 * The composer's three statistics popovers (session stats, token usage and
 * context occupancy) are portaled to the document body and placed with CSS
 * anchor positioning. Their anchor lives inside the sticky composer seat of
 * the conversation scroller, so the browser resolves `anchor(top)` against the
 * seat's in-flow (pre-sticky) position. The resulting panel is offset by the
 * current scroll distance: it drifts upward as the conversation auto-scrolls,
 * and lands in the wrong place after a window resize.
 *
 * This client module re-places those dialogs from the anchor's live viewport
 * rect on every animation frame while a dialog is open. It only touches
 * dialogs whose anchor sits inside the composer dock, so per-message panels
 * keep their native (correct) behaviour.
 */

window.__ModuleLoader__.load({
  id: 'dsh-panel-anchor-fix',
  factory() {
    /** Gap between the trigger's top edge and the panel's bottom edge, in CSS px. */
    const GAP = 8;
    /** Smallest allowed distance from any viewport edge. */
    const EDGE = 12;
    /** The only dialogs this fix owns: their trigger lives in the composer dock. */
    const DOCK = '[data-composer-dock]';

    /** Anchor name -> element, rebuilt lazily because the composer remounts. */
    const anchors = new Map();
    let frame = 0;
    let observer = null;

    /**
     * Resolve the element carrying `anchor-name: <name>`.
     * @param {string} name the anchor custom-ident.
     * @returns {Element | null} the live anchor, when present.
     */
    function findAnchor(name) {
      const cached = anchors.get(name);
      if (cached !== undefined && cached.isConnected && getComputedStyle(cached).anchorName === name) {
        return cached;
      }
      anchors.delete(name);
      for (const element of document.querySelectorAll('[style*="anchor-name"]')) {
        if (getComputedStyle(element).anchorName === name) {
          anchors.set(name, element);
          return element;
        }
      }
      return null;
    }

    /**
     * Re-place one open dialog above its composer-dock anchor.
     * @param {HTMLElement} panel the portaled dialog.
     * @returns {boolean} whether the panel was handled.
     */
    function place(panel) {
      const name = panel.dataset.dshPanelAnchor ?? panel.style.positionAnchor;
      if (name === undefined || name === '' || name === 'none') return false;
      panel.dataset.dshPanelAnchor = name;
      const anchor = findAnchor(name);
      if (anchor === null || anchor.closest(DOCK) === null) return false;
      const rect = anchor.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return false;

      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const overlayTop = parseFloat(getComputedStyle(panel).getPropertyValue('--dsh-frame-overlay-top')) || EDGE;
      const width = panel.getBoundingClientRect().width || 300;
      const bottom = Math.max(EDGE, viewportHeight - rect.top + GAP);
      const left = Math.max(EDGE, Math.min(rect.left, viewportWidth - width - EDGE));
      const maxHeight = Math.max(160, viewportHeight - bottom - overlayTop);

      // Inline values win over the stylesheet's anchor() placement; keep them
      // stable so a streaming render cannot reintroduce the drift.
      panel.style.positionAnchor = 'none';
      panel.style.top = 'auto';
      panel.style.right = 'auto';
      panel.style.bottom = `${bottom}px`;
      panel.style.left = `${left}px`;
      panel.style.maxHeight = `${maxHeight}px`;
      return true;
    }

    /** Every open dialog in the document, in tree order. */
    function dialogs() {
      return document.querySelectorAll('[role="dialog"]');
    }

    /** One animation frame: place every open dialog, then keep watching while any exists. */
    function tick() {
      frame = 0;
      const open = dialogs();
      for (const panel of open) place(panel);
      if (open.length > 0) frame = requestAnimationFrame(tick);
    }

    /** Coalesce event bursts into the next animation frame. */
    function schedule() {
      if (frame === 0) frame = requestAnimationFrame(tick);
    }

    const onScroll = () => { schedule() };
    const onResize = () => { schedule() };

    function install() {
      window.addEventListener('scroll', onScroll, true);
      window.addEventListener('resize', onResize);
      observer = new MutationObserver(schedule);
      observer.observe(document.body, { childList: true, subtree: true });
      schedule();
    }

    function uninstall() {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
      observer = null;
      if (frame !== 0) cancelAnimationFrame(frame);
      frame = 0;
      anchors.clear();
    }

    return {
      inject: [],
      apply(ctx) {
        if (typeof document === 'undefined') return;
        if (document.body === null) {
          const start = () => { install() };
          document.addEventListener('DOMContentLoaded', start, { once: true });
          ctx.effect(() => () => { document.removeEventListener('DOMContentLoaded', start) });
          return;
        }
        install();
        ctx.effect(() => uninstall);
      },
    };
  },
});
