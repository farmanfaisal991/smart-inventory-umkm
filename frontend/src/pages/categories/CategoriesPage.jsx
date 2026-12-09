import { useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { CATEGORIES_QUERY_KEY, fetchCategories } from "../../api/categories";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import useAuth from "../../hooks/useAuth";
import { getErrorMessage } from "../../utils/apiErrors";
import CategoryForm from "./CategoryForm";
import CategoryList from "./CategoryList";
import DeleteCategoryConfirm from "./DeleteCategoryConfirm";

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
      <PageHeader
        title="Kategori"
        description="Kelompokkan produk agar mudah dicari dan dilaporkan."
      />

      {canManage && (
        <div className="mb-4 sm:w-48">
          <Button onClick={() => openForm()}>Tambah kategori</Button>
        </div>
      )}

      {successMessage && (
        <div className="mb-4">
          <Alert type="success">{successMessage}</Alert>
        </div>
      )}

      {categoriesQuery.isPending && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-stone-500"
        >
          <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
          Memuat kategori...
        </p>
      )}

      {categoriesQuery.isError && (
        <div className="space-y-3">
          <Alert type="error">{getErrorMessage(categoriesQuery.error)}</Alert>
          <div className="sm:w-40">
            <Button
              variant="secondary"
              loading={categoriesQuery.isFetching}
              onClick={() => categoriesQuery.refetch()}
            >
              Coba lagi
            </Button>
          </div>
        </div>
      )}

      {categoriesQuery.isSuccess && (
        <CategoryList
          categories={categoriesQuery.data}
          canManage={canManage}
          onEdit={openForm}
          onDelete={openDelete}
        />
      )}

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