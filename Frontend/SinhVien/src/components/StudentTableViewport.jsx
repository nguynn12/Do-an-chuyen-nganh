import { useLayoutEffect, useRef, useState } from "react";

const VISIBLE_ROWS = 10;

export default function StudentTableViewport({
  label,
  children,
  tableClassName = "student-table",
  pinnedCells,
  resetKey,
}) {
  const scrollRef = useRef(null);
  const tableRef = useRef(null);
  const [showPinned, setShowPinned] = useState(false);
  const [reservePinned, setReservePinned] = useState(false);

  useLayoutEffect(() => {
    scrollRef.current.scrollTop = 0;
    scrollRef.current.scrollLeft = 0;
  }, [resetKey]);

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    const table = tableRef.current;
    const head = table.tHead;
    const body = table.tBodies[0];
    const rows = [...(body?.rows ?? [])];
    const lastVisible = rows[VISIBLE_ROWS - 1];
    const ownRow = body?.querySelector("[data-own-row]");
    let frame = 0;

    function measure() {
      frame = 0;
      if (lastVisible) {
        const height = lastVisible.getBoundingClientRect().bottom - table.getBoundingClientRect().top;
        scroll.style.setProperty("--student-table-height", Math.ceil(height + scroll.offsetHeight - scroll.clientHeight) + "px");
      } else {
        scroll.style.removeProperty("--student-table-height");
      }

      if (!pinnedCells || !ownRow) {
        setReservePinned(false);
        setShowPinned(false);
        return;
      }

      const usableHeight = scroll.clientHeight;
      const overflow = body.getBoundingClientRect().height + (head?.offsetHeight ?? 0) > usableHeight + 1;
      const bounds = scroll.getBoundingClientRect();
      const top = Math.max(bounds.top + scroll.clientTop, head?.getBoundingClientRect().bottom ?? bounds.top);
      const bottom = bounds.top + scroll.clientTop + usableHeight;
      const own = ownRow.getBoundingClientRect();
      const visibleHeight = Math.min(own.bottom, bottom) - Math.max(own.top, top);
      const intersects = visibleHeight >= Math.min(own.height, Math.max(0, bottom - top)) - 1;
      setReservePinned(overflow);
      setShowPinned(overflow && !intersects);
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }

    measure();
    const observer = new ResizeObserver(schedule);
    for (const target of [scroll, table, head, lastVisible, ownRow]) {
      if (target) observer.observe(target);
    }
    scroll.addEventListener("scroll", schedule, { passive: true });
    return () => {
      observer.disconnect();
      scroll.removeEventListener("scroll", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [children, pinnedCells, resetKey]);

  return (
    <div className="student-table-viewport">
      <div ref={scrollRef} className="student-table-scroll" role="region" aria-label={label} tabIndex={0}>
        <table ref={tableRef} className={tableClassName} aria-label={label}>
          {children}
          {pinnedCells && reservePinned && (
            <tfoot className="student-table-pin" data-visible={showPinned} aria-hidden="true">
              <tr>{pinnedCells}</tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
