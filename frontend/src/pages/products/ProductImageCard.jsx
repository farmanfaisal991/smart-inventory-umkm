import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImageOff } from "lucide-react";
import { useRef, useState } from "react";
import {
  deleteProductImage,
  PRODUCT_LISTS_QUERY_KEY,
  productDetailKey,
  uploadProductImage,
} from "../../api/products";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { resizeImage } from "../../utils/image";

const SECTION_CLASS = "rounded-lg border border-stone-200 p-4";

// canManage: tombol unggah, ganti, dan hapus hanya untuk izin products.manage.
function ProductImageCard({ product, canManage }) {
  const queryClient = useQueryClient();
  const inputRef = useRef(null);
  const [preparing, setPreparing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Detail langsung memakai data dari respons; daftar dimuat ulang saat dibuka lagi.
  function handleSaved(result) {
    queryClient.setQueryData(productDetailKey(product.id), result.data);
    queryClient.invalidateQueries({ queryKey: PRODUCT_LISTS_QUERY_KEY });
  }

  const uploadMutation = useMutation({
    mutationFn: (file) => uploadProductImage(product.id, file),
    onSuccess: handleSaved,
    onError: (error) => {
      setErrorMessage(getFieldErrors(error).image ?? getErrorMessage(error));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteProductImage(product.id),
    onSuccess: (result) => {
      handleSaved(result);
      setConfirmOpen(false);
    },
  });

  // preparing: gambar sedang dikecilkan di browser, sebelum dikirim ke server.
  const uploading = preparing || uploadMutation.isPending;
  const hasImage = Boolean(product.image_url);

  async function handleFileChange(event) {
    const file = event.target.files[0];
    // Dikosongkan agar file yang sama tetap bisa dipilih lagi.
    event.target.value = "";

    if (!file) {
      return;
    }

    setErrorMessage("");
    setPreparing(true);

    try {
      const resized = await resizeImage(file);
      uploadMutation.mutate(resized, { onSettled: () => setPreparing(false) });
    } catch (error) {
      setErrorMessage(error.message);
      setPreparing(false);
    }
  }

  function openConfirm() {
    setErrorMessage("");
    deleteMutation.reset();
    setConfirmOpen(true);
  }

  return (
    <section className={SECTION_CLASS}>
      <h2 className="text-sm text-stone-500">Gambar produk</h2>

      <div className="mt-3 aspect-4/3 overflow-hidden rounded-md border border-stone-200 bg-white">
        {hasImage ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="size-full object-contain"
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-stone-400">
            <ImageOff size={28} strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm">Belum ada gambar</p>
          </div>
        )}
      </div>

      {canManage && (
        <div className="mt-3 space-y-3">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className={hasImage ? "grid grid-cols-2 gap-2" : ""}>
            <Button
              variant="secondary"
              loading={uploading}
              disabled={deleteMutation.isPending}
              onClick={() => inputRef.current.click()}
            >
              {hasImage ? "Ganti gambar" : "Unggah gambar"}
            </Button>
            {hasImage && (
              <Button
                variant="secondary"
                disabled={uploading}
                onClick={openConfirm}
              >
                Hapus
              </Button>
            )}
          </div>
          <p className="text-xs text-stone-500">
            JPG, PNG, atau WebP. Gambar dikecilkan otomatis sebelum diunggah.
          </p>
          <Alert type="error">{errorMessage}</Alert>
        </div>
      )}

      <Modal
        open={confirmOpen}
        title="Hapus gambar produk"
        onClose={() => setConfirmOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-sm text-stone-700">
            Gambar produk{" "}
            <strong className="font-medium text-stone-900">
              {product.name}
            </strong>{" "}
            akan dihapus.
          </p>
          <Alert type="error">
            {deleteMutation.isError && getErrorMessage(deleteMutation.error)}
          </Alert>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setConfirmOpen(false)}
              disabled={deleteMutation.isPending}
            >
              Batal
            </Button>
            <Button
              variant="danger"
              loading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              Hapus
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

export default ProductImageCard;
