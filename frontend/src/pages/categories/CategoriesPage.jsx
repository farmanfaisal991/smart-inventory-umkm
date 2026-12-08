import { LoaderCircle } from "lucide-react";
import { useState, useEffect } from "react";
import { fetchCategories } from "../../api/categories";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import PageHeader from "../../components/ui/PageHeader";
import { getErrorMessage } from "../../utils/apiErrors";
import CategoryList from "./CategoryList";

function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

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

  return (
    <>
      <PageHeader
        title="Kategori"
        description="Kelompokkan produk agar mudah dicari dan dilaporkan."
      />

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

      {status === "ready" && <CategoryList categories={categories} />}
    </>
  );
}
export default CategoriesPage;
