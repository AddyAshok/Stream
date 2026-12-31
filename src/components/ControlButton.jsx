import { forwardRef } from "react";

/** Button in the control bar: text on laptops, icon with a short label on phones (see styles.css). */
export default forwardRef(function ControlButton({ icon: Icon, short, className = "", children, ...props }, ref) {
  return <button ref={ref} className={`btn ${className}`} type="button" data-short={short} {...props}><Icon />{children}</button>;
});
