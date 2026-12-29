import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Store } from "lucide-react";
import { useRef, useState } from "react";
import {
  BUSINESS_QUERY_KEY,
  deleteBusinessLogo,
  uploadBusinessLogo,
} from "../../api/business";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import useAuth from "../../hooks/useAuth";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { resizeImage } from "../../utils/image";

const SECTION_CLASS = "rounded-lg border border-stone-200 p-4";

// Logo tampil di sidebar dan header HP. Aturan file sama dengan gambar produk.
function BusinessLogoCard({ business }) {
  const queryClient = useQueryClient();
  const { updateSession } = useAuth();
  const inputRef = useRef(null);
  const [preparing, setPreparing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  function handleSaved(result) {
    queryClient.setQueryData(BUSINESS_QUERY_KEY, result.data);
    updateSession({ business: result.data });
  }

  const uploadMutation = useMutation({
    mutationFn: uploadBusinessLogo,
    onSuccess: handleSaved,
    onError: (error) => {
      setErrorMessage(getFieldErrors(error).logo ?? getErrorMessage(error));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteBusinessLogo,
    onSuccess: (result) => {
      handleSaved(result);
      setConfirmOpen(false);
    },
  });

  // preparing: gambar sedang dikecilkan di browser, sebelum dikirim ke server.
  const uploading = preparing || uploadMutation.isPending;
  const hasLogo = Boolean(business.logo_url);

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
    <section className={`${SECTION_CLASS} self-start`}>
      <h2 className="text-sm font-medium text-stone-900">Logo toko</h2>

      <div className="mt-3 aspect-square w-full max-w-48 overflow-hidden rounded-md border border-stone-200 bg-white">
        {hasLogo ? (
          <img
            src={business.logo_url}
            alt={`Logo ${business.name}`}
            className="size-full object-contain"
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-stone-400">
            <Store size={28} strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm">Belum ada logo</p>
          </div>
        )}
      </div>

      <div className="mt-3 space-y-3">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />
        <div className={hasLogo ? "grid grid-cols-2 gap-2" : ""}>
          <Button
            variant="secondary"
            loading={uploading}
            disabled={deleteMutation.isPending}
            onClick={() => inputRef.current.click()}
          >
            {hasLogo ? "Ganti logo" : "Unggah logo"}
          </Button>
          {hasLogo && (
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

      <Modal
        open={confirmOpen}
        title="Hapus logo toko"
        onClose={() => setConfirmOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-sm text-stone-700">
            Logo toko akan dihapus dari sidebar dan header.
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

export default BusinessLogoCard;
