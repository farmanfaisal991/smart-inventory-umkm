import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { fetchUsers, USERS_QUERY_KEY } from "../../api/users";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import useAuth from "../../hooks/useAuth";
import MemberCreateForm from "./MemberCreateForm";
import MemberEditForm from "./MemberEditForm";
import MemberList from "./MemberList";
import { ROLE_DESCRIPTIONS } from "./roles";

/**
 * Halaman Pengguna (/users), khusus pemilik toko.
 * Urutan tampilan: tombol Tambah pengguna, pesan berhasil, daftar anggota, penjelasan role,
 * serta dialog tambah dan ubah akses.
 */
function UsersPage() {
  const { business } = useAuth();
  // null = dialog tertutup; { member: null } = tambah; { member } = ubah.
  const [formState, setFormState] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");

  const usersQuery = useQuery({
    queryKey: USERS_QUERY_KEY,
    queryFn: ({ signal }) => fetchUsers(signal),
  });

  function openForm(member = null) {
    setSuccessMessage("");
    setFormState({ member });
  }

  function closeForm() {
    setFormState(null);
  }

  function handleSaved(message) {
    setFormState(null);
    setSuccessMessage(message);
  }

  return (
    <>
      <PageHeader
        title="Pengguna"
        description="Orang yang dapat masuk ke aplikasi toko ini beserta hak aksesnya."
      />

      <div className="mb-4 sm:w-48">
        <Button onClick={() => openForm()}>Tambah pengguna</Button>
      </div>

      {successMessage && (
        <div className="mb-4">
          <Alert type="success">{successMessage}</Alert>
        </div>
      )}

      {usersQuery.isPending && <LoadingState label="Memuat pengguna..." />}

      {usersQuery.isError && (
        <ErrorState
          error={usersQuery.error}
          retrying={usersQuery.isFetching}
          onRetry={() => usersQuery.refetch()}
        />
      )}

      {usersQuery.isSuccess && (
        <MemberList
          members={usersQuery.data}
          timeZone={business.timezone}
          onEdit={openForm}
        />
      )}

      <section className="mt-6 rounded-lg border border-stone-200 p-4 text-sm">
        <h2 className="font-medium text-stone-900">Hak akses per role</h2>
        <dl className="mt-3 space-y-3">
          <div>
            <dt className="font-medium text-stone-800">Pemilik</dt>
            <dd className="text-stone-500">
              Semua fitur, termasuk laporan pembelian, pengguna, pengaturan
              toko, dan log aktivitas.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-stone-800">Admin</dt>
            <dd className="text-stone-500">{ROLE_DESCRIPTIONS.admin}</dd>
          </div>
          <div>
            <dt className="font-medium text-stone-800">Staf</dt>
            <dd className="text-stone-500">{ROLE_DESCRIPTIONS.staff}</dd>
          </div>
        </dl>
      </section>

      <Modal
        open={formState !== null}
        title={
          formState?.member
            ? `Ubah akses ${formState.member.name}`
            : "Tambah pengguna"
        }
        onClose={closeForm}
      >
        {formState?.member ? (
          <MemberEditForm
            member={formState.member}
            onCancel={closeForm}
            onSaved={handleSaved}
          />
        ) : (
          <MemberCreateForm onCancel={closeForm} onSaved={handleSaved} />
        )}
      </Modal>
    </>
  );
}

export default UsersPage;
