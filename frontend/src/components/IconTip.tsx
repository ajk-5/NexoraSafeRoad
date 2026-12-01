import { useId, useState } from "react";

import { Icon, type IconName } from "./Icon";

/** A small explanation available with a pointer, keyboard or touch. */
export function IconTip({ icon, label, text, value }: { icon: IconName; label: string; text: string; value?: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span className="icon-tip" onPointerEnter={() => setOpen(true)} onPointerLeave={() => setOpen(false)}>
      <button type="button" className={`btn btn-ghost btn-sm${value ? "" : " btn-icon"}`} aria-label={label} aria-describedby={open ? id : undefined}
        onClick={() => setOpen(true)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
        onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}>
        <Icon name={icon} size="sm" />
        {value}
      </button>
      {open && <span className="icon-tip-text" id={id} role="tooltip">{text}</span>}
    </span>
  );
}
