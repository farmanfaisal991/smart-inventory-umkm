import { LoaderCircle } from "lucide-react";
import { useState, useEffect } from "react";
import { fetchCategories } from "../../api/categories";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import useAuth from "../../hooks/useAuth";
import { getErrorMessage } from "../../utils/apiErrors";
import CategoryList from "./CategoryList";
import CategoryForm from "./CategoryForm";

function CategoriesPage() {
  const { can } = useAuth();
  const canManage = can("categories.manage");

  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // null = dialog tertutup; { category: null } = tambah; { category } = ubah.

  const [formState, setFormState] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    fetchCategories(controller.signal)
      .then((data) => {
        setCategories(data);
        setStatus("ready");
      })
      .catch((error) => {
        if (controller.signal.aborted) {
          return;
        }
        setErrorMessage(getErrorMessage(error));
        setStatus("error");
      });

    return () => controller.abort();
  }, [reloadKey]);

  function handleRetry() {
    setStatus("loading");
    setReloadKey((current) => current + 1);
  }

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
    setReloadKey((current) => current + 1);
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

      {status === "loading" && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-stone-500"
        >
          <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
          Memuat kategori...
        </p>
      )}

      {status === "error" && (
        <div className="space-y-3">
          <Alert type="error">{errorMessage}</Alert>
          <div className="sm:w-40">
            <Button variant="secondary" onClick={handleRetry}>
              Coba lagi
            </Button>
          </div>
        </div>
      )}

      {status === "ready" && (
        <CategoryList
          categories={categories}
          canManage={canManage}
          onEdit={openForm}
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
    </>
  );
}
export default CategoriesPage;
