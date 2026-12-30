/** Button in the control bar: text on laptops, icon with a short label on phones (see styles.css). */
export default function ControlButton({ icon: Icon, short, className = "", children, ...props }) {
  return <button className={`btn ${className}`} type="button" data-short={short} {...props}><Icon />{children}</button>;
}
