import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
import { formatDateTime } from "../../utils/date";

const EDIT_BUTTON_CLASS = [
  "shrink-0 rounded-md px-3 py-2 text-sm font-medium text-stone-700",
  "transition-colors hover:bg-stone-200/60",
].join(" ");

function lastLoginText(member, timeZone) {
  return member.last_login_at
    ? `Terakhir masuk ${formatDateTime(member.last_login_at, timeZone)}`
    : "Belum pernah masuk";
}

/**
 * Daftar anggota toko: nama, email, role, status, dan waktu terakhir masuk.
 * Pemilik toko tidak punya tombol Ubah karena role dan statusnya terkunci.
 */
function MemberList({ members, timeZone, onEdit }) {
  if (members.length === 0) {
    return <EmptyState>Belum ada pengguna.</EmptyState>;
  }

  return (
    <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200">
      {members.map((member) => (
        <li key={member.id} className="flex items-start gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="min-w-0 text-sm font-medium text-stone-900 wrap-anywhere">
                {member.name}
              </p>
              <Badge tone={member.is_owner ? "success" : "neutral"}>
                {member.role.label}
              </Badge>
              {!member.is_active && <Badge tone="danger">Nonaktif</Badge>}
            </div>
            <p className="mt-0.5 truncate text-sm text-stone-500">
              {member.email}
            </p>
            <p className="mt-1 text-xs text-stone-500">
              {lastLoginText(member, timeZone)}
            </p>
          </div>

          {!member.is_owner && (
            <button
              type="button"
              onClick={() => onEdit(member)}
              aria-label={`Ubah akses ${member.name}`}
              className={EDIT_BUTTON_CLASS}
            >
              Ubah
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export default MemberList;
