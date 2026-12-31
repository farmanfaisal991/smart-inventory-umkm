// Inisial dua kata pertama, mis. "Farman Faisal" -> "FF".
function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0].toUpperCase())
    .join("");
}

function UserAvatar({ name, className = "" }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white ${className}`}
    >
      {initials(name)}
    </span>
  );
}

export default UserAvatar;
