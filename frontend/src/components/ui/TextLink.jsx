import { Link } from "react-router";

function TextLink({ className = "", ...props }) {
  const linkClass = [
    "font-medium text-stone-900 underline decoration-stone-300",
    "underline-offset-4 hover:decoration-stone-900",
    className,
  ].join(" ");

  return <Link className={linkClass} {...props} />;
}

export default TextLink;
