import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

const LINK_CLASS = [
  "inline-flex items-center gap-1.5 text-sm font-medium",
  "text-stone-600 hover:text-stone-900",
].join(" ");

function BackLink({ to, children }) {
  return (
    <div className="mb-4">
      <Link to={to} className={LINK_CLASS}>
        <ArrowLeft size={16} aria-hidden="true" />
        {children}
      </Link>
    </div>
  );
}

export default BackLink;