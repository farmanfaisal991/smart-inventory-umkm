import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CATEGORIES_QUERY_KEY, fetchCategories } from "../../api/categories";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import useAuth from "../../hooks/useAuth";
import CategoryForm from "./CategoryForm";
import CategoryList from "./CategoryList";
import DeleteCategoryConfirm from "./DeleteCategoryConfirm";

/**
 * Halaman Kategori (/categories).
 * Urutan tampilan: judul, tombol Tambah kategori, pesan berhasil, daftar kategori,
 * serta dialog tambah/ubah dan dialog hapus.
 */
function CategoriesPage() {
  const { can } = useAuth();
  const canManage = can("categories.manage");

  const categoriesQuery = useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: ({ signal }) => fetchCategories(signal),
  });

  // null = dialog tertutup; { category: null } = tambah; { category } = ubah.
  const [formState, setFormState] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");

  function openForm(category = null) {
    setSuccessMessage("");
    setFormState({ category });
  }

  function closeForm() {
    setFormState(null);
  }

  function handleSaved(message) {
    setFormState(null);
    setSuccessMessage(message);
  }

  function openDelete(category) {
    setSuccessMessage("");
    setDeleteTarget(category);
  }

  function closeDelete() {
    setDeleteTarget(null);
  }

  function handleDeleted(message) {
    setDeleteTarget(null);
    setSuccessMessage(message);
  }

  return (
    <>
      {/* Judul dan deskripsi halaman */}
      <PageHeader
        title="Kategori"
        description="Kelompokkan produk agar mudah dicari dan dilaporkan."
      />

      {/* Tombol Tambah kategori (owner dan admin) */}
      {canManage && (
        <div className="mb-4 sm:w-48">
          <Button onClick={() => openForm()}>Tambah kategori</Button>
        </div>
      )}

      {/* Pesan berhasil setelah menyimpan atau menghapus */}
      {successMessage && (
        <div className="mb-4">
          <Alert type="success">{successMessage}</Alert>
        </div>
      )}

      {/* Memuat data pertama kali */}
      {categoriesQuery.isPending && <LoadingState label="Memuat kategori..." />}

      {/* Gagal memuat: pesan error dan tombol Coba lagi */}
      {categoriesQuery.isError && (
        <ErrorState
          error={categoriesQuery.error}
          retrying={categoriesQuery.isFetching}
          onRetry={() => categoriesQuery.refetch()}
        />
      )}

      {/* Daftar kategori */}
      {categoriesQuery.isSuccess && (
        <CategoryList
          categories={categoriesQuery.data}
          canManage={canManage}
          onEdit={openForm}
          onDelete={openDelete}
        />
      )}

      {/* Dialog tambah/ubah kategori */}
      <Modal
        open={formState !== null}
        title={formState?.category ? "Ubah kategori" : "Tambah kategori"}
        onClose={closeForm}
      >
        <CategoryForm
          category={formState?.category ?? null}
          onCancel={closeForm}
          onSaved={handleSaved}
        />
      </Modal>

      {/* Dialog konfirmasi hapus kategori */}
      <Modal
        open={deleteTarget !== null}
        title="Hapus kategori"
        onClose={closeDelete}
      >
        <DeleteCategoryConfirm
          category={deleteTarget}
          onCancel={closeDelete}
          onDeleted={handleDeleted}
        />
      </Modal>
    </>
  );
}

export default CategoriesPage;
