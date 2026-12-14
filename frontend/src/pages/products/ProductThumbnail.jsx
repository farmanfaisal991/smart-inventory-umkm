import { ImageOff } from "lucide-react";
import { useState } from "react";

const BOX_CLASS = "shrink-0 overflow-hidden rounded-md border border-stone-200";

// gambar kecil di daftar produk

function ProductThumbnail({ src, className = "" }) {
  //menyimpan alamat yang gagal ,sehingga gambar baru/almat lain tetapdicoba

  const [failedSrc, setFailedSrc] = useState(null);

  if (!src || failedSrc === src) {
    return (
      <div
        className={`${BOX_CLASS} flex items-center justify-center bg-stone-200/50 text-stone-400 ${className}`}
      >
        <ImageOff size={16} strokeWidth={1.5} aria-hidden="true" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={`${BOX_CLASS} bg-white object-cover ${className}`}
    />
  );
}

export default ProductThumbnail;
